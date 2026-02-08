document.addEventListener("DOMContentLoaded", () => {

  /* ===============================
     TOGGLE SECURE LINK BOX
     =============================== */
  document.querySelectorAll(".toggle-secure-box-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const transferId = btn.dataset.transferId;
      const box = document.getElementById(`secure-transfer-link-box-${transferId}`);
      if (box) box.classList.toggle("d-none");
    });
  });

  /* ===============================
     GENERATE SECURE LINK
     =============================== */
  document.querySelectorAll(".generate-transfer-link-btn").forEach(btn => {

    btn.addEventListener("click", async () => {

      const transferId = btn.dataset.transferId;
      const box = document.getElementById(`secure-transfer-link-box-${transferId}`);
      if (!box) return;

      const usageType =
        box.querySelector(".usage-type-select")?.value || "single";
      const accessCode =
        box.querySelector(".access-code-input")?.value.trim() || "";
      const linkInput =
        box.querySelector(".secure-link-input");

      try {
        const resp = await fetch("/share/generate", {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded"
          },
          body: new URLSearchParams({
            transfer_id: transferId,
            usage_type: usageType,
            access_code: accessCode
          })
        });

        const data = await resp.json();

        if (!resp.ok) {
          alert(data.error || "Failed to generate link");
          return;
        }

        linkInput.value = data.link;

      } catch (err) {
        console.error(err);
        alert("Network error while generating link");
      }
    });
  });

  /* ===============================
     COPY LINK
     =============================== */
  document.querySelectorAll(".copy-link-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const box = btn.closest(".secure-link-box");
      const input = box?.querySelector(".secure-link-input");
      if (!input || !input.value) return;

      input.select();
      document.execCommand("copy");

      btn.textContent = "Copied ✓";
      setTimeout(() => {
        btn.textContent = "Copy Link";
      }, 1500);
    });
  });

});
