// static/js/boot_vars.js
(function () {
  "use strict";
  try {
    const params = new URLSearchParams(window.location.search);
    const uid = params.get('uid');
    if (uid === null) {
      // leave existing value or set null
      window.CURRENT_USER_ID = window.CURRENT_USER_ID ?? null;
    } else {
      window.CURRENT_USER_ID = uid === "null" ? null : Number(uid);
    }
  } catch (e) {
    // fallback
    window.CURRENT_USER_ID = window.CURRENT_USER_ID ?? null;
  }
})();
