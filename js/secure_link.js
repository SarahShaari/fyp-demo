document.addEventListener("DOMContentLoaded", () => {

  // Generate secure link
  document.querySelectorAll(".generate-link-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const fileId = btn.dataset.fileId;
      const box = document.getElementById(`secure-link-box-${fileId}`);
      const input = box.querySelector(".secure-link-input");

      // Reset UI
      box.classList.remove("d-none");
      input.value = "Generating secure link...";

      try {
        const res = await fetch("/share/generate", {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "X-Requested-With": "XMLHttpRequest"
          },
          body: new URLSearchParams({
            file_id: fileId
          })
        });

        if (!res.ok) {
          throw new Error("Failed to generate link");
        }

        const data = await res.json();
        input.value = data.link;

      } catch (err) {
        input.value = "❌ Failed to generate link";
        console.error(err);
      }
    });
  });

  // Copy to clipboard
  document.addEventListener("click", e => {
    if (!e.target.classList.contains("copy-link-btn")) return;

    const box = e.target.closest(".secure-link-box");
    const input = box.querySelector(".secure-link-input");

    input.select();
    document.execCommand("copy");

    e.target.textContent = "Copied!";
    setTimeout(() => {
      e.target.textContent = "Copy Link";
    }, 1500);
  });

});
