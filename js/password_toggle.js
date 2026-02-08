// static/js/password_toggle.js
(function () {
  "use strict";

  // Toggle a single input's visibility and update button ARIA + icon
  function toggleInputVisibility(btn) {
    if (!btn) return;

    // find the target input:
    // priority: data-target attribute (element id) -> input inside same .input-group -> closest previous input
    const targetId = btn.dataset.target;
    let input = null;

    if (targetId) {
      input = document.getElementById(targetId);
    }

    if (!input) {
      // try to find input in same input-group
      const group = btn.closest(".input-group");
      if (group) input = group.querySelector("input[type='password'], input[type='text'], input[type='email']");
    }

    if (!input) {
      // fallback: look for a preceding input element
      let prev = btn.previousElementSibling;
      while (prev) {
        if (prev.tagName && prev.tagName.toLowerCase() === "input") {
          input = prev;
          break;
        }
        prev = prev.previousElementSibling;
      }
    }

    if (!input) {
      console.warn("password_toggle: target input not found for button", btn);
      return;
    }

    // current state
    const isPassword = input.type === "password";

    // toggle type
    try {
      input.type = isPassword ? "text" : "password";
    } catch (e) {
      // some browsers/inputs might be readOnly — try clone fallback
      const newInput = input.cloneNode(true);
      newInput.type = isPassword ? "text" : "password";
      input.parentNode.replaceChild(newInput, input);
      input = newInput;
    }

    // update aria-pressed on button
    const pressed = isPassword === true ? "true" : "false";
    btn.setAttribute("aria-pressed", pressed);

    // update title/aria-label for clarity
    const showLabel = btn.getAttribute("data-show-label") || "Show password";
    const hideLabel = btn.getAttribute("data-hide-label") || "Hide password";
    btn.setAttribute("aria-label", isPassword ? hideLabel : showLabel);
    btn.title = isPassword ? hideLabel : showLabel;

    // Update icon inside the button if using bootstrap icons
    const icon = btn.querySelector("i");
    if (icon) {
      // prefer eye / eye-slash classes
      icon.classList.remove("bi-eye-fill", "bi-eye");
      icon.classList.remove("bi-eye-slash-fill", "bi-eye-slash");
      if (isPassword) {
        // was password, now shown -> show "eye-slash" (hide)
        if (icon.classList) icon.classList.add("bi-eye-slash-fill");
      } else {
        // was text, now password -> show "eye" (show)
        if (icon.classList) icon.classList.add("bi-eye-fill");
      }
    }
  }

  // Delegated click handler so dynamically added buttons work
  function onDocumentClick(e) {
    const btn = e.target.closest(".toggle-password");
    if (!btn) return;
    e.preventDefault();
    toggleInputVisibility(btn);
  }

  // Also allow toggling with keyboard (Space or Enter) when button is focused
  function onDocumentKeydown(e) {
    const btn = document.activeElement;
    if (!btn || !btn.classList) return;
    if (!btn.classList.contains("toggle-password")) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      toggleInputVisibility(btn);
    }
  }

  // Initialize: attach delegated listeners
  document.addEventListener("click", onDocumentClick, true);
  document.addEventListener("keydown", onDocumentKeydown, true);

  // Auto-enhancement: if there are toggle buttons with no aria-pressed set, initialize attribute
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".toggle-password").forEach((btn) => {
      if (!btn.hasAttribute("aria-pressed")) btn.setAttribute("aria-pressed", "false");
      // set sensible aria-label/title defaults if not provided
      if (!btn.getAttribute("aria-label")) btn.setAttribute("aria-label", "Show password");
      if (!btn.title) btn.title = "Show / hide password";
    });
  });

  // Expose for debugging/testing
  window.APP_PASSWORD_TOGGLE = {
    toggleInputVisibility
  };
})();
