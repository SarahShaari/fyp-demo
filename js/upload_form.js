// ----------- MODAL HELPER ----------
const errorModalEl = document.getElementById('uploadErrorModal');
const modalMessage = document.getElementById('modalErrorMessage');
let errorModal = null;
if (errorModalEl) {
  errorModal = new bootstrap.Modal(errorModalEl);
}

function showPopupError(msg) {
  if (errorModal && modalMessage) {
    modalMessage.textContent = msg;
    errorModal.show();
  } else {
    alert(msg); // Fallback
  }
}

// ----------- FLASH MESSAGE INTERCEPTION ----------
// If a flash message about file size exists, show it in the modal too
const dangerAlerts = document.querySelectorAll('.alert-danger');
dangerAlerts.forEach(alertEl => {
  if (alertEl.textContent.includes('too large') || alertEl.textContent.includes('3MB')) {
    showPopupError(alertEl.textContent.trim());
    alertEl.style.display = 'none'; // Hide the static alert if showing popup
  }
});

// ----------- EXPIRATION SECTION SHOW/HIDE ----------
function showExpiration(show) {
  if (!expirationWrap || !expirationInput) return;
  if (show) {
    expirationWrap.style.display = '';
    expirationInput.disabled = false;
    expirationWrap.setAttribute('aria-hidden', 'false');
    if (storageTemporary) storageTemporary.setAttribute('aria-expanded', 'true');
    if (storageStay) storageStay.setAttribute('aria-expanded', 'false');
  } else {
    expirationWrap.style.display = 'none';
    expirationInput.disabled = true;
    expirationInput.value = '';
    expirationWrap.setAttribute('aria-hidden', 'true');
    if (storageTemporary) storageTemporary.setAttribute('aria-expanded', 'false');
    if (storageStay) storageStay.setAttribute('aria-expanded', 'true');
  }
}

function initStorageUI() {
  if (storageTemporary && storageTemporary.checked) {
    showExpiration(true);
  } else {
    showExpiration(false);
  }
}

if (storageTemporary) {
  storageTemporary.addEventListener('change', function () {
    if (storageTemporary.checked) {
      showExpiration(true);
    }
  });
}

if (storageStay) {
  storageStay.addEventListener('change', function () {
    if (storageStay.checked) {
      if (storageStay.disabled) {
        if (storageTemporary) storageTemporary.checked = true;
        showExpiration(true);
        return;
      }
      showExpiration(false);
    }
  });
}

// ----------- FILE PREVIEW ----------
if (fileInput) {
  fileInput.addEventListener('change', function (e) {
    const f = e.target.files && e.target.files[0];
    if (f) {
      const kb = Math.round(f.size / 1024);
      fileInfo.textContent = `${f.name} — ${kb} KB`;

      // Immediate check on selection
      const maxBytes = parseInt(uploadForm.dataset.maxBytes || '0', 10);
      if (maxBytes > 0 && f.size > maxBytes) {
        showPopupError(`❌ File is too large. Maximum allowed size is ${(maxBytes / (1024 * 1024)).toFixed(2)} MB.`);
      }
    } else {
      fileInfo.textContent = 'No file selected.';
    }
  });
}

// ----------- DOUBLE SUBMIT + MAX FILE SIZE CHECK ----------
if (uploadForm && submitBtn) {
  uploadForm.addEventListener('submit', function (e) {
    const maxBytes = parseInt(uploadForm.dataset.maxBytes || '0', 10);
    const f = fileInput && fileInput.files && fileInput.files[0];

    // --- 1) Max file size check (client-side) ---
    if (f && maxBytes > 0 && f.size > maxBytes) {
      e.preventDefault();
      showPopupError(`❌ File is too large.\nMaximum allowed size is ${(maxBytes / (1024 * 1024)).toFixed(2)} MB.`);
      return;
    }

    // --- 2) Prevent double-submit ---
    submitBtn.disabled = true;
    submitBtn.dataset.origText = submitBtn.innerHTML;
    submitBtn.innerHTML = 'Uploading… ⏳';

    // Failsafe: re-enable after 60s (in case network error occurs)
    setTimeout(() => {
      submitBtn.disabled = false;
      submitBtn.innerHTML = submitBtn.dataset.origText || '⬆️ Upload File';
    }, 60000);
  });
}

// ----------- PASSWORD TOGGLE (fallback) ----------
document.querySelectorAll('.toggle-password').forEach(btn => {
  btn.addEventListener('click', () => {
    const targetId = btn.getAttribute('data-target');
    const el = document.getElementById(targetId);
    if (!el) return;
    if (el.type === 'password') {
      el.type = 'text';
      btn.setAttribute('title', 'Hide');
      btn.setAttribute('aria-label', 'Hide password');
    } else {
      el.type = 'password';
      btn.setAttribute('title', 'Show');
      btn.setAttribute('aria-label', 'Show password');
    }
  });
});

// Initialize
initStorageUI();
});

// ----------------------
// Permanent fallback for upload page toggle
// ----------------------
// This runs after DOMContentLoaded handlers above; safe and idempotent.
(function () {
  try {
    // target only the encryption_key toggle on upload page
    const btn = document.querySelector('.toggle-password[data-target="encryption_key"]');
    const input = document.getElementById('encryption_key');
    if (!btn || !input) return;

    // If the main password_toggle has already wired the button, do nothing
    if (btn.__pwToggleHandler) return;

    // Attach minimal, robust click handler
    if (btn.__simpleToggleHandler) btn.removeEventListener('click', btn.__simpleToggleHandler);
    const simpleToggle = function (ev) {
      ev && ev.preventDefault && ev.preventDefault();
      const wasPassword = input.type === 'password';
      input.type = wasPassword ? 'text' : 'password';

      const icon = btn.querySelector('i');
      if (icon && icon.classList) {
        icon.classList.toggle('bi-eye-fill', !wasPassword);
        icon.classList.toggle('bi-eye-slash-fill', wasPassword);
      } else {
        btn.textContent = wasPassword ? '🙈' : '👁️';
      }

      btn.setAttribute('aria-pressed', (input.type === 'text').toString());
      btn.setAttribute('aria-label', input.type === 'text' ? 'Hide password' : 'Show password');

      try {
        input.focus({ preventScroll: true });
        const pos = input.value ? input.value.length : 0;
        if (typeof input.setSelectionRange === 'function') input.setSelectionRange(pos, pos);
      } catch (e) { }
    };

    btn.__simpleToggleHandler = simpleToggle;
    btn.addEventListener('click', simpleToggle);

    // Sync icon initially
    const icon = btn.querySelector('i');
    if (icon && icon.classList) {
      if (input.type === 'text') { icon.classList.remove('bi-eye-fill'); icon.classList.add('bi-eye-slash-fill'); }
      else { icon.classList.remove('bi-eye-slash-fill'); icon.classList.add('bi-eye-fill'); }
    }
  } catch (err) {
    console.error("upload toggle fallback error:", err);
  }
})();
