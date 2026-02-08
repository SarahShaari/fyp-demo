// static/js/toggle_fallback.js
// Minimal, idempotent fallback to attach handlers to .toggle-password buttons
// when password_toggle.js didn't wire them (e.g. timing or re-render issues).

(function () {
  "use strict";
  try {
    document.querySelectorAll('.toggle-password').forEach(btn => {
      try {
        // avoid double-binding and respect main script
        if (btn.__pwToggleHandler || btn.__simpleToggleHandler) return;

        if (btn.tagName === 'BUTTON') btn.type = 'button';

        const handler = function (ev) {
          ev && ev.preventDefault && ev.preventDefault();
          const target = btn.dataset.target;
          const input = target ? document.getElementById(target) : (btn.previousElementSibling || btn.parentElement.querySelector('input'));
          if (!input) return;
          const was = input.type === 'password';
          input.type = was ? 'text' : 'password';

          const icon = btn.querySelector('i');
          if (icon && icon.classList) {
            icon.classList.toggle('bi-eye-fill', !was);
            icon.classList.toggle('bi-eye-slash-fill', was);
          } else {
            btn.textContent = was ? '🙈' : '👁️';
          }

          btn.__simpleToggleHandler = handler;
          btn.setAttribute('aria-pressed', (input.type === 'text').toString());
          btn.setAttribute('aria-label', input.type === 'text' ? 'Hide password' : 'Show password');

          try { input.focus({ preventScroll: true }); const pos = input.value ? input.value.length : 0; if (typeof input.setSelectionRange === 'function') input.setSelectionRange(pos,pos); } catch(e){}
        };

        btn.addEventListener('click', handler);
      } catch (perBtn) {
        // ignore per-button errors
      }
    });
  } catch (err) {
    console.error('toggle_fallback init error', err);
  }
})();
