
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

  if (Number(doctor.chat_enabled)) modes.push("Chat");
  if (Number(doctor.video_enabled)) modes.push("Video");

  const photo = /^https:\/\//i.test(
    String(doctor.profile_image_url || "")
  )
    ? escapeHTML(doctor.profile_image_url)
    : "";

  const avatar = photo
    ? `<img class="doctor-profile-photo"
         src="${photo}"
         alt="${escapeHTML(doctor.full_name)}"
         loading="lazy">`
    : `<div class="doctor-profile-placeholder">🩺</div>`;

  return `
    <article class="feature doctor-card">

      <div class="doctor-profile-top">

        ${avatar}

        <div class="doctor-profile-info">
          <span class="doctor-verified">
            ✓ DRS VERIFIED
          </span>

          <h3>${escapeHTML(doctor.full_name)}</h3>

          <p class="doctor-qualification">
            ${escapeHTML(doctor.qualification)}
          </p>
        </div>

      </div>

      <div class="doctor-specialty">
        ${escapeHTML(doctor.specialty)}
      </div>

      <div class="doctor-experience">
        <span>PROFESSIONAL EXPERIENCE</span>
        <strong>
          ${Number(doctor.experience_years || 0)} Years
        </strong>
      </div>

      ${doctor.bio ? `
        <p class="doctor-bio">
          ${escapeHTML(doctor.bio)}
        </p>
      ` : ""}

      <div class="doctor-fees">

        ${Number(doctor.chat_enabled) ? `
          <div>
            <span>💬 Chat Consultation</span>
            <strong>${fee(doctor.chat_fee)}</strong>
          </div>
        ` : ""}

        ${Number(doctor.video_enabled) ? `
          <div>
            <span>📹 Video Consultation</span>
            <strong>${fee(doctor.video_fee)}</strong>
          </div>
        ` : ""}

      </div>

      <div class="doctor-availability">
        <span>AVAILABLE CONSULTATION</span>
        <strong>${escapeHTML(modes.join(" / ") || "Not available")}</strong>
      </div>

      <button
        type="button"
        class="btn btn-white book-doctor-btn"
        data-doctor-id="${escapeHTML(doctor.id)}"
        data-doctor-name="${escapeHTML(doctor.full_name)}"
        data-chat="${Number(doctor.chat_enabled) ? "1" : "0"}"
        data-video="${Number(doctor.video_enabled) ? "1" : "0"}"
        data-chat-fee="${Number(doctor.chat_fee || 0)}"
        data-video-fee="${Number(doctor.video_fee || 0)}">

        BOOK CONSULTATION →

      </button>

    </article>
  `;
}



