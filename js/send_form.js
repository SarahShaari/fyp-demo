// static/js/send_form.js
document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("transfer-form");
  const fileId = document.getElementById("file_id");
  const uploadGroup = document.getElementById("upload-group");
  const newFileInput = document.getElementById("new_file");
  const newFileInfo = document.getElementById("new-file-info");
  const receiverSelect = document.getElementById("receiver_id");
  const encryptionKey = document.getElementById("encryption_key");
  const keyGroup = document.getElementById("key-group");
  const maxBytes = parseInt(form.dataset.maxBytes || "0", 10);

  // -------------------------
  // Update UI state
  // -------------------------
  function updateUI() {
    const existingChosen = fileId.value !== "";

    if (existingChosen) {
      uploadGroup.style.display = "none";
      newFileInput.disabled = true;
      newFileInput.value = "";
      newFileInfo.textContent = "Using existing file — upload disabled.";

      keyGroup.style.display = "none";
      encryptionKey.disabled = true;
      encryptionKey.value = "";
    } else {
      uploadGroup.style.display = "";
      newFileInput.disabled = false;
      newFileInfo.textContent = "No file selected.";

      keyGroup.style.display = "";
      encryptionKey.disabled = false;
    }
  }

  // -------------------------
  // Show selected filename
  // -------------------------
  newFileInput.addEventListener("change", function () {
    const f = newFileInput.files && newFileInput.files[0];
    if (!f) {
      newFileInfo.textContent = "No file selected.";
      return;
    }

    let sizeText = f.size + " bytes";
    if (f.size > 1024) {
      sizeText = (f.size / 1024).toFixed(2) + " KB";
      if (f.size > 1024 * 1024) {
        sizeText = (f.size / (1024 * 1024)).toFixed(2) + " MB";
      }
    }

    newFileInfo.textContent = `Selected: ${f.name} — ${sizeText}`;

    if (maxBytes > 0 && f.size > maxBytes) {
      newFileInfo.textContent += " (exceeds max allowed size)";
    }
  });

  // watch existing file selection
  fileId.addEventListener("change", updateUI);

  // initial UI state
  updateUI();

  // -------------------------
  // SUBMIT VALIDATION
  // -------------------------
  form.addEventListener("submit", function (ev) {
    // must pick recipient
    if (!receiverSelect.value) {
      ev.preventDefault();
      alert("Please select a recipient.");
      receiverSelect.focus();
      return;
    }

    // uploading new file
    if (!fileId.value) {
      const f = newFileInput.files && newFileInput.files[0];
      if (!f) {
        ev.preventDefault();
        alert("Please choose a file to upload (or select an existing file).");
        newFileInput.focus();
        return;
      }

      if (maxBytes > 0 && f.size > maxBytes) {
        ev.preventDefault();
        alert("Selected file exceeds maximum allowed size.");
        newFileInput.focus();
        return;
      }
    } else {
      // existing file chosen → clear upload + key (defense-in-depth)
      newFileInput.value = "";
      encryptionKey.value = "";
    }

    // mandatory encryption key check
    if (!encryptionKey.disabled && !encryptionKey.value.trim()) {
      ev.preventDefault();
      alert("Encryption key is required to protect your file.");
      encryptionKey.focus();
      return;
    }

    // allow submit
  });
});
