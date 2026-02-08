// static/js/notifications.js
// Unified notifications handler: follow requests + file transfers
// Adds RELIABLE SOUND + TOAST + AUTO-REFRESH + SOCKET RETRY

(function () {
  "use strict";

  const badge = document.getElementById("notif-count");
  const list = document.getElementById("request-list");

  // If we are not on a page with the notification list/bell, we might still want toasts?
  // But usually the bell is in the navbar, so it should be everywhere.
  if (!list) console.warn("Notification list not found (might be intended on some pages)");

  /* =====================================================
     🔊 SOUND SETUP
  ===================================================== */
  // Reliable hosted sound. 
  // Public URL avoids local 404s.
  const SOUND_URL = "https://actions.google.com/sounds/v1/alarms/beep_short.ogg";
  const notifSound = new Audio(SOUND_URL);
  notifSound.preload = "auto";
  notifSound.volume = 0.8;

  function playSound() {
    console.log("🔔 Attempting to play sound...");
    try {
      // Cloning node allows overlapping sounds if multiple come in fast
      const soundClone = notifSound.cloneNode();
      soundClone.volume = 0.8;
      soundClone.play().then(() => {
        console.log("✅ Sound played.");
      }).catch((e) => {
        console.warn("❌ Sound blocked. User interaction required.", e);
      });
    } catch (err) {
      console.error("❌ Audio error:", err);
    }
  }

  /* =====================================================
     🔔 TOAST SETUP
  ===================================================== */

  function showToast(title, message) {
    let container = document.getElementById("notif-toast-container");

    if (!container) {
      container = document.createElement("div");
      container.id = "notif-toast-container";
      container.style.position = "fixed";
      container.style.top = "1rem";
      container.style.right = "1rem";
      container.style.zIndex = "9999"; // Very high z-index
      container.setAttribute("aria-live", "polite");
      container.setAttribute("aria-atomic", "true");
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = "toast show mb-2";
    toast.style.minWidth = "300px";
    toast.style.backgroundColor = "#fff";
    toast.style.boxShadow = "0 0.5rem 1rem rgba(0, 0, 0, 0.2)";
    toast.style.borderLeft = "4px solid #0d6efd"; // Blue accent

    toast.innerHTML = `
      <div class="toast-header">
        <strong class="me-auto">${title}</strong>
        <button type="button" class="btn-close ms-2" aria-label="Close"></button>
      </div>
      <div class="toast-body fs-6">${message}</div>
    `;

    container.appendChild(toast);

    toast.querySelector(".btn-close").addEventListener("click", () => {
      toast.remove();
    });

    setTimeout(() => toast.remove(), 6000);
  }

  /* =====================================================
     Helpers
  ===================================================== */

  function setBadge(n) {
    if (!badge) return;
    badge.textContent = n > 0 ? String(n) : "";
    badge.style.display = n > 0 ? "flex" : "none"; // Ensure flex for centering if CSS uses it
  }

  async function post(url) {
    try {
      const res = await fetch(url, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" }
      });
      return res.ok;
    } catch (e) {
      console.error("POST failed:", e);
      return false;
    }
  }

  function animateRemove(el) {
    if (!el) return;
    el.style.transition = "opacity 160ms ease, transform 160ms ease";
    el.style.opacity = "0";
    el.style.transform = "translateX(6px)";
    setTimeout(() => el.remove(), 180);
  }

  function decrementBadge() {
    const cur = parseInt(badge?.textContent || "0", 10);
    setBadge(Math.max(0, cur - 1));
  }

  /* =====================================================
     DATA FETCHING & RENDERING
  ===================================================== */

  function renderFollowItem(item) {
    const li = document.createElement("li");
    li.className = "follow-request-item d-flex justify-content-between align-items-center p-2 border-bottom";
    li.dataset.type = "follow";

    li.innerHTML = `
      <div class="me-2">
        <strong>${item.username}</strong>
        <div class="small text-muted">sent you a follow request</div>
      </div>
      <div class="btn-group btn-group-sm">
        <button class="btn btn-outline-success follow-accept-btn"
          data-follow-id="${item.id}">Accept</button>
        <button class="btn btn-outline-danger follow-reject-btn"
          data-follow-id="${item.id}">Reject</button>
      </div>
    `;
    return li;
  }

  function renderFileItem(item) {
    const li = document.createElement("li");
    li.className = "follow-request-item d-flex justify-content-between align-items-center p-2 border-bottom";
    li.style.backgroundColor = "#f8f9fa"; // Slight tint for files
    li.dataset.type = "file";

    li.innerHTML = `
      <div class="me-2" style="overflow:hidden;">
        <strong>${item.from_username}</strong>
        <div class="small text-muted text-truncate" style="max-width: 180px;">${item.message}</div>
      </div>
      <div class="btn-group btn-group-sm">
        <a href="/transfer/download/${item.transfer_id}"
           class="btn btn-outline-primary btn-sm">View</a>
        <button class="btn btn-outline-secondary notif-close-btn btn-sm"
          data-notif-id="${item.id}">✕</button>
      </div>
    `;
    return li;
  }

  // Core refresh logic
  function refreshNotifications() {
    if (!list) return;

    fetch("/notifications/incoming", { credentials: "same-origin" })
      .then(r => r.json())
      .then(items => {
        list.innerHTML = "";

        if (!Array.isArray(items) || items.length === 0) {
          list.innerHTML = `<li class="text-muted small p-2 text-center">No notifications</li>`;
          setBadge(0);
          return;
        }

        let count = 0;
        items.forEach(item => {
          let li = null;
          if (item.type === "follow") li = renderFollowItem(item);
          else if (item.type === "file") li = renderFileItem(item);

          if (li) {
            list.appendChild(li);
            count += 1;
          }
        });

        setBadge(count);
      })
      .catch((err) => {
        console.error("Failed to load notifications", err);
        list.innerHTML = `<li class="text-danger small p-2">Error loading</li>`;
      });
  }

  /* =====================================================
     Click handling
  ===================================================== */
  if (list) {
    list.addEventListener("click", async (e) => {
      const acceptBtn = e.target.closest(".follow-accept-btn");
      const rejectBtn = e.target.closest(".follow-reject-btn");
      const closeBtn = e.target.closest(".notif-close-btn");

      // Close file notification
      if (closeBtn) {
        e.preventDefault();
        const li = closeBtn.closest("li");
        const notifId = closeBtn.dataset.notifId;
        if (notifId) await post(`/notifications/delete/${notifId}`);
        animateRemove(li);
        decrementBadge();
        return;
      }

      // Accept / Reject follow
      if (!acceptBtn && !rejectBtn) return;
      e.preventDefault();

      const btn = acceptBtn || rejectBtn;
      const followId = btn.dataset.followId;
      const li = btn.closest("li");

      if (!followId || !li) return;

      btn.disabled = true;
      btn.textContent = "...";

      const ok = await post(
        acceptBtn
          ? `/follow/accept/${followId}`
          : `/follow/reject/${followId}`
      );

      if (!ok) {
        alert("Action failed. Please refresh.");
        btn.disabled = false;
        return;
      }

      animateRemove(li);
      decrementBadge();
      setTimeout(refreshNotifications, 1000); // sync
    });
  }

  /* =====================================================
     Initial load
  ===================================================== */
  refreshNotifications();

  /* =====================================================
     🔥 REAL-TIME SOCKET EVENTS (WITH RETRY)
  ===================================================== */

  function setupSocketListeners() {
    if (!window.socket || !window.socket.connected) {
      console.log("⏳ Socket not ready/connected yet, retrying in 500ms...");
      // Check again in 500ms. If socket_init runs late, this catches it.
      setTimeout(setupSocketListeners, 500);
      return;
    }

    console.log("✅ Socket found and connected. Attaching listeners.");
    const s = window.socket;

    // Remove old listeners to avoid duplicates if re-run
    s.off("follow_request");
    s.off("file_transfer");
    s.off("notification");

    s.on("follow_request", (data) => {
      console.log("Received follow_request:", data);
      playSound();
      showToast("New Follow Request", `${data.from_username} sent you a request`);
      refreshNotifications();
    });

    s.on("file_transfer", (data) => {
      console.log("Received file_transfer:", data);
      playSound();
      showToast("New File Received", `${data.from_username} sent you a file.`);
      refreshNotifications();
    });

    s.on("notification", (data) => {
      if (data && typeof data.count === "number") {
        setBadge(data.count);
      }
      refreshNotifications();
    });
  }

  // Start the check loop
  setupSocketListeners();

})();