function openDoctorBooking(button) {

  const doctorId = button.dataset.doctorId;
  const doctorName = button.dataset.doctorName;

  const modes = [];

  if (button.dataset.chat === "1") {
    modes.push({
      value: "chat",
      label: "Chat Consultation",
      fee: button.dataset.chatFee
    });
  }

  if (button.dataset.video === "1") {
    modes.push({
      value: "video",
      label: "Video Consultation",
      fee: button.dataset.videoFee
    });
  }

  const modal = document.createElement("div");

  modal.id = "drsBookingModal";

  modal.style.cssText = `
    position:fixed;
    inset:0;
    background:rgba(0,0,0,.65);
    z-index:99999;
    display:grid;
    place-items:center;
    padding:18px;
  `;

  modal.innerHTML = `
    <div style="
      background:white;
      width:100%;
      max-width:430px;
      padding:25px;
      border-radius:18px;
      color:#173b49;
    ">

      <h2>Book Your Doctor</h2>

      <p style="margin:12px 0;color:#82949a">
        ${escapeHTML(doctorName)}
      </p>

      <form id="drsBookingForm">

        <label>Consultation Mode</label>

        <select id="drsBookingMode" required
          style="width:100%;padding:12px;margin:8px 0 16px">

          ${modes.map(m => `
            <option value="${m.value}">
              ${m.label} - ${fee(m.fee)}
            </option>
          `).join("")}

        </select>

        <label>Appointment Date & Time</label>

        <input
          id="drsBookingDate"
          type="datetime-local"
          required
          style="width:100%;padding:12px;margin:8px 0 16px"
        >

        <div id="drsBookingMessage"
          style="font-size:13px;margin-bottom:12px"></div>

        <button type="submit"
          class="btn btn-white"
          style="width:100%">
          CONFIRM BOOKING REQUEST
        </button>

        <button type="button"
          id="drsBookingClose"
          style="width:100%;padding:12px;margin-top:8px">
          CANCEL
        </button>

      </form>

      <p style="font-size:11px;color:#82949a;margin-top:12px">
        Booking remains pending until payment and confirmation.
      </p>

    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector("#drsBookingClose")
    .addEventListener("click", () => modal.remove());

  modal.addEventListener("click", event => {
    if (event.target === modal) modal.remove();
  });

  const dateInput = modal.querySelector("#drsBookingDate");

  const minDate = new Date(Date.now() + 60000);
  minDate.setMinutes(minDate.getMinutes() - minDate.getTimezoneOffset());

  dateInput.min = minDate.toISOString().slice(0,16);

  modal.querySelector("#drsBookingForm")
    .addEventListener("submit", async event => {

      event.preventDefault();

      const message = modal.querySelector("#drsBookingMessage");
      const submit = modal.querySelector('button[type="submit"]');

      submit.disabled = true;
      message.textContent = "Submitting booking request...";

      try {

        const response = await fetch(
          "/api/customer/consultation-bookings",
          {
            method:"POST",
            credentials:"same-origin",
            headers:{
              "Content-Type":"application/json",
              "Accept":"application/json"
            },
            body:JSON.stringify({
              doctor_id:doctorId,
              consultation_mode:
                modal.querySelector("#drsBookingMode").value,
              appointment_at:
                dateInput.value
            })
          }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Booking failed");
        }

        message.textContent =
          "Booking request submitted successfully. Payment is pending.";

        message.style.color = "#078c68";

        submit.textContent = "REQUEST SUBMITTED";

        submit.disabled = true;

      } catch(error) {

        message.textContent = error.message;
        message.style.color = "#c0392b";

        submit.disabled = false;

      }

    });

}

container.addEventListener("click", event => {

  const button = event.target.closest(".book-doctor-btn");

  if (!button) return;

  openDoctorBooking(button);

});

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
    status.textContent = "DRS VERIFIED DOCTOR NETWORK";
  }

  container.innerHTML = `
    <div class="doctor-empty-card">

      <div class="doctor-empty-icon">🩺</div>

      <span class="doctor-empty-badge">
        DRS CONSULT NETWORK
      </span>

      <h3>Your Healthcare Connection Starts Here</h3>

      <p>
        DRS is onboarding registered medical professionals.
        Doctor profiles will appear here after verification
        and approval by our team.
      </p>

      <div class="doctor-empty-features">

        <div>
          <span>✓</span>
          Verified Doctor Profiles
        </div>

        <div>
          <span>✓</span>
          Transparent Consultation Fees
        </div>

        <div>
          <span>✓</span>
          Patient Booking History
        </div>

      </div>

      <a href="#doctor-register"
         class="btn btn-white doctor-register-cta"
         onclick="document.getElementById('doctor-register').style.display='block';">
        JOIN DRS DOCTOR NETWORK →
      </a>

      <small>
        Doctor registration is subject to professional
        credential verification and approval.
      </small>

    </div>
  `;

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

  // ==========================================
  // DRS DYNAMIC MEDICAL QUALIFICATION SYSTEM
  // ==========================================

  const qualificationSelect =
    document.getElementById("doctorQualification");

  const dynamicFields =
    document.getElementById("doctorDynamicFields");

  const specialtySelect =
    document.getElementById("doctorSpecialty");

  const specialtyOptions = {
    modern: [
      "General Physician",
      "General Medicine",
      "General Surgery",
      "Paediatrics",
      "Gynaecology",
      "Orthopaedics",
      "Dermatology",
      "Cardiology",
      "ENT",
      "Ophthalmology",
      "Psychiatry",
      "Anaesthesiology",
      "Radiology",
      "Pathology",
      "Other"
    ],
    ayurveda: [
      "Ayurveda General Practice",
      "Kayachikitsa",
      "Panchakarma",
      "Shalya Tantra",
      "Shalakya Tantra",
      "Prasuti Tantra & Stri Roga",
      "Kaumarbhritya",
      "Dravyaguna",
      "Swasthavritta",
      "Other"
    ],
    homoeopathy: [
      "Homoeopathic General Practice",
      "Materia Medica",
      "Organon of Medicine",
      "Homoeopathic Repertory",
      "Practice of Medicine",
      "Paediatrics",
      "Other"
    ],
    unani: [
      "Unani General Practice",
      "Moalajat",
      "Ilmul Advia",
      "Tahaffuzi wa Samaji Tib",
      "Ilmul Qabalat wa Amraz Niswan",
      "Ilmul Atfal",
      "Other"
    ],
    siddha: [
      "Siddha General Practice",
      "Gunapadam",
      "Noi Nadal",
      "Siddha Maruthuvam",
      "Other"
    ],
    naturopathy: [
      "Naturopathy",
      "Yoga Therapy",
      "Nutrition & Dietetics",
      "Lifestyle Medicine",
      "Other"
    ],
    other: ["Other"]
  };

  const councilOptions = {
    modern: [
      "Andhra Pradesh Medical Council",
      "Arunachal Pradesh Medical Council",
      "Assam Medical Council",
      "Bihar Council of Medical Registration",
      "Chhattisgarh Medical Council",
      "Delhi Medical Council",
      "Goa Medical Council",
      "Gujarat Medical Council",
      "Haryana Medical Council",
      "Himachal Pradesh Medical Council",
      "Jammu and Kashmir Medical Council",
      "Jharkhand Medical Council",
      "Karnataka Medical Council",
      "Kerala State Medical Councils",
      "Madhya Pradesh Medical Council",
      "Maharashtra Medical Council",
      "Manipur Medical Council",
      "Meghalaya Medical Council",
      "Mizoram Medical Council",
      "Nagaland Medical Council",
      "Odisha Council of Medical Registration",
      "Punjab Medical Council",
      "Rajasthan Medical Council",
      "Sikkim Medical Council",
      "Tamil Nadu Medical Council",
      "Telangana State Medical Council",
      "Tripura State Medical Council",
      "Uttar Pradesh Medical Council",
      "Uttarakhand Medical Council",
      "West Bengal Medical Council",
      "National Medical Register / NMC",
      "Other"
    ],
    ayurveda: [
      "Rajasthan Board of Indian Medicine",
      "Delhi Bharatiya Chikitsa Parishad",
      "Maharashtra Council of Indian Medicine",
      "Uttar Pradesh Board of Ayurvedic and Unani Tibbi Systems",
      "Madhya Pradesh Ayurvedic and Unani Chikitsa Paddhati Board",
      "Gujarat Board of Ayurvedic and Unani Systems of Medicine",
      "Karnataka Ayurvedic and Unani Practitioners Board",
      "Kerala State Medical Council - ISM",
      "Tamil Nadu Board of Indian Medicine",
      "Other State Ayurveda Council / Board"
    ],
    homoeopathy: [
      "Rajasthan Board of Homoeopathic Medicine",
      "Delhi Board of Homoeopathic System of Medicine",
      "Maharashtra Council of Homoeopathy",
      "Uttar Pradesh Homoeopathic Medicine Board",
      "Madhya Pradesh State Council of Homoeopathy",
      "Gujarat Homoeopathic Council",
      "Karnataka Board of Homoeopathic System of Medicine",
      "Kerala State Homoeopathic Council",
      "Tamil Nadu Homoeopathy Medical Council",
      "Other State Homoeopathy Council / Board"
    ],
    unani: [
      "Rajasthan Board of Indian Medicine",
      "Delhi Bharatiya Chikitsa Parishad",
      "Uttar Pradesh Board of Ayurvedic and Unani Tibbi Systems",
      "Madhya Pradesh Ayurvedic and Unani Chikitsa Paddhati Board",
      "Other State Unani Council / Board"
    ],
    siddha: [
      "Tamil Nadu Board of Indian Medicine",
      "Tamil Nadu Siddha Medical Council",
      "Other State Siddha Council / Board"
    ],
    naturopathy: [
      "Relevant State Naturopathy Registration Authority",
      "Recognised University / Statutory Registration Authority",
      "Other"
    ],
    other: [
      "Select relevant recognised registration authority",
      "Other"
    ]
  };

  const systemMap = {
    MBBS: "modern",
    MD: "modern",
    MS: "modern",
    DNB: "modern",
    BAMS: "ayurveda",
    "MD Ayurveda": "ayurveda",
    BHMS: "homoeopathy",
    "MD Homoeopathy": "homoeopathy",
    BUMS: "unani",
    BSMS: "siddha",
    BNYS: "naturopathy",
    Other: "other"
  };

 
  function updateDoctorFields() {
    if (!qualificationSelect || !dynamicFields) return;

    const qualification = qualificationSelect.value;
    const system = systemMap[qualification];

    if (!system) {
      dynamicFields.innerHTML = "";
      if (specialtySelect) {
        specialtySelect.innerHTML =
          '<option value="">Select Specialty</option>';
      }
      return;
    }

    const councils = councilOptions[system] || councilOptions.other;
    const specialties = specialtyOptions[system] || specialtyOptions.other;

    // Update specialty options according to qualification
    if (specialtySelect) {
      specialtySelect.innerHTML =
        '<option value="">Select Specialty</option>' +
        specialties.map(item =>
          `<option value="${escapeHTML(item)}">${escapeHTML(item)}</option>`
        ).join("");
    }

    // Show registration fields
    dynamicFields.innerHTML = `
      <div class="subpanel">
        <h3>Professional Registration Details</h3>

        <p class="note">
          Registration details for ${escapeHTML(qualification)}
        </p>

        <label>Medical System</label>
        <input
          value="${escapeHTML(system.toUpperCase())}"
          readonly
        >

        <label>State / Registration Council *</label>
        <select name="registration_council" required>
          <option value="">Select your council</option>
          ${councils.map(council => `
            <option value="${escapeHTML(council)}">
              ${escapeHTML(council)}
            </option>
          `).join("")}
        </select>

        <label>Medical Registration Number *</label>
        <input
          name="registration_number"
          required
          placeholder="Enter registration number"
          autocomplete="off"
        >

        <label>Registration State *</label>
        <select name="registration_state" required>
          <option value="">Select state / UT</option>
          ${[
            "Andhra Pradesh",
            "Arunachal Pradesh",
            "Assam",
            "Bihar",
            "Chhattisgarh",
            "Goa",
            "Gujarat",
            "Haryana",
            "Himachal Pradesh",
            "Jharkhand",
            "Karnataka",
            "Kerala",
            "Madhya Pradesh",
            "Maharashtra",
            "Manipur",
            "Meghalaya",
            "Mizoram",
            "Nagaland",
            "Odisha",
            "Punjab",
            "Rajasthan",
            "Sikkim",
            "Tamil Nadu",
            "Telangana",
            "Tripura",
            "Uttar Pradesh",
            "Uttarakhand",
            "West Bengal",
            "Andaman and Nicobar Islands",
            "Chandigarh",
            "Dadra and Nagar Haveli and Daman and Diu",
            "Delhi",
            "Jammu and Kashmir",
            "Ladakh",
            "Lakshadweep",
            "Puducherry"
          ].map(state => `
            <option value="${escapeHTML(state)}">
              ${escapeHTML(state)}
            </option>
          `).join("")}
        </select>
      </div>
    `;
  }


  if (qualificationSelect) {
    qualificationSelect.addEventListener(
      "change",
      updateDoctorFields
    );
  }

  updateDoctorFields();

  // END DYNAMIC QUALIFICATION SYSTEM

  loadDoctors();
})();
