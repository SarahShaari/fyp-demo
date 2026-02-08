// static/js/send.js (updated)
// WebRTC P2P file transfer with AES-GCM checksum verification and presence support.
// Adds: offline server-upload fallback (POST /send) and optional hCaptcha token injection.

(() => {
  "use strict";

  // Basic sanity
  if (!window.APP_CURRENT_USER_ID) {
    console.error("send.js: missing window.APP_CURRENT_USER_ID — aborting.");
    return;
  }

  const SIGNAL_EVENT = 'webrtc-signal';
  const CHECK_ONLINE_EVENT = 'check_online';
  const CHUNK_SIZE = 64 * 1024;
  const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

  // DOM refs
  const fileInput = document.getElementById('new-file');
  const receiverSelect = document.getElementById('receiver');
  const keyInput = document.getElementById('encryption_key');
  const startBtn = document.getElementById('start-send');
  const statusDiv = document.getElementById('status');
  const progressWrap = document.querySelector('.progress');
  const progressBar = document.getElementById('progress-bar');
  const refreshOnlineBtn = document.getElementById('refresh-online') || null;

  if (!fileInput || !receiverSelect || !keyInput || !startBtn || !statusDiv || !progressWrap || !progressBar) {
    console.warn("send.js: missing one or more expected DOM elements. Check IDs: new-file, receiver, encryption_key, start-send, status, .progress, #progress-bar");
  }

  // Socket.IO
  const socket = (typeof io === 'function') ? io() : null;
  if (!socket) {
    console.error("send.js: socket.io client not available (io is undefined).");
  }

  // Peer & crypto state
  let pc = null;
  let dc = null;
  let aesKey = null;

  // UI helpers
  function setStatus(msg, isError=false) {
    if (!statusDiv) return;
    statusDiv.textContent = msg;
    statusDiv.style.color = isError ? 'crimson' : '';
    console.info("[SEND STATUS]", msg);
  }
  function setProgress(pct) {
    if (!progressWrap || !progressBar) return;
    progressWrap.style.display = 'block';
    progressBar.style.width = `${pct}%`;
    progressBar.textContent = `${Math.floor(pct)}%`;
  }
  function resetProgress() {
    if (!progressWrap || !progressBar) return;
    progressWrap.style.display = 'none';
    progressBar.style.width = '0%';
    progressBar.textContent = '0%';
  }

  // Enable start button when valid
  function checkEnable() {
    const hasFile = fileInput && fileInput.files && fileInput.files.length > 0;
    const hasReceiver = receiverSelect && receiverSelect.value && receiverSelect.value !== "";
    const hasKey = keyInput && keyInput.value.trim().length > 0;
    if (startBtn) startBtn.disabled = !(hasFile && hasReceiver && hasKey);
  }
  if (fileInput) fileInput.addEventListener('change', checkEnable);
  if (receiverSelect) receiverSelect.addEventListener('change', checkEnable);
  if (keyInput) keyInput.addEventListener('input', checkEnable);

  // ----- Helper: safe emit with debug -----
  function emitSignal(payload) {
    try {
      console.debug("EMIT SIGNAL ->", payload);
      socket && socket.emit(SIGNAL_EVENT, payload);
    } catch (e) {
      console.warn("emitSignal error:", e);
    }
  }

  // ----- Socket event handling -----
  if (socket) {
    socket.on('connect', () => {
      console.debug("Socket connected, emitting join for user", window.APP_CURRENT_USER_ID);
      try {
        socket.emit('join', { user_id: window.APP_CURRENT_USER_ID });
      } catch (e) { console.warn("join emit failed:", e); }
      // attempt bulk presence update
      fetchOnlineBulk().catch(() => checkAllOnline());
    });

    // server relays signalling messages here
    socket.on(SIGNAL_EVENT, async (payload) => {
      console.debug("SIGNAL INCOMING <-", payload);
      if (!payload || !payload.from) return;

      try {
        // offer
        if (payload.sdp && payload.sdp.type === 'offer') {
          await handleIncomingOffer(payload.sdp, payload.from);
          return;
        }

        // answer
        if (payload.sdp && payload.sdp.type === 'answer') {
          if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
            console.debug("Remote description (answer) applied.");
          } else {
            console.warn("Received answer but pc is null.");
          }
          return;
        }

        // candidate
        if (payload.candidate) {
          if (pc) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
              console.debug("Added remote ICE candidate.");
            } catch (err) {
              console.warn("addIceCandidate failed:", err);
            }
          } else {
            console.warn("Received candidate but pc is null.");
          }
          return;
        }
      } catch (err) {
        console.error("Signalling handler error:", err);
      }
    });

    // server side ack that it forwarded signaling
    socket.on('webrtc-signal-relayed', (ack) => {
      console.info("Server ack for signalling:", ack);
    });

    socket.on('webrtc-signal-error', (d) => {
      setStatus('Signalling error: ' + (d && d.error ? d.error : 'unknown'), true);
    });

    // realtime presence push from server
    socket.on('presence', (p) => {
      // p = { user_id: <id>, online: true/false }
      try {
        const opt = Array.from(receiverSelect ? receiverSelect.options : []).find(o => String(o.value) === String(p.user_id));
        if (!opt) return;
        const baseName = opt.getAttribute('data-username') || opt.textContent.replace(/^\u25CF\s*/, '');
        if (p.online) opt.textContent = '\u25CF ' + baseName;
        else opt.textContent = baseName;
      } catch (e) {
        console.warn("presence handler error:", e);
      }
    });
  } // socket exists

  // ---------------- Crypto helpers ----------------
  async function deriveKey(password, saltHex) {
    const enc = new TextEncoder();
    const pwKey = await crypto.subtle.importKey('raw', enc.encode(password), {name:'PBKDF2'}, false, ['deriveKey']);
    const salt = hexToBytes(saltHex);
    const key = await crypto.subtle.deriveKey({
      name: 'PBKDF2',
      salt: salt,
      iterations: 200000,
      hash: 'SHA-256'
    }, pwKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    return key;
  }
  function hexToBytes(hex) {
    if (!hex) return new Uint8Array();
    const res = new Uint8Array(hex.length / 2);
    for (let i = 0; i < res.length; i++) res[i] = parseInt(hex.substr(i*2, 2), 16);
    return res;
  }
  function bytesToHex(bytes) {
    return Array.from(new Uint8Array(bytes)).map(b => b.toString(16).padStart(2,'0')).join('');
  }
  function arrayBufferToBase64(ab) {
    const bytes = new Uint8Array(ab);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }
  function base64ToArrayBuffer(b64) {
    const binary = atob(b64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  async function encryptChunk(key, chunkBuffer) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, chunkBuffer);
    const out = new Uint8Array(iv.byteLength + cipher.byteLength);
    out.set(iv, 0);
    out.set(new Uint8Array(cipher), iv.byteLength);
    return out.buffer;
  }

  async function decryptChunk(key, chunkBuffer) {
    const bytes = new Uint8Array(chunkBuffer);
    const iv = bytes.slice(0, 12);
    const cipher = bytes.slice(12);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
    return plain;
  }

  // ---------------- Peer connection helpers ----------------
  function createPeerConnection() {
    pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        console.debug("ICE candidate gathered:", e.candidate);
        emitSignal({ to: receiverSelect.value, candidate: e.candidate });
      } else {
        console.debug("ICE candidate: null (gathering complete)");
      }
    };

    pc.ondatachannel = (ev) => {
      console.debug("ondatachannel event:", ev);
      dc = ev.channel;
      dc.binaryType = 'arraybuffer';
      setupDataChannelHandlers(dc, false);
    };

    pc.oniceconnectionstatechange = () => {
      console.debug("pc.iceConnectionState =", pc.iceConnectionState);
    };
    pc.onconnectionstatechange = () => {
      console.debug("pc.connectionState =", pc.connectionState);
    };
    pc.onnegotiationneeded = () => {
      console.debug("pc negotiationneeded");
    };

    return pc;
  }

  function setupDataChannelHandlers(channel, isSender) {
    channel.onopen = () => {
      console.debug("DataChannel open:", channel.label, channel.readyState);
      if (isSender) setStatus("DataChannel open — sending…");
      else setStatus("DataChannel open — receiving...");
    };

    channel.onmessage = async (ev) => {
      if (typeof ev.data === 'string') {
        try {
          const json = JSON.parse(ev.data);
          if (json.type === 'meta' && !isSender) {
            incomingState.meta = json.meta;
            incomingState.buffers = [];
            incomingState.received = 0;
            setStatus(`Receiving "${incomingState.meta.name}" (${incomingState.meta.size} bytes)`);
            // get key from user to derive AES key
            const pwd = prompt(`Enter encryption key to decrypt "${incomingState.meta.name}" from ${incomingState.meta.sender}:`);
            if (!pwd) {
              setStatus("No key provided; aborting receive", true);
              channel.close();
              pc && pc.close();
              return;
            }
            try {
              aesKey = await deriveKey(pwd, incomingState.meta.salt);
            } catch (e) {
              setStatus("Failed to derive key: " + e.message, true);
              channel.close();
              pc && pc.close();
              return;
            }
            if (incomingState.meta.encryptedChecksum) {
              try {
                const encBuf = base64ToArrayBuffer(incomingState.meta.encryptedChecksum);
                const dec = await decryptChunk(aesKey, encBuf);
                incomingState.expectedChecksum = new TextDecoder().decode(dec);
                console.debug("Expected checksum (hex):", incomingState.expectedChecksum);
              } catch (err) {
                console.warn("Failed to decrypt checksum from meta:", err);
                incomingState.expectedChecksum = null;
              }
            }
          } else if (json.type === 'done' && !isSender) {
            await finalizeReceive();
          }
        } catch (e) {
          console.warn("Failed to parse datachannel JSON message:", e);
        }
      } else {
        if (!isSender) {
          incomingState.buffers.push(ev.data);
          incomingState.received += ev.data.byteLength;
          if (incomingState.meta && incomingState.meta.size) {
            const pct = Math.min(100, (incomingState.received / (incomingState.meta.size * 1.15)) * 100);
            setProgress(pct);
          }
        }
      }
    };

    channel.onclose = () => {
      console.debug("DataChannel closed");
    };
  }

  const incomingState = { meta: null, buffers: [], received: 0, expectedChecksum: null };

  async function finalizeReceive() {
    try {
      setStatus("Decrypting and assembling file...");
      const parts = [];
      for (const encBuf of incomingState.buffers) {
        const plain = await decryptChunk(aesKey, encBuf);
        parts.push(new Uint8Array(plain));
      }
      const totalLen = parts.reduce((s, p) => s + p.byteLength, 0);
      const all = new Uint8Array(totalLen);
      let offset = 0;
      for (const p of parts) {
        all.set(p, offset);
        offset += p.byteLength;
      }

      // compute checksum of plaintext
      const digest = await crypto.subtle.digest('SHA-256', all.buffer);
      const checksumHex = bytesToHex(digest);

      if (incomingState.expectedChecksum) {
        if (checksumHex === incomingState.expectedChecksum) {
          setStatus('File received and verified (checksum OK) ✔️');
        } else {
          setStatus('Received file but checksum MISMATCH ⚠️', true);
        }
      } else {
        setStatus('File received (no checksum provided by sender).');
      }

      const blob = new Blob([all], { type: incomingState.meta.type || 'application/octet-stream' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = incomingState.meta.name || 'download.bin';
      document.body.appendChild(a);
      a.click();
      a.remove();

      resetProgress();
      incomingState.meta = null;
      incomingState.buffers = [];
      incomingState.expectedChecksum = null;
    } catch (err) {
      console.error("Failed to finalize receive:", err);
      setStatus('Receive/decryption failed: ' + (err.message || err), true);
    } finally {
      try { dc && dc.close(); pc && pc.close(); } catch(e){}
    }
  }

  // ---------- Caller flow ----------
  async function startAsCaller(file, password) {
    try {
      setStatus("Computing checksum...");
      const fileArray = await file.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', fileArray);
      const checksumHex = bytesToHex(digest);

      // derive key & salt
      const salt = crypto.getRandomValues(new Uint8Array(8));
      const saltHex = Array.from(salt).map(b => b.toString(16).padStart(2,'0')).join('');
      aesKey = await deriveKey(password, saltHex);

      // encrypt checksum for meta
      const checksumBytes = new TextEncoder().encode(checksumHex);
      const encryptedChecksumBuf = await encryptChunk(aesKey, checksumBytes.buffer);
      const encryptedChecksumB64 = arrayBufferToBase64(encryptedChecksumBuf);

      // create peer + dc
      createPeerConnection();
      dc = pc.createDataChannel('file');
      dc.binaryType = 'arraybuffer';
      setupDataChannelHandlers(dc, true);

      // create offer
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      // send offer (attach salt in meta so callee can derive)
      emitSignal({ to: receiverSelect.value, sdp: pc.localDescription, meta: { salt: saltHex } });

      // wait until we have either datachannel open OR ICE connected/completed
      await waitForDataChannelOpen(dc, 30000);

      // send meta
      const meta = {
        name: file.name,
        size: file.size,
        type: file.type,
        salt: saltHex,
        sender: window.APP_CURRENT_USERNAME || 'Unknown',
        encryptedChecksum: encryptedChecksumB64
      };
      dc.send(JSON.stringify({ type: 'meta', meta }));

      // stream file in encrypted chunks
      let offset = 0;
      const total = fileArray.byteLength;
      while (offset < total) {
        const end = Math.min(offset + CHUNK_SIZE, total);
        const slice = fileArray.slice(offset, end);
        const encrypted = await encryptChunk(aesKey, slice);
        dc.send(encrypted);
        offset = end;
        setProgress((offset / total) * 100);
      }

      // done marker
      dc.send(JSON.stringify({ type: 'done' }));
      setStatus('All chunks sent. Transfer complete ✔️');
      resetProgress();
      setTimeout(()=> { try { dc && dc.close(); pc && pc.close(); } catch(e){} }, 1500);
    } catch (err) {
      console.error("startAsCaller error:", err);
      setStatus('Send failed: ' + (err.message || err), true);
      try { dc && dc.close(); pc && pc.close(); } catch(e){}
    }
  }

  // Wait until datachannel open or ICE connected/completed, with timeout and rejection on ICE failed
  function waitForDataChannelOpen(channel, timeoutMs=20000) {
    return new Promise((resolve, reject) => {
      if (channel && channel.readyState === 'open') return resolve();

      let resolved = false;
      const onOpen = () => {
        if (resolved) return;
        resolved = true;
        cleanup();
        resolve();
      };

      const onTimeout = setTimeout(() => {
        if (resolved) return;
        resolved = true;
        cleanup();
        reject(new Error("DataChannel open timeout"));
      }, timeoutMs);

      const onIceState = () => {
        try {
          const ice = pc ? (pc.iceConnectionState || pc.connectionState) : null;
          console.debug("waitForDataChannelOpen: ICE state", ice);
          if (ice === 'connected' || ice === 'completed') {
            if (resolved) return;
            resolved = true;
            cleanup();
            resolve();
          } else if (ice === 'failed' || ice === 'disconnected') {
            if (resolved) return;
            resolved = true;
            cleanup();
            reject(new Error("ICE failed / disconnected"));
          }
        } catch (e) { /* ignore */ }
      };

      function cleanup() {
        clearTimeout(onTimeout);
        try { if (channel) channel.onopen = null; } catch(e){}
        try { if (pc) { pc.oniceconnectionstatechange = null; pc.onconnectionstatechange = null; } } catch(e){}
        window.removeEventListener('beforeunload', onUnload);
      }

      function onUnload() {
        if (resolved) return;
        resolved = true;
        cleanup();
        reject(new Error("Page unload"));
      }

      if (channel) channel.onopen = onOpen;
      if (pc) {
        pc.oniceconnectionstatechange = onIceState;
        pc.onconnectionstatechange = onIceState;
      }
      window.addEventListener('beforeunload', onUnload);
    });
  }

  // Callee: handle incoming offer, create answer
  async function handleIncomingOffer(offer, fromId) {
    try {
      createPeerConnection();
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      emitSignal({ to: fromId, sdp: pc.localDescription });
      setStatus("Sent answer; awaiting DataChannel...");
    } catch (err) {
      console.error("handleIncomingOffer error:", err);
      setStatus('Failed to handle incoming offer: ' + (err.message || err), true);
    }
  }

  // ---------- hCaptcha helper ----------
  // Attempts to get a token if hCaptcha is present on the page.
  // Returns token string or null if not available.
  async function getHcaptchaToken() {
    try {
      // If hcaptcha is visible and you used the normal widget, you may need to render an invisible one.
      // This code tries to call hcaptcha.execute() if available (common pattern for invisible hCaptcha)
      if (typeof hcaptcha !== 'undefined' && typeof hcaptcha.execute === 'function') {
        // hcaptcha.execute returns a promise in recent versions if you pass the widget id, otherwise it uses callback.
        // We try both patterns.
        return new Promise((resolve) => {
          try {
            // Try promise-style execute (widgetId omitted for single widget)
            const result = hcaptcha.execute();
            if (result && typeof result.then === 'function') {
              result.then((token) => resolve(token)).catch(() => resolve(null));
            } else {
              // fallback: hcaptcha.execute(widgetId, callback) style
              // Provide a short timeout fallback
              let responded = false;
              const cb = (t) => { if (!responded) { responded = true; resolve(t); } };
              try { hcaptcha.execute(undefined, cb); } catch (e) { resolve(null); }
              setTimeout(() => { if (!responded) resolve(null); }, 5000);
            }
          } catch (e) {
            // maybe hcaptcha not configured for execute; return null
            console.warn("hcaptcha.execute() failed:", e);
            resolve(null);
          }
        });
      }
    } catch (e) {
      console.warn("getHcaptchaToken error:", e);
    }
    return null;
  }

  // ---------- Server upload fallback ----------
  // POST file to /send endpoint (multipart/form-data)
  // Shows upload progress using XHR (so we can track progress)
  function uploadToServer(file, receiverId, encryptionKey, hcaptchaToken) {
    return new Promise((resolve, reject) => {
      const fd = new FormData();
      fd.append('new-file', file);
      fd.append('receiver_id', receiverId);
      fd.append('encryption_key', encryptionKey || '');
      if (hcaptchaToken) fd.append('h-captcha-response', hcaptchaToken);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/send', true);
      xhr.withCredentials = true;

      xhr.upload.onprogress = function(e) {
        if (e.lengthComputable) {
          const pct = (e.loaded / e.total) * 100;
          setProgress(pct);
        }
      };
      xhr.onload = function() {
        try {
          const status = xhr.status;
          let json = null;
          try { json = JSON.parse(xhr.responseText); } catch (e) { json = null; }
          if (status >= 200 && status < 300) {
            resolve(json || { ok: true });
          } else {
            reject(json || { ok: false, status: status, text: xhr.responseText });
          }
        } catch (err) {
          reject({ ok: false, error: err.message });
        }
      };
      xhr.onerror = function() {
        reject({ ok: false, error: 'network_error' });
      };
      xhr.send(fd);
    });
  }

  // ---------- Click handler ----------
  if (startBtn) {
    startBtn.addEventListener('click', async (ev) => {
      ev.preventDefault();
      resetProgress();
      setStatus('');
      if (!fileInput || !fileInput.files || fileInput.files.length === 0) { setStatus("Select a file to send", true); return; }
      const file = fileInput.files[0];
      const receiverId = receiverSelect ? receiverSelect.value : null;
      if (!receiverId) { setStatus("Select a receiver", true); return; }
      const password = keyInput ? keyInput.value.trim() : null;
      if (!password) { setStatus("Enter encryption key", true); return; }

      // check follow/permission
      setStatus("Verifying follow/permission...");
      try {
        const r = await fetch(`/api/check_follow?to=${encodeURIComponent(receiverId)}`, { credentials: 'same-origin' });
        const j = await r.json();
        if (!j.allowed) { setStatus("You are not allowed to send to this user (follow requirement).", true); return; }
      } catch (err) {
        console.error("check_follow error:", err);
        setStatus("Follow-check failed: " + (err.message || err), true);
        return;
      }

      setStatus("Checking recipient online status...");
      const online = await checkSingleOnline(receiverId);

      // If recipient offline -> fallback to server upload
      if (!online) {
        setStatus("Recipient appears to be offline — uploading file to server as fallback...");
        try {
          // attempt to obtain hCaptcha token (if page has hCaptcha configured)
          let token = null;
          try { token = await getHcaptchaToken(); } catch (e) { token = null; }
          if (!token) console.debug("No hCaptcha token available (skipping).");

          const res = await uploadToServer(file, receiverId, password, token);
          if (res && res.ok) {
            setStatus("File uploaded to server for recipient. They will be notified.", false);
            setProgress(100);
            // optionally reset UI (clear file input)
            // fileInput.value = '';
          } else {
            console.warn("Server upload returned error:", res);
            setStatus("Server upload failed: " + (res.error || res.status || JSON.stringify(res)), true);
          }
        } catch (err) {
          console.error("uploadToServer error:", err);
          setStatus("Upload failed: " + (err.error || err.message || JSON.stringify(err)), true);
        }
        return;
      }

      // If online -> proceed with P2P flow
      setStatus("Starting P2P transfer — creating connection...");
      await startAsCaller(file, password);
    });
  }

  // ---------------- Presence helpers ----------------

  // Bulk fetch: POST /api/online_users with list of ids
  async function fetchOnlineBulk() {
    try {
      const opts = Array.from(receiverSelect ? receiverSelect.options : []).filter(o => o.value);
      const ids = opts.map(o => Number(o.value));
      if (!ids.length) return;

      const resp = await fetch('/api/online_users', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_ids: ids })
      });
      if (!resp.ok) throw new Error('bulk presence failed');
      const j = await resp.json();
      const map = j.online || {};
      for (const opt of opts) {
        const id = String(opt.value);
        const name = opt.getAttribute('data-username') || opt.textContent.replace(/^\u25CF\s*/, '');
        if (map[id]) opt.textContent = '\u25CF ' + name;
        else opt.textContent = name;
      }
    } catch (e) {
      throw e;
    }
  }

  // Per-user socket timeout fallback
  async function checkAllOnline() {
    const opts = Array.from(receiverSelect ? receiverSelect.options : []).filter(o => o.value);
    for (const opt of opts) {
      opt.textContent = opt.getAttribute('data-username') || opt.textContent;
    }
    for (const opt of opts) {
      const uid = opt.value;
      try {
        const online = await new Promise(res => {
          socket.timeout(3000).emit(CHECK_ONLINE_EVENT, { user_id: uid }, (err, response) => {
            if (err) { res(false); return; }
            res(response && response.online);
          });
        });
        if (online) {
          const name = opt.getAttribute('data-username') || opt.textContent;
          opt.textContent = '\u25CF ' + name;
        } else {
          opt.textContent = (opt.getAttribute('data-username') || opt.textContent).replace(/^\u25CF\s*/, '');
        }
      } catch (e) {
        // ignore
      }
    }
  }

  // single-check: try bulk with single id first, else fallback to socket
  async function checkSingleOnline(uid) {
    try {
      const resp = await fetch('/api/online_users', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_ids: [Number(uid)] })
      });
      if (!resp.ok) throw new Error('bulk endpoint failed');
      const j = await resp.json();
      return Boolean(j.online && j.online[String(uid)]);
    } catch (e) {
      // fallback
      try {
        const online = await new Promise(res => {
          socket.timeout(3000).emit(CHECK_ONLINE_EVENT, { user_id: uid }, (err, response) => {
            if (err) { res(false); return; }
            res(response && response.online);
          });
        });
        return Boolean(online);
      } catch (ex) {
        return false;
      }
    }
  }

  if (refreshOnlineBtn) refreshOnlineBtn.addEventListener('click', () => {
    fetchOnlineBulk().catch(() => checkAllOnline());
  });

  window.addEventListener('beforeunload', () => {
    try { if (dc) dc.close(); if (pc) pc.close(); } catch(e){}
  });

  // initial presence update if socket already connected
  if (socket && socket.connected) {
    fetchOnlineBulk().catch(() => checkAllOnline());
  }

})();
