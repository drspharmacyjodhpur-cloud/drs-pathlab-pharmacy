
"use strict";

/* =========================================================
   DRS ONLINE - MEDICINE CATALOGUE
   File: public/pharmacy/medicines.js

   API: /api/public/medicines
   Uses existing medicines, addToCart() from index.html
========================================================= */

(function () {

  const DRS_MEDICINE_API = "/api/public/medicines";

  let catalogueMedicines = [];
  let catalogueReady = false;

  const SCHEDULES = [
    {
      key: "OTC",
      title: "OTC Medicines",
      subtitle: "Non-prescription products",
      description: "Products available without a prescription, subject to pharmacist guidance."
    },
    {
      key: "G",
      title: "Schedule G",
      subtitle: "Medical supervision",
      description: "Use under appropriate medical supervision."
    },
    {
      key: "H",
      title: "Schedule H",
      subtitle: "Prescription medicines",
      description: "Valid prescription and pharmacist verification required."
    },
    {
      key: "H1",
      title: "Schedule H1",
      subtitle: "Additional prescription controls",
      description: "Prescription verification and applicable statutory records required."
    },
    {
      key: "X",
      title: "Schedule X",
      subtitle: "Restricted medicines",
      description: "Not available for online cart ordering. Contact the pharmacist."
    },
    {
      key: "OTHER",
      title: "Schedule Not Recorded",
      subtitle: "Classification pending",
      description: "Schedule information must be verified by the pharmacist before ordering."
    }
  ];

  /* ---------------------------------------------------------
     SAFE TEXT
  --------------------------------------------------------- */

  function clean(value) {
    return String(value ?? "").trim();
  }

  /* ---------------------------------------------------------
     EXPIRY VALIDATION

     Supported formats:
     MM/YY
     MM/YYYY
     YYYY-MM-DD
     YYYY-MM
  --------------------------------------------------------- */

  function isMedicineNotExpired(expiry) {

    if (!expiry) return true;

    const value = clean(expiry);
    let expiryDate = null;

    const monthYear = value.match(/^(\d{1,2})\/(\d{2}|\d{4})$/);

    if (monthYear) {

      const month = Number(monthYear[1]);
      let year = Number(monthYear[2]);

      if (year < 100) year += 2000;

      if (month < 1 || month > 12) return false;

      expiryDate = new Date(year, month, 0, 23, 59, 59);
    }

    const yearMonth = value.match(/^(\d{4})-(\d{2})$/);

    if (yearMonth) {

      const year = Number(yearMonth[1]);
      const month = Number(yearMonth[2]);

      if (month < 1 || month > 12) return false;

      expiryDate = new Date(year, month, 0, 23, 59, 59);
    }

    const fullDate = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (fullDate) {

      const year = Number(fullDate[1]);
      const month = Number(fullDate[2]);
      const day = Number(fullDate[3]);

      expiryDate = new Date(year, month - 1, day, 23, 59, 59);

      if (
        expiryDate.getFullYear() !== year ||
        expiryDate.getMonth() !== month - 1 ||
        expiryDate.getDate() !== day
      ) {
        return false;
      }
    }

    // Unknown date format: do not automatically hide it.
    if (!expiryDate) return true;

    return expiryDate >= new Date();
  }

  /* ---------------------------------------------------------
     NORMALIZE SCHEDULE
  --------------------------------------------------------- */

  function getSchedule(medicine) {

    const raw = clean(
      medicine.drug_schedule ||
      medicine.schedule ||
      medicine.schedule_type
    ).toUpperCase().replace(/\s+/g, "");

    if (!raw) return "OTHER";

    if (
      raw === "OTC" ||
      raw === "NONPRESCRIPTION" ||
      raw === "NON-PRESCRIPTION"
    ) {
      return "OTC";
    }

    if (raw === "G" || raw === "SCHEDULEG") {
      return "G";
    }

    if (raw === "H" || raw === "SCHEDULEH") {
      return "H";
    }

    if (
      raw === "H1" ||
      raw === "SCHEDULEH1"
    ) {
      return "H1";
    }

    if (
      raw === "X" ||
      raw === "SCHEDULEX"
    ) {
      return "X";
    }

    return "OTHER";
  }

  /* ---------------------------------------------------------
     STOCK AND AVAILABILITY
  --------------------------------------------------------- */

  function isAvailable(medicine) {

    return (
      Number(medicine.quantity || 0) > 0 &&
      isMedicineNotExpired(medicine.expiry)
    );
  }

  /* ---------------------------------------------------------
     CREATE ELEMENT
  --------------------------------------------------------- */

  function makeElement(tag, className, text) {

    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== undefined) {
      element.textContent = text;
    }

    return element;
  }

  /* ---------------------------------------------------------
     ADD CATALOGUE STYLES
  --------------------------------------------------------- */

  function addCatalogueStyles() {

    if (document.getElementById("drsCatalogueStyles")) return;

    const style = document.createElement("style");

    style.id = "drsCatalogueStyles";

    style.textContent = `
      .drs-schedule-section {
        margin: 28px 0;
        width: 100%;
      }

      .drs-schedule-heading {
        margin-bottom: 15px;
        padding: 14px 16px;
        border-radius: 14px;
        background: #eef8f7;
        border-left: 4px solid #087f78;
      }

      .drs-schedule-heading h2 {
        margin: 0 0 5px;
        font-size: 19px;
        color: #123b45;
      }

      .drs-schedule-heading p {
        margin: 3px 0;
        color: #526b70;
        font-size: 13px;
      }

      .drs-schedule-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
        gap: 14px;
      }

      .drs-medicine-warning {
        margin: 8px 0;
        padding: 8px 10px;
        border-radius: 8px;
        background: #fff5df;
        color: #795000;
        font-size: 12px;
        line-height: 1.5;
      }

      .drs-medicine-schedule {
        display: inline-block;
        margin: 7px 0;
        padding: 5px 9px;
        border-radius: 20px;
        background: #e8f4f3;
        color: #087f78;
        font-size: 11px;
        font-weight: 700;
      }

      .drs-no-medicines {
        padding: 18px;
        text-align: center;
        color: #71838a;
        background: #f7fafb;
        border-radius: 12px;
        grid-column: 1 / -1;
      }

      .drs-pharmacist-btn {
        display: block;
        width: 100%;
        padding: 11px;
        border: 0;
        border-radius: 9px;
        background: #526b70;
        color: white;
        font-weight: 700;
        cursor: pointer;
      }

      .drs-expired-label {
        color: #b42318;
        font-size: 12px;
        font-weight: 700;
      }
    `;

    document.head.appendChild(style);
  }

  /* ---------------------------------------------------------
     WHATSAPP PHARMACIST CONTACT
  --------------------------------------------------------- */

  function contactPharmacist(medicine) {

    const phone = "919660073709";

    const message =
      "Hello DRS Pharmacy, I need information about " +
      clean(medicine.name) +
      ". Please guide me.";

    const url =
      "https://wa.me/" +
      phone +
      "?text=" +
      encodeURIComponent(message);

    window.open(url, "_blank", "noopener");
  }

  /* ---------------------------------------------------------
     MEDICINE CARD
  --------------------------------------------------------- */

  function createMedicineCard(medicine) {

    const available = isAvailable(medicine);
    const schedule = getSchedule(medicine);

    const card = makeElement("article", "product");

    const art = makeElement("div", "product-art");

    const icon = makeElement("span", "", "💊");

    const tag = makeElement(
      "span",
      "product-tag",
      available ? "DRS AVAILABLE" : "NOT AVAILABLE"
    );

    art.append(icon, tag);

    const name = makeElement(
      "h3",
      "",
      clean(medicine.name) || "Medicine"
    );

    const generic = makeElement(
      "p",
      "generic",
      clean(medicine.generic_name) ||
      clean(medicine.manufacturer) ||
      "DRS Pharmacy"
    );

    const scheduleLabel = makeElement(
      "span",
      "drs-medicine-schedule",
      schedule === "OTHER"
        ? "SCHEDULE NOT RECORDED"
        : "SCHEDULE " + schedule
    );

    const price = makeElement(
      "p",
      "product-price",
      "₹" + Number(medicine.selling_price || 0).toFixed(2)
    );

    const stock = makeElement("p", "stock-label");

    stock.textContent = Number(medicine.quantity || 0) > 0
      ? "● " + Number(medicine.quantity) + " in stock"
      : "● Out of stock";

    card.append(
      art,
      name,
      generic,
      scheduleLabel,
      price,
      stock
    );

    /* Schedule-specific warnings */

    if (schedule === "G") {

      card.appendChild(
        makeElement(
          "p",
          "drs-medicine-warning",
          "Medical supervision recommended."
        )
      );
    }

    if (schedule === "H" || schedule === "H1") {

      card.appendChild(
        makeElement(
          "p",
          "drs-medicine-warning",
          "Prescription verification required before supply."
        )
      );
    }

    if (schedule === "X") {

      card.appendChild(
        makeElement(
          "p",
          "drs-medicine-warning",
          "Restricted medicine. Online cart ordering is disabled."
        )
      );
    }

    if (schedule === "OTHER") {

      card.appendChild(
        makeElement(
          "p",
          "drs-medicine-warning",
          "Pharmacist must verify the medicine schedule before ordering."
        )
      );
    }

    const button = makeElement("button", "add-btn");

    button.type = "button";

    if (!available) {

      button.textContent = "NOT AVAILABLE";
      button.disabled = true;

    } else if (schedule === "X") {

      button.textContent = "CONTACT PHARMACIST";

      button.addEventListener("click", function () {
        contactPharmacist(medicine);
      });

    } else if (schedule === "OTHER") {

      button.textContent = "CLASSIFICATION PENDING";
      button.disabled = true;

    } else {

      button.textContent = "ADD TO BAG +";

      button.addEventListener("click", function () {

        if (typeof addToCart !== "function") {
          alert("Cart connection unavailable. Please refresh.");
          return;
        }

        addToCart(medicine.id);

      });
    }

    card.appendChild(button);

    return card;
  }

  /* ---------------------------------------------------------
     SEARCH FILTER
  --------------------------------------------------------- */

  function getFilteredMedicines() {

    const searchInput = document.getElementById("search");

    const search = clean(searchInput?.value).toLowerCase();

    return catalogueMedicines.filter(function (medicine) {

      const searchableText = [
        medicine.name,
        medicine.generic_name,
        medicine.manufacturer,
        medicine.batch_no,
        medicine.barcode,
        medicine.drug_schedule,
        medicine.schedule,
        medicine.schedule_type
      ].map(clean).join(" ").toLowerCase();

      return !search || searchableText.includes(search);
    });
  }

  /* ---------------------------------------------------------
     RENDER SCHEDULE-WISE MEDICINES
  --------------------------------------------------------- */

  function renderMedicines() {

    const grid = document.getElementById("medicineGrid");
    const notice = document.getElementById("catalogueNotice");

    if (!grid) {
      console.error("DRS: medicineGrid element not found.");
      return;
    }

    addCatalogueStyles();

    const filtered = getFilteredMedicines();

    grid.replaceChildren();

    let totalVisible = 0;

    SCHEDULES.forEach(function (scheduleInfo) {

      const groupMedicines = filtered.filter(function (medicine) {
        return getSchedule(medicine) === scheduleInfo.key;
      });

      if (!groupMedicines.length) return;

      totalVisible += groupMedicines.length;

      const section = makeElement(
        "section",
        "drs-schedule-section"
      );

      section.id = "drsSchedule" + scheduleInfo.key;

      const heading = makeElement(
        "div",
        "drs-schedule-heading"
      );

      heading.appendChild(
        makeElement("h2", "", scheduleInfo.title)
      );

      heading.appendChild(
        makeElement("p", "", scheduleInfo.subtitle)
      );

      heading.appendChild(
        makeElement("p", "", scheduleInfo.description)
      );

      const medicineGrid = makeElement(
        "div",
        "drs-schedule-grid"
      );

      groupMedicines.forEach(function (medicine) {
        medicineGrid.appendChild(
          createMedicineCard(medicine)
        );
      });

      section.append(heading, medicineGrid);

      grid.appendChild(section);
    });

    if (!totalVisible) {

      grid.appendChild(
        makeElement(
          "div",
          "drs-no-medicines",
          "No matching medicines found."
        )
      );
    }

    if (notice) {

      notice.textContent =
        totalVisible +
        " medicines found in DRS database.";
    }
  }

  /* ---------------------------------------------------------
     LOAD MEDICINES FROM D1 DATABASE API
  --------------------------------------------------------- */

  async function loadMedicines() {

    const notice = document.getElementById("catalogueNotice");
    const grid = document.getElementById("medicineGrid");

    if (notice) {
      notice.textContent = "Loading DRS medicines...";
    }

    if (grid) {
      grid.replaceChildren(
        makeElement(
          "div",
          "drs-no-medicines",
          "Loading medicines..."
        )
      );
    }

    try {

      const response = await fetch(DRS_MEDICINE_API, {
        method: "GET",
        cache: "no-store",
        headers: {
          "Accept": "application/json"
        }
      });

      if (!response.ok) {
        throw new Error("API error: " + response.status);
      }

      const data = await response.json();

      let list = [];

      if (Array.isArray(data)) {
        list = data;
      } else if (Array.isArray(data.medicines)) {
        list = data.medicines;
      } else if (Array.isArray(data.items)) {
        list = data.items;
      } else if (Array.isArray(data.data)) {
        list = data.data;
      }

      catalogueMedicines = list.filter(function (medicine) {
        return medicine && medicine.id;
      });

      // Keep compatibility with index.html global medicines variable.
      if (typeof medicines !== "undefined") {
        medicines = catalogueMedicines;
      } else {
        window.medicines = catalogueMedicines;
      }

      catalogueReady = true;

      renderMedicines();

    } catch (error) {

      console.error("DRS Catalogue Error:", error);

      if (notice) {
        notice.textContent = "Unable to load medicines.";
      }

      if (grid) {

        grid.replaceChildren(
          makeElement(
            "div",
            "drs-no-medicines",
            "Medicine database connection failed. Please try again."
          )
        );
      }
    }
  }

  /* ---------------------------------------------------------
     CONNECT SEARCH AND PAGE
  --------------------------------------------------------- */

  function initializeCatalogue() {

    const searchInput = document.getElementById("search");

    if (searchInput && !searchInput.dataset.drsSearchConnected) {

      searchInput.dataset.drsSearchConnected = "true";

      searchInput.addEventListener("input", function () {

        if (catalogueReady) {
          renderMedicines();
        }

      });
    }

    loadMedicines();
  }

  // Expose functions for compatibility with index.html.
  window.loadMedicines = loadMedicines;
  window.renderMedicines = renderMedicines;
  window.isMedicineNotExpired = isMedicineNotExpired;

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      initializeCatalogue,
      { once: true }
    );

  } else {

    initializeCatalogue();
  }

})();
