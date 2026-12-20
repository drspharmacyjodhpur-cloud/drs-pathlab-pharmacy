"use strict";

(function () {
  const ADMIN_URL = "/admin";

  async function verifySession() {
    const status = document.getElementById("status");

    try {
      const response = await fetch("/api/me", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      });

      if (response.status === 401 || response.status === 403) {
        if (status) {
          status.textContent = "Session expired. Redirecting to admin login...";
        }

        window.location.replace(ADMIN_URL);
        return;
      }

      if (!response.ok) {
        if (status) {
          status.textContent = "Unable to verify login. Please refresh.";
        }
        return;
      }

      const data = await response.json();

      if (!data.user) {
        window.location.replace(ADMIN_URL);
      }

    } catch (error) {
      if (status) {
        status.textContent = "Connection error. Please check your internet.";
      }
    }
  }

  document.addEventListener("DOMContentLoaded", verifySession);
})();
