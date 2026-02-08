// static/js/download_page.js

(function () {
  "use strict";

  const form = document.getElementById("download-key-form");
  const btn = document.getElementById("download-btn");

  if (!form || !btn) {
    console.warn("download_page.js: form or button missing");
    return;
  }

  form.addEventListener(
    "submit",
    function () {
      btn.disabled = true;
      btn.dataset.origText = btn.innerHTML;
      btn.innerHTML = "Downloading… ⏳";

      // failsafe: re-enable after 60s
      setTimeout(() => {
        btn.disabled = false;
        btn.innerHTML = btn.dataset.origText || "⬇️ Download";
      }, 60000);
    },
    { once: true }
  );
})();
