// static/js/force_logout.js

(function () {
  // Socket must already be initialized elsewhere (notifications.js)
  if (typeof socket === "undefined") {
    console.warn("Socket.IO not initialized; force_logout disabled.");
    return;
  }

  socket.on("force_logout", function (data) {
    console.warn("Force logout received:", data);

    // Optional: customize message by reason
    let message = "You have been logged out from another session.";
    if (data && data.reason === "admin_kick") {
      message = "You have been logged out by an administrator.";
    }

    alert(message);

    // Hard redirect — guarantees session reset
    window.location.replace("/login");
  });
})();
