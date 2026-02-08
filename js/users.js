// static/js/users.js
(function () {
  "use strict";

  const usersList = document.getElementById("users-list");

  function setRowStatus(userId, html) {
    const row = document.getElementById("user-row-" + userId);
    if (!row) return;

    let status = row.querySelector(".action-status");
    if (!status) {
      status = document.createElement("span");
      status.className = "action-status";
      status.style =
        "display:inline-block; margin-left:.75rem; font-size:.9rem; color:#333;";
      const target = row.querySelector("div:last-child");
      if (target) target.appendChild(status);
      else row.appendChild(status);
    }
    status.innerHTML = html || "";
  }

  async function postJSON(url) {
    try {
      const res = await fetch(url, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      });
      const text = await res.text();
      try {
        return { ok: res.ok, status: res.status, json: JSON.parse(text), text };
      } catch {
        return { ok: res.ok, status: res.status, json: null, text };
      }
    } catch (err) {
      return { ok: false, status: 0, json: null, text: String(err) };
    }
  }

  async function onDocumentClick(e) {
    const followBtn = e.target.closest(".btn-follow");
    const unfollowBtn = e.target.closest(".btn-unfollow");
    if (!followBtn && !unfollowBtn) return;

    e.preventDefault();

    if (followBtn) {
      const uid = followBtn.dataset.userId;
      followBtn.disabled = true;
      const result = await postJSON(`/follow/${uid}`);

      if (result.ok && result.json) {
        setRowStatus(uid, result.json.status || "Request Sent");
        followBtn.remove();
      } else {
        alert("Follow failed");
        followBtn.disabled = false;
      }
      return;
    }

    if (unfollowBtn) {
      const uid = unfollowBtn.dataset.userId;
      const res = await postJSON(`/unfollow/${uid}`);
      if (res.ok) {
        setRowStatus(uid, "Unfollowed");
        const btn = document.createElement("button");
        btn.className = "btn-follow";
        btn.dataset.userId = uid;
        btn.textContent = "Follow";
        unfollowBtn.replaceWith(btn);
      } else {
        alert("Unfollow failed");
      }
    }
  }

  document.addEventListener("click", onDocumentClick);

  // ============================
  // SYNC FROM FOLLOW REQUEST UI
  // ============================
  window.addEventListener("follow:updated", (e) => {
    const { userId, state } = e.detail || {};
    if (!userId || !state) return;

    const row = document.getElementById("user-row-" + userId);
    if (!row) return;

    const actionCell = row.querySelector("div:last-child");
    if (!actionCell) return;

    const oldStatus = row.querySelector(".action-status");
    if (oldStatus) oldStatus.remove();

    if (state === "accepted") {
      actionCell.innerHTML = `
        <button class="btn-follow" data-user-id="${userId}">
          Follow Back
        </button>
      `;
      setRowStatus(userId, "Request accepted");
    }

    if (state === "rejected") {
      actionCell.innerHTML = `
        <button class="btn-follow" data-user-id="${userId}">
          Follow
        </button>
      `;
      setRowStatus(userId, "Request rejected");
    }
  });

  window.APP_USERS_DEBUG = { postJSON, setRowStatus };

  console.debug(
    "users.js loaded, CURRENT_USER_ID =",
    window.CURRENT_USER_ID || window.APP_CURRENT_USER_ID
  );
})();
