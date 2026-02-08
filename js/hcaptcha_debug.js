// static/js/hcaptcha_debug.js
// DEV-ONLY helper for hCaptcha debugging.
// Logs whether a token is injected on form submit.
// Safe: auto-disables outside localhost.

(function () {
  const devHosts = ["localhost", "127.0.0.1"];
  if (!devHosts.includes(window.location.hostname)) return;

  function attachDebug() {
    const form = document.querySelector("form");
    if (!form) return;

    form.addEventListener(
      "submit",
      function () {
        const tokenEl =
          document.querySelector('textarea[name="h-captcha-response"]') ||
          document.querySelector('input[name="h-captcha-response"]');

        const status = document.getElementById("hcaptcha-status");

        if (tokenEl && tokenEl.value) {
          console.log("hCaptcha DEBUG: token present ✔");
          console.log(
            "hCaptcha DEBUG: token preview:",
            tokenEl.value.slice(0, 8) + "..."
          );
          if (status) {
            status.textContent = "CAPTCHA completed ✔";
            status.style.color = "green";
          }
        } else {
          console.warn("hCaptcha DEBUG: token missing ✖ (human failed or not completed)");
          if (status) {
            status.textContent = "CAPTCHA not completed or failed";
            status.style.color = "red";
          }
        }
      },
      { capture: true }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", attachDebug);
  } else {
    attachDebug();
  }
})();
