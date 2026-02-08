// static/js/follow_popup.js
// Controls the floating follow-request popup (open/close, accessibility + actions)
(function () {
  "use strict";

  const bell = document.getElementById("followRequestIcon");
  const popup = document.getElementById("followRequestPopup");
  const badge = document.getElementById("notif-count");

  if (!bell || !popup) return;

  /* ===============================
     Popup open / close
  =============================== */

  function isOpen() {
    return popup.classList.contains("show");
  }

  function openPopup() {
    popup.classList.remove("hidden");
    requestAnimationFrame(() => {
      popup.classList.add("show");
      popup.setAttribute("aria-hidden", "false");
      bell.setAttribute("aria-expanded", "true");
      try { popup.focus({ preventScroll: true }); } catch {}
    });
  }

  function closePopup() {
    popup.classList.remove("show");
    popup.setAttribute("aria-hidden", "true");
    bell.setAttribute("aria-expanded", "false");

    const onEnd = () => {
      popup.classList.add("hidden");
      popup.removeEventListener("transitionend", onEnd);
    };
    popup.addEventListener("transitionend", onEnd);
  }

  bell.addEventListener("click", (ev) => {
    ev.stopPropagation();
    isOpen() ? closePopup() : openPopup();
  });

  document.addEventListener("click", (ev) => {
    if (!isOpen()) return;
    if (popup.contains(ev.target) || bell.contains(ev.target)) return;
    closePopup();
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && isOpen()) closePopup();
  });

  popup.addEventListener("click", (ev) => ev.stopPropagation());

  /* ===============================
     ACCEPT / REJECT HANDLER (FIXED)
     Bound to POPUP, not document
  =============================== */

  popup.addEventListener("click", async (ev) => {
    const acceptBtn = ev.target.closest(".btn-accept-follow");
    const rejectBtn = ev.target.closest(".btn-reject-follow");

    if (!acceptBtn && !rejectBtn) return;

    ev.preventDefault();

    const btn = acceptBtn || rejectBtn;
    const followId = btn.dataset.followId;
    const fromUserId = btn.dataset.userId;

    if (!followId) {
      console.error("Missing data-follow-id");
      return;
    }

    const url = acceptBtn
      ? `/follow/accept/${followId}`
      : `/follow/reject/${followId}`;

    btn.disabled = true;
    btn.textContent = acceptBtn ? "Accepting…" : "Rejecting…";

    try {
      const res = await fetch(url, {
        method: "POST",
        credentials: "same-origin"
      });

      if (!res.ok) throw new Error("Request failed");

      // Remove card with small animation
      const card = btn.closest(".follow-request-card");
      if (card) {
        card.style.transition = "opacity 150ms ease, transform 150ms ease";
        card.style.opacity = "0";
        card.style.transform = "translateX(6px)";
        setTimeout(() => card.remove(), 160);
      }

      // Refresh badge count
      fetch("/notifications/count")
        .then(r => r.json())
        .then(d => {
          if (badge) badge.textContent = d.count > 0 ? d.count : "";
        });

      // Sync users.html
      if (fromUserId) {
        window.dispatchEvent(new CustomEvent("follow:updated", {
          detail: {
            userId: Number(fromUserId),
            state: acceptBtn ? "accepted" : "rejected"
          }
        }));
      }

    } catch (err) {
      console.error("Follow action failed:", err);
      alert("Failed to process follow request. Please try again.");
      btn.disabled = false;
    }
  });

})();
