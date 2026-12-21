
"use strict";

/* =========================================================
   DRS ONLINE - MEDICINES + BABY CARE
   File: public/pharmacy/medicines.js

   API: /api/public/medicines
   Uses addToCart() from index.html
========================================================= */

(function () {

  const DRS_MEDICINE_API = "/api/public/medicines";
  const WHATSAPP_NUMBER = "919660073709";

  let catalogueMedicines = [];
  let catalogueReady = false;
  let babyCareOpen = false;
  let selectedBabyCategory = "ALL";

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
      description: "Prescription verification required before supply."
    },
    {
      key: "H1",
      title: "Schedule H1",
      subtitle: "Additional prescription controls",
      description: "Additional prescription and statutory controls apply."
    },
    {
      key: "X",
      title: "Schedule X",
      subtitle: "Restricted medicines",
      description: "Online cart ordering is disabled. Contact the pharmacist."
    },
    {
      key: "OTHER",
      title: "Schedule Not Recorded",
      subtitle: "Classification pending",
      description: "Pharmacist verification required."
    }
  ];

  const BABY_CATEGORIES = [
    { key: "ALL", title: "All Baby Care", icon: "🍼" },
    { key: "DIAPER", title: "Baby Diapers", icon: "👶" },
    { key: "POWDER", title: "Baby Powder", icon: "🧴" },
    { key: "CREAM", title: "Baby Cream", icon: "🧴" },
    { key: "LOTION", title: "Baby Lotion", icon: "🧴" },
    { key: "OIL", title: "Baby Oil", icon: "🫒" }
  ];

  /* ---------------------------------------------------------
     BASIC HELPERS
  --------------------------------------------------------- */

  function clean(value) {
    return String(value ?? "").trim();
  }

  function makeElement(tag, className, text) {

    const element = document.createElement(tag);

    if (className) element.className = className;

    if (text !== undefined) element.textContent = text;

    return element;
  }

  /* ---------------------------------------------------------
     EXPIRY VALIDATION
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

    if (!expiryDate) return true;

    return expiryDate >= new Date();
  }

  /* ---------------------------------------------------------
     MEDICINE SCHEDULE
  --------------------------------------------------------- */

  function getSchedule(medicine) {

    const raw = clean(
      medicine.drug_schedule ||
      medicine.schedule ||
      medicine.schedule_type
    ).toUpperCase().replace(/\s+/g, "");

    if (!raw) return "OTHER";

    if (["OTC", "NONPRESCRIPTION", "NON-PRESCRIPTION"].includes(raw)) {
      return "OTC";
    }

    if (raw === "G" || raw === "SCHEDULEG") return "G";
    if (raw === "H" || raw === "SCHEDULEH") return "H";
    if (raw === "H1" || raw === "SCHEDULEH1") return "H1";
    if (raw === "X" || raw === "SCHEDULEX") return "X";

    return "OTHER";
  }

  function isAvailable(product) {

    return (
      Number(product.quantity || 0) > 0 &&
      isMedicineNotExpired(product.expiry)
    );
  }

  /* ---------------------------------------------------------
     PRODUCT TYPE
  --------------------------------------------------------- */

  function isBabyCare(product) {

    const category = clean(product.category).toUpperCase();

    return (
      category === "BABY_CARE" ||
      category === "BABY CARE" ||
      category.startsWith("BABY_") ||
      category.startsWith("BABY ")
    );
  }

  function getBabyCategory(product) {

    const value = clean(
      product.subcategory ||
      product.baby_category ||
      product.category
    ).toUpperCase().replace(/[\s-]+/g, "_");

    if (value.includes("DIAPER")) return "DIAPER";
    if (value.includes("POWDER")) return "POWDER";
    if (value.includes("CREAM")) return "CREAM";
    if (value.includes("LOTION")) return "LOTION";
    if (value.includes("OIL")) return "OIL";

    return "OTHER";
  }

  /* ---------------------------------------------------------
     STYLES
  --------------------------------------------------------- */

  function addCatalogueStyles() {

    if (document.getElementById("drsCatalogueStyles")) return;

    const style = document.createElement("style");

    style.id = "drsCatalogueStyles";

    style.textContent = `

      .drs-schedule-section {
        margin: 25px 0;
        width: 100%;
      }

      .drs-schedule-heading {
        margin-bottom: 14px;
        padding: 14px;
        border-radius: 13px;
        background: #eef8f7;
        border-left: 4px solid #087f78;
      }

      .drs-schedule-heading h2 {
        margin: 0 0 5px;
        color: #123b45;
        font-size: 19px;
      }

      .drs-schedule-heading p {
        margin: 3px 0;
        color: #526b70;
        font-size: 13px;
      }

      .drs-schedule-grid,
      .drs-baby-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
        gap: 14px;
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

      .drs-medicine-warning {
        margin: 8px 0;
        padding: 8px;
        border-radius: 8px;
        background: #fff5df;
        color: #795000;
        font-size: 12px;
        line-height: 1.5;
      }

      .drs-no-medicines {
        padding: 18px;
        text-align: center;
        color: #71838a;
        background: #f7fafb;
        border-radius: 12px;
        grid-column: 1 / -1;
      }

      .drs-baby-section {
        margin: 30px 0;
        border: 1px solid #dce9e8;
        border-radius: 17px;
        overflow: hidden;
        background: #ffffff;
      }

      .drs-baby-toggle {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        padding: 19px 16px;
        border: 0;
        background: linear-gradient(110deg, #edf8f6, #f5f9ff);
        cursor: pointer;
        text-align: left;
        color: #123b45;
      }

      .drs-baby-toggle-title {
        font-size: 19px;
        font-weight: 800;
      }

      .drs-baby-toggle-subtitle {
        display: block;
        margin-top: 5px;
        font-size: 12px;
        color: #60767a;
      }

      .drs-baby-arrow {
        font-size: 23px;
        font-weight: 700;
      }

      .drs-baby-content {
        padding: 15px;
      }

      .drs-baby-categories {
        display: flex;
        gap: 9px;
        overflow-x: auto;
        padding: 5px 0 15px;
      }

      .drs-baby-category-btn {
        flex: 0 0 auto;
        padding: 10px 13px;
        border: 1px solid #d6e5e3;
        border-radius: 30px;
        background: #ffffff;
        color: #31545a;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }

      .drs-baby-category-btn.active {
        background: #087f78;
        color: #ffffff;
        border-color: #087f78;
      }

      .drs-baby-card {
        border: 1px solid #e1e9e8;
        border-radius: 12px;
        padding: 13px;
        background: white;
      }

      .drs-baby-icon {
        font-size: 30px;
        margin-bottom: 8px;
      }

      .drs-baby-card h3 {
        margin: 5px 0;
        font-size: 15px;
        color: #173d46;
      }

      .drs-baby-card p {
        font-size: 12px;
        color: #64777b;
      }

      .drs-baby-price {
        font-size: 17px !important;
        font-weight: 800;
        color: #087f78 !important;
      }

      .drs-baby-add {
        width: 100%;
        padding: 10px;
        border: 0;
        border-radius: 8px;
        background: #087f78;
        color: white;
        font-weight: 700;
        cursor: pointer;
      }

      .drs-baby-add:disabled {
        background: #aebcbe;
        cursor: not-allowed;
      }

      .drs-baby-empty {
        padding: 22px 12px;
        text-align: center;
        color: #71838a;
        background: #f7fafb;
        border-radius: 12px;
      }

      @media(max-width:480px) {
        .drs-schedule-grid,
        .drs-baby-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }

        .drs-baby-content {
          padding: 10px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* ---------------------------------------------------------
     WHATSAPP CONTACT
  --------------------------------------------------------- */

  function contactPharmacist(product) {

    const message =
      "Hello DRS Pharmacy, I need information about " +
      clean(product.name) +
      ". Please guide me.";

    window.open(
      "https://wa.me/" + WHATSAPP_NUMBER +
      "?text=" + encodeURIComponent(message),
      "_blank",
      "noopener"
    );
  }

  /* ---------------------------------------------------------
     MEDICINE CARD
  --------------------------------------------------------- */

  function createMedicineCard(medicine) {

    const available = isAvailable(medicine);
    const schedule = getSchedule(medicine);

    const card = makeElement("article", "product");

    const art = makeElement("div", "product-art");
    art.append(
      makeElement("span", "", "💊"),
      makeElement(
        "span",
        "product-tag",
        available ? "DRS AVAILABLE" : "NOT AVAILABLE"
      )
    );

    card.append(
      art,
      makeElement("h3", "", clean(medicine.name) || "Medicine"),
      makeElement(
        "p",
        "generic",
        clean(medicine.generic_name) ||
        clean(medicine.manufacturer) ||
        "DRS Pharmacy"
      ),
      makeElement(
        "span",
        "drs-medicine-schedule",
        schedule === "OTHER"
          ? "SCHEDULE NOT RECORDED"
          : "SCHEDULE " + schedule
      ),
      makeElement(
        "p",
        "product-price",
        "₹" + Number(medicine.selling_price || 0).toFixed(2)
      ),
      makeElement(
        "p",
        "stock-label",
        Number(medicine.quantity || 0) > 0
          ? "● " + Number(medicine.quantity) + " in stock"
          : "● Out of stock"
      )
    );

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
          "Restricted medicine. Online cart ordering disabled."
        )
      );
    }

    if (schedule === "OTHER") {
      card.appendChild(
        makeElement(
          "p",
          "drs-medicine-warning",
          "Pharmacist verification required."
        )
      );
    }

    const button = makeElement("button", "add-btn");
    button.type = "button";

    if (!available || schedule === "OTHER") {

      button.textContent = !available
        ? "NOT AVAILABLE"
        : "CLASSIFICATION PENDING";

      button.disabled = true;

    } else if (schedule === "X") {

      button.textContent = "CONTACT PHARMACIST";

      button.addEventListener("click", function () {
        contactPharmacist(medicine);
      });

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
     BABY CARE CARD
  --------------------------------------------------------- */

  function createBabyCard(product) {

    const available = isAvailable(product);

    const card = makeElement("article", "drs-baby-card");

    const category = getBabyCategory(product);

    const icons = {
      DIAPER: "👶",
      POWDER: "🧴",
      CREAM: "🧴",
      LOTION: "🧴",
      OIL: "🫒",
      OTHER: "🍼"
    };

    card.append(
      makeElement(
        "div",
        "drs-baby-icon",
        icons[category] || "🍼"
      ),
      makeElement(
        "h3",
        "",
        clean(product.name) || "Baby Care Product"
      ),
      makeElement(
        "p",
        "",
        clean(product.manufacturer) || "DRS Baby Care"
      ),
      makeElement(
        "p",
        "drs-baby-price",
        "₹" + Number(product.selling_price || 0).toFixed(2)
      ),
      makeElement(
        "p",
        "",
        available
          ? Number(product.quantity) + " in stock"
          : "Out of stock"
      )
    );

    const button = makeElement(
      "button",
      "drs-baby-add",
      available ? "ADD TO BAG +" : "NOT AVAILABLE"
    );

    button.type = "button";
    button.disabled = !available;

    if (available) {

      button.addEventListener("click", function () {

        if (typeof addToCart !== "function") {
          alert("Cart connection unavailable. Please refresh.");
          return;
        }

        addToCart(product.id);
      });
    }

    card.appendChild(button);

    return card;
  }

  /* ---------------------------------------------------------
     RENDER BABY CARE SECTION
  --------------------------------------------------------- */

  function renderBabyCare() {

    const oldSection = document.getElementById("drsBabyCareSection");

    if (oldSection) oldSection.remove();

    const grid = document.getElementById("medicineGrid");

    if (!grid) return;

    const section = makeElement(
      "section",
      "drs-baby-section"
    );

    section.id = "drsBabyCareSection";

    const toggle = makeElement(
      "button",
      "drs-baby-toggle"
    );

    toggle.type = "button";
    toggle.setAttribute("aria-expanded", String(babyCareOpen));

    const titleArea = makeElement("div");

    titleArea.append(
      makeElement(
        "span",
        "drs-baby-toggle-title",
        "🍼 BABY CARE"
      ),
      makeElement(
        "span",
        "drs-baby-toggle-subtitle",
        "Diapers · Powder · Cream · Lotion · Oil"
      )
    );

    const arrow = makeElement(
      "span",
      "drs-baby-arrow",
      babyCareOpen ? "−" : "+"
    );

    toggle.append(titleArea, arrow);

    toggle.addEventListener("click", function () {

      babyCareOpen = !babyCareOpen;

      renderBabyCare();
    });

    section.appendChild(toggle);

    if (babyCareOpen) {

      const content = makeElement(
        "div",
        "drs-baby-content"
      );

      const categoryBar = makeElement(
        "div",
        "drs-baby-categories"
      );

      BABY_CATEGORIES.forEach(function (category) {

        const button = makeElement(
          "button",
          "drs-baby-category-btn" +
          (selectedBabyCategory === category.key ? " active" : ""),
          category.icon + " " + category.title
        );

        button.type = "button";

        button.addEventListener("click", function () {

          selectedBabyCategory = category.key;

          renderBabyCare();
        });

        categoryBar.appendChild(button);
      });

      const babyProducts = catalogueMedicines.filter(function (product) {
        return isBabyCare(product);
      });

      const filteredProducts = babyProducts.filter(function (product) {

        if (selectedBabyCategory === "ALL") return true;

        return getBabyCategory(product) === selectedBabyCategory;
      });

      const babyGrid = makeElement(
        "div",
        "drs-baby-grid"
      );

      if (!filteredProducts.length) {

        babyGrid.appendChild(
          makeElement(
            "div",
            "drs-baby-empty",
            babyProducts.length
              ? "No products found in this category."
              : "Baby Care products are not yet added to DRS database. Please add products through Admin Panel."
          )
        );

      } else {

        filteredProducts.forEach(function (product) {

          babyGrid.appendChild(
            createBabyCard(product)
          );
        });
      }

      content.append(categoryBar, babyGrid);

      section.appendChild(content);
    }

    // Baby Care always appears after medicine sections.
    grid.appendChild(section);
  }

  /* ---------------------------------------------------------
     MEDICINE SEARCH
  --------------------------------------------------------- */

  function getFilteredMedicines() {

    const searchInput = document.getElementById("search");

    const search = clean(searchInput?.value).toLowerCase();

    return catalogueMedicines.filter(function (medicine) {

      if (isBabyCare(medicine)) return false;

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
     RENDER MEDICINES
  --------------------------------------------------------- */

  function renderMedicines() {

    const grid = document.getElementById("medicineGrid");
    const notice = document.getElementById("catalogueNotice");

    if (!grid) return;

    addCatalogueStyles();

    const filtered = getFilteredMedicines();

    grid.replaceChildren();

    let totalVisible = 0;

    SCHEDULES.forEach(function (scheduleInfo) {

      const group = filtered.filter(function (medicine) {
        return getSchedule(medicine) === scheduleInfo.key;
      });

      if (!group.length) return;

      totalVisible += group.length;

      const section = makeElement(
        "section",
        "drs-schedule-section"
      );

      const heading = makeElement(
        "div",
        "drs-schedule-heading"
      );

      heading.append(
        makeElement("h2", "", scheduleInfo.title),
        makeElement("p", "", scheduleInfo.subtitle),
        makeElement("p", "", scheduleInfo.description)
      );

      const medicineGrid = makeElement(
        "div",
        "drs-schedule-grid"
      );

      group.forEach(function (medicine) {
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
        totalVisible + " medicines found in DRS database.";
    }

    // Baby Care comes immediately below Medicines.
    renderBabyCare();
  }

  /* ---------------------------------------------------------
     LOAD FROM DATABASE API
  --------------------------------------------------------- */

  async function loadMedicines() {

    const notice = document.getElementById("catalogueNotice");
    const grid = document.getElementById("medicineGrid");

    if (notice) {
      notice.textContent = "Loading DRS catalogue...";
    }

    if (grid) {
      grid.replaceChildren(
        makeElement(
          "div",
          "drs-no-medicines",
          "Loading DRS catalogue..."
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

      catalogueMedicines = list.filter(function (product) {
        return product && product.id;
      });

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
        notice.textContent = "Unable to load DRS catalogue.";
      }

      if (grid) {

        grid.replaceChildren(
          makeElement(
            "div",
            "drs-no-medicines",
            "Database connection failed. Please try again."
          )
        );
      }
    }
  }

  /* ---------------------------------------------------------
     INITIALIZE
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
