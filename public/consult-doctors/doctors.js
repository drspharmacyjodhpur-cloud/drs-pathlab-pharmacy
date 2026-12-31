
(() => {
  "use strict";

  const container = document.getElementById("doctor-list");
  const status = document.getElementById("doctor-status");

  if (!container) return;

  const escapeHTML = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

  const fee = (value) =>
    "₹" + Number(value || 0).toLocaleString("en-IN");

  function doctorCard(doctor) {
    const modes = [];

    if (Number(doctor.chat_enabled)) {
      modes.push("Chat");
    }

    if (Number(doctor.video_enabled)) {
      modes.push("Video");
    }

    return `
      <article class="feature doctor-card">
        <div class="feature-icon">👨‍⚕️</div>

        <h3>${escapeHTML(doctor.full_name)}</h3>

        <p>
          <strong>${escapeHTML(doctor.qualification)}</strong>
        </p>

        <p>
          Specialty: ${escapeHTML(doctor.specialty)}
        </p>

        <p>
          Experience: ${Number(doctor.experience_years || 0)} years
        </p>

        ${doctor.bio ? `
          <p>${escapeHTML(doctor.bio)}</p>
        ` : ""}

        <div class="doctor-fees">
          ${Number(doctor.chat_enabled) ? `
            <p>💬 Chat fee: <strong>${fee(doctor.chat_fee)}</strong></p>
          ` : ""}

          ${Number(doctor.video_enabled) ? `
            <p>📹 Video fee: <strong>${fee(doctor.video_fee)}</strong></p>
          ` : ""}
        </div>

        <p>
          <strong>Available:</strong>
          ${modes.join(" / ") || "Not available"}
        </p>

        <span class="status">DRS VERIFIED</span>
      </article>
    `;
  }

  async function loadDoctors() {
    container.innerHTML = "";
    if (status) status.textContent = "Loading verified doctors...";

    try {
      const response = await fetch("/api/public/doctors", {
        method: "GET",
        headers: { "Accept": "application/json" },
        credentials: "same-origin"
      });

      if (!response.ok) {
        throw new Error("Doctor directory unavailable");
      }

      const data = await response.json();
      const doctors = Array.isArray(data.items) ? data.items : [];

      if (!doctors.length) {
        if (status) {
          status.textContent =
            "No approved doctor profiles are available yet. Please check again later.";
        }
        return;
      }

      container.innerHTML = doctors.map(doctorCard).join("");

      if (status) {
        status.textContent = doctors.length +
          (doctors.length === 1
            ? " verified doctor available."
            : " verified doctors available.");
      }

    } catch (error) {
      console.error("DRS doctor directory:", error);

      if (status) {
        status.textContent =
          "Doctor profiles could not be loaded. Please try again later.";
      }
    }
  }

  loadDoctors();
})();
