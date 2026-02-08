// static/js/socket_init.js
(function () {
  "use strict";

  // Prevent double init
  if (window.socket) return;

  const socket = io({
    transports: ["websocket"],   // stable, avoids polling edge cases
    withCredentials: true
  });

  socket.on("connect", () => {
    console.log("[socket] connected:", socket.id);
  });

  socket.on("disconnect", (reason) => {
    console.warn("[socket] disconnected:", reason);
  });

  // Expose globally
  window.socket = socket;
})();
