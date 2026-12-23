"use strict";

/* =====================================================
   ONLINE DRS — PREMIUM PHARMACY CATALOGUE
   DRS PATH LAB & PHARMACY
   Existing HTML IDs and Worker API preserved
===================================================== */

const PHONE = "919660073709";

const MEDICINE_API =
  "https://drs-pharmacy-test.drspharmacyjodhpur.workers.dev/api/public/medicines";

const SAME_ORIGIN_API = "/api/public/medicines";

let medicines = [];
let babyProducts = [];
let cart = {};
let expandedSchedules = new Set();
let selectedBabyCategory = "";
let searchTimer = null;

const el = id => document.getElementById(id);

/* =====================================================
   PREMIUM DESIGN SYSTEM
===================================================== */

(function addPremiumStyles() {
  if (document.getElementById("drs-premium-styles")) return;

  const style = document.createElement("style");
  style.id = "drs-premium-styles";

  style.textContent = `
    :root {
      --drs-navy: #082f3d;
      --drs-teal: #079b83;
      --drs-green: #16816e;
      --drs-mint: #e9f6f0;
      --drs-ink: #163b47;
      --drs-muted: #81949a;
      --drs-line: #e3ece7;
      --drs-white: #fff;
      --drs-shadow: 0 8px 28px rgba(8,47,61,.07);
    }

    #medicineArea,
    #babycare {
      scroll-margin-top: 90px;
    }

    .drs-catalogue-toolbar {
      display:flex;
      align-items:center;
      justify-content:space-between;
      flex-wrap:wrap;
      gap:12px;
      margin:18px 0;
    }

    .drs-search-count {
      color:var(--drs-muted);
      font-size:12px;
      font-weight:600;
    }

    .drs-filter-chips {
      display:flex;
      gap:8px;
      flex-wrap:wrap;
      margin:15px 0 20px;
    }

    .drs-filter-chip {
      border:1px solid var(--drs-line);
      background:white;
      color:var(--drs-ink);
      border-radius:30px;
      padding:9px 15px;
      font-size:11px;
      font-weight:700;
      cursor:pointer;
      transition:.2s;
    }

    .drs-filter-chip.active,
    .drs-filter-chip:hover {
      background:var(--drs-navy);
      border-color:var(--drs-navy);
      color:white;
    }

    .drs-product-card {
      background:white;
      border:1px solid var(--drs-line);
      border-radius:18px;
      padding:12px;
      min-width:0;
      display:flex;
      flex-direction:column;
      transition:transform .2s,box-shadow .2s,border-color .2s;
    }

    .drs-product-card:hover {
      transform:translateY(-4px);
      border-color:#b7d9cd;
      box-shadow:var(--drs-shadow);
    }

    .drs-product-card .product-art {
      height:155px;
      border-radius:14px;
      background:linear-gradient(145deg,#eff8f4,#edf3f7);
      overflow:hidden;
      position:relative;
    }

    .drs-product-card .product-art img {
      width:100%;
      height:100%;
      object-fit:contain;
      padding:12px;
    }

    .drs-product-card .product-tag {
      background:white;
      color:var(--drs-green);
      border:1px solid #e4eee8;
      box-shadow:0 2px 8px #082f4010;
    }

    .drs-product-brand {
      color:var(--drs-green);
      font-size:10px;
      font-weight:800;
      letter-spacing:.5px;
      margin:10px 2px 5px;
      text-transform:uppercase;
    }

    .drs-product-brand:empty {
      display:none;
    }

    .drs-product-card h3 {
      font-size:14px;
      line-height:1.5;
      margin:5px 2px;
      color:var(--drs-navy);
      min-height:40px;
    }

    .drs-product-meta {
      font-size:10px;
      line-height:1.7;
      color:var(--drs-muted);
      margin:5px 2px;
    }

    .drs-price-row {
      display:flex;
      align-items:baseline;
      flex-wrap:wrap;
      gap:7px;
      margin:12px 2px 5px;
    }

    .drs-price-current {
      font-size:20px;
      font-weight:850;
      color:var(--drs-teal);
    }

    .drs-mrp {
      font-size:11px;
      color:#91a0a4;
      text-decoration:line-through;
    }

    .drs-discount {
      font-size:10px;
      color:#16804e;
      background:#e7f5ed;
      padding:5px 8px;
      border-radius:20px;
      font-weight:800;
    }

    .drs-stock-status {
      font-size:10px;
      font-weight:700;
      margin:7px 2px 12px;
    }

    .drs-stock-in {
      color:#16816e;
    }

    .drs-stock-low {
      color:#b46b27;
    }

    .drs-stock-out {
      color:#b33a3a;
    }

    .drs-schedule-note {
      background:#fff7e9;
      color:#805d2c;
      padding:9px;
      border-radius:9px;
      font-size:10px;
      line-height:1.6;
      margin:8px 0 12px;
    }

    .drs-product-card .add-btn {
      margin-top:auto;
      min-height:43px;
      border-radius:10px;
      background:var(--drs-navy);
      font-size:10px;
      letter-spacing:.3px;
    }

    .drs-product-card .add-btn:hover {
      background:var(--drs-teal);
    }

    .drs-product-card .add-btn:disabled {
      background:#e8eeee;
      color:#7b898c;
      opacity:1;
    }

    .drs-schedule-heading {
      display:flex;
      align-items:center;
      gap:10px;
    }

    .drs-schedule-count {
      background:#e8f5ef;
      color:var(--drs-green);
      padding:5px 9px;
      border-radius:20px;
      font:700 10px Arial,sans-serif;
    }

    .schedule-toggle {
      border-radius:15px;
    }

    .schedule-toggle.active {
      border-color:var(--drs-teal);
      background:#f8fcfa;
    }

    .drs-category-card {
      cursor:pointer;
      transition:.2s;
    }

    .drs-category-card:hover {
      transform:translateY(-3px);
      border-color:var(--drs-teal);
      box-shadow:var(--drs-shadow);
    }

    .drs-category-card.active {
      border-color:var(--drs-teal);
      background:#eff9f4;
    }

    .drs-category-card button {
      pointer-events:none;
    }

    .drs-baby-heading {
      font-family:Georgia,serif;
      font-weight:normal;
      color:var(--drs-navy);
      font-size:25px;
      margin:24px 0 15px;
    }

    .drs-api-error {
      background:#fff4f1;
      border:1px solid #f0d8d2;
      color:#91483d;
      padding:18px;
      border-radius:14px;
      font-size:12px;
      line-height:1.8;
      margin:12px 0;
    }

    .drs-api-error button {
      background:var(--drs-navy);
      color:white;
      padding:10px 16px;
      border-radius:25px;
      margin-top:10px;
      font-size:11px;
      font-weight:bold;
    }

    .drs-loading {
      padding:28px;
      text-align:center;
      color:var(--drs-muted);
      background:white;
      border:1px solid var(--drs-line);
      border-radius:15px;
      font-size:12px;
    }

    .drs-cart-empty {
      text-align:center;
      padding:35px 10px;
      color:var(--drs-muted);
      line-height:1.8;
    }

    .drs-cart-empty span {
      display:block;
      font-size:42px;
      margin-bottom:10px;
    }

    .drs-cart-row-name {
      color:var(--drs-navy);
      font-weight:700;
      line-height:1.5;
      max-width:190px;
    }

    .drs-cart-row-price {
      color:var(--drs-muted);
      font-size:10px;
      margin-top:4px;
    }

    .drs-cart-quantity {
      display:flex;
      align-items:center;
      gap:8px;
    }

    .drs-cart-quantity button {
      background:#e8f5f0;
      color:var(--drs-navy);
      border-radius:8px;
      padding:7px 10px;
      font-weight:bold;
    }

    .drs-cart-note {
      background:#f0f8f4;
      padding:12px;
      border-radius:10px;
      color:#53756a;
      font-size:10px;
      line-height:1.7;
      margin-top:15px;
    }

    @media(max-width:700px) {
      .drs-product-card {
        padding:9px;
        border-radius:15px;
      }

      .drs-product-card .product-art {
        height:115px;
      }

      .drs-product-card h3 {
        font-size:12px;
        min-height:36px;
      }

      .drs-price-current {
        font-size:17px;
      }

      .drs-product-meta {
        font-size:9px;
      }

      .drs-filter-chips {
        gap:6px;
      }

      .drs-filter-chip {
        padding:8px 11px;
        font-size:10px;
      }
    }
  `;

  document.head.appendChild(style);
})();

/* =====================================================
   COMMON HELPERS
===================================================== */

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[c]);
}

function money(value) {
  return "₹" + Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits:2,
    maximumFractionDigits:2
  });
}

function getName(m) {
  return String(
    m.name ||
    m.product_name ||
    m.medicine_name ||
    "Medicine"
  );
}

function getPrice(m) {
  return Math.max(0, Number(
    m.selling_price ??
    m.sale_price ??
    m.price ??
    0
  ));
}

function getMRP(m) {
  return Math.max(0, Number(
    m.mrp ??
    m.maximum_retail_price ??
    m.mrp_price ??
    0
  ));
}

function getStock(m) {
  return Math.max(0, Number(
    m.quantity ??
    m.stock_quantity ??
    m.available_stock ??
    0
  ));
}

function getBrand(m) {
  return String(m.brand || m.manufacturer || "");
}

function getPack(m) {
  return String(
    m.pack_size ||
    m.pack ||
    m.packaging ||
    ""
  );
}

function getGeneric(m) {
  return String(
    m.generic_name ||
    m.composition ||
    ""
  );
}

function getId(m) {
  return String(m.id ?? "");
}

/* =====================================================
   PRODUCT CLASSIFICATION
===================================================== */

function isBabyProduct(m) {
  return (
    String(m.product_type || "").toUpperCase() === "BABY_CARE" ||
    String(m.category || "").toUpperCase() === "BABY_CARE"
  );
}

function getSchedule(m) {
  let raw = String(
    m.drug_schedule ??
    m.schedule ??
    m.schedule_type ??
    ""
  ).trim().toUpperCase();

  raw = raw.replace(/^SCHEDULE\s*/,"").replace(/\s+/g,"");

  if (["OTC","NON-PRESCRIPTION","NONPRESCRIPTION"].includes(raw)) {
    return "OTC";
  }

  if (["G","H","H1","X"].includes(raw)) {
    return raw;
  }

  return "OTHER";
}

function requiresVerification(m) {
  const schedule = getSchedule(m);

  return (
    Boolean(Number(m.requires_prescription)) ||
    m.requires_prescription === true ||
    ["H","H1","X","OTHER"].includes(schedule)
  );
}

const SCHEDULES = [
  {
    key:"OTC",
    title:"OTC · Non-prescription",
    description:"Products classified as non-prescription."
  },
  {
    key:"G",
    title:"Schedule G",
    description:"Medical supervision and applicable label warnings."
  },
  {
    key:"H",
    title:"Schedule H",
    description:"Prescription medicines requiring verification."
  },
  {
    key:"H1",
    title:"Schedule H1",
    description:"Additional prescription and record controls apply."
  },
  {
    key:"X",
    title:"Schedule X",
    description:"Restricted medicines subject to applicable legal controls."
  },
  {
    key:"OTHER",
    title:"Schedule not recorded",
    description:"Schedule information must be verified by the pharmacist."
  }
];

function getScheduleNote(m) {
  const schedule = getSchedule(m);

  if (schedule === "G") {
    return "Medical supervision and applicable label warnings must be followed.";
  }

  if (schedule === "H" || schedule === "H1") {
    return "Valid prescription and pharmacist verification required.";
  }

  if (schedule === "X") {
    return "Restricted medicine. Applicable legal controls must be followed.";
  }

  if (schedule === "OTHER") {
    return "Schedule classification must be verified by the pharmacist.";
  }

  return "";
}

/* =====================================================
   PRODUCT VISUALS
===================================================== */

function productVisual(m, baby = false) {
  const name = getName(m).toLowerCase();
  const category = String(
    m.subcategory || m.category || ""
  ).toLowerCase();

  const text = name + " " + category;

  if (baby) {
    if (/diaper|nappy/.test(text)) return "🧷";
    if (/cream|rash|lotion|shampoo|wash/.test(text)) return "🧴";
    if (/oil/.test(text)) return "🫒";
    if (/powder/.test(text)) return "🧂";
    if (/wipes/.test(text)) return "🧻";
    if (/bottle|feeder/.test(text)) return "🍼";
    if (/soap/.test(text)) return "🧼";
    return "👶";
  }

  if (/syrup|suspension|susp/.test(text)) return "🧴";
  if (/injection|inject|vial|ampoule/.test(text)) return "💉";
  if (/cream|ointment|gel/.test(text)) return "🧴";
  if (/drops|eye|ear/.test(text)) return "💧";
  if (/capsule|cap\b|tablet|tab\b/.test(text)) return "💊";
  if (/inhaler|respule|nebul/.test(text)) return "🌬️";
  if (/spray/.test(text)) return "🧴";
  if (/powder|sachet/.test(text)) return "📦";
  if (/soap/.test(text)) return "🧼";

  return "💊";
}

function productImage(m, baby = false) {
  const rawUrl =
    m.image_url ||
    m.image ||
    m.photo_url ||
    m.product_image ||
    "";

  const url = String(rawUrl).trim();
  const emoji = productVisual(m, baby);
  const title = getName(m);
  const tag = baby ? "BABY CARE" : "DRS PHARMACY";

  if (url) {
    return `
      <div class="product-art">
        <span class="product-tag">${tag}</span>
        <img
          src="${esc(url)}"
          alt="${esc(title)}"
          loading="lazy"
          onerror="this.style.display='none';this.nextElementSibling.style.display='block';"
        >
        <span class="product-emoji" style="display:none">${emoji}</span>
      </div>
    `;
  }

  return `
    <div class="product-art">
      <span class="product-tag">${tag}</span>
      <span class="product-emoji">${emoji}</span>
    </div>
  `;
}

/* =====================================================
   PRICE AND STOCK DISPLAY
===================================================== */

function priceHTML(m) {
  const price = getPrice(m);
  const mrp = getMRP(m);

  const discount = mrp > price && mrp > 0
    ? Math.round((mrp - price) / mrp * 100)
    : 0;

  return `
    <div class="drs-price-row">
      <span class="drs-price-current">${money(price)}</span>
      ${mrp > price ? `
        <span class="drs-mrp">${money(mrp)}</span>
        <span class="drs-discount">${discount}% OFF</span>
      ` : ""}
    </div>
  `;
}

function stockHTML(m) {
  const qty = getStock(m);

  if (qty <= 0) {
    return `<p class="drs-stock-status drs-stock-out">● Currently unavailable</p>`;
  }

  if (qty <= 10) {
    return `<p class="drs-stock-status drs-stock-low">● Limited stock · ${qty} available</p>`;
  }

  return `<p class="drs-stock-status drs-stock-in">● In stock</p>`;
}

/* =====================================================
   PREMIUM MEDICINE PRODUCT CARD
===================================================== */

function productCard(m) {
  const id = getId(m);
  const name = getName(m);
  const brand = getBrand(m);
  const generic = getGeneric(m);
  const pack = getPack(m);
  const qty = getStock(m);
  const schedule = getSchedule(m);
  const restricted = requiresVerification(m);

  let button;

  if (qty <= 0) {
    button = `<button class="add-btn" disabled>OUT OF STOCK</button>`;
  } else if (restricted) {
    button = `<button class="add-btn" disabled>PHARMACIST VERIFICATION REQUIRED</button>`;
  } else {
    button = `
      <button
        class="add-btn"
        type="button"
        data-add-id="${esc(id)}"
      >ADD TO CART +</button>
    `;
  }

  const scheduleNote = getScheduleNote(m);

  return `
    <article class="product drs-product-card">
      ${productImage(m)}

      <div class="drs-product-brand">${esc(brand)}</div>

      <h3>${esc(name)}</h3>

      <p class="generic">${esc(generic)}</p>

      <div class="drs-product-meta">
        ${pack ? "Pack: " + esc(pack) + " · " : ""}
        ${schedule === "OTHER"
          ? "Schedule verification pending"
          : "Schedule " + esc(schedule)}
      </div>

      ${priceHTML(m)}
      ${stockHTML(m)}

      ${scheduleNote ? `
        <div class="drs-schedule-note">${esc(scheduleNote)}</div>
      ` : ""}

      ${button}
    </article>
  `;
}

/* =====================================================
   SEARCH AND FILTER
===================================================== */

function getSearchText(m) {
  return [
    getName(m),
    getGeneric(m),
    getBrand(m),
    m.batch_no,
    m.drug_schedule,
    m.schedule,
    m.category,
    m.subcategory,
    getPack(m),
    m.composition
  ].join(" ").toLowerCase();
}

function renderFilterChips() {
  const container = el("scheduleContainer");
  if (!container) return;

  const old = el("drsFilterChips");
  if (old) old.remove();

  const chips = document.createElement("div");
  chips.id = "drsFilterChips";
  chips.className = "drs-filter-chips";

  const options = [
    {key:"ALL",label:"All medicines"},
    {key:"OTC",label:"OTC"},
    {key:"G",label:"Schedule G"},
    {key:"H",label:"Schedule H"},
    {key:"H1",label:"Schedule H1"},
    {key:"X",label:"Schedule X"},
    {key:"OTHER",label:"Verify schedule"}
  ];

  chips.innerHTML = options.map(item => `
    <button
      type="button"
      class="drs-filter-chip ${item.key === "ALL" ? "active" : ""}"
      data-filter-schedule="${item.key}"
    >${item.label}</button>
  `).join("");

  container.parentNode.insertBefore(chips, container);
}

let activeScheduleFilter = "ALL";

function toggleSchedule(key) {
  if (expandedSchedules.has(key)) {
    expandedSchedules.delete(key);
  } else {
    expandedSchedules.add(key);
  }

  renderMedicines();
}

function renderMedicines() {
  const searchElement = el("search");
  const container = el("scheduleContainer");
  const countElement = el("medicineCount");

  if (!container) return;

  const search = searchElement
    ? searchElement.value.trim().toLowerCase()
    : "";

  const filtered = medicines.filter(m => {
    const matchesSearch = getSearchText(m).includes(search);
    const matchesSchedule =
      activeScheduleFilter === "ALL" ||
      getSchedule(m) === activeScheduleFilter;

    return matchesSearch && matchesSchedule;
  });

  if (countElement) {
    countElement.textContent =
      filtered.length + " medicines available in catalogue";
  }

  if (!filtered.length) {
    container.innerHTML = `
      <div class="empty">
        No matching medicines found.<br>
        Check the spelling or contact DRS Pharmacy for assistance.
      </div>
    `;
    return;
  }

  if (search || activeScheduleFilter !== "ALL") {
    SCHEDULES.forEach(s => {
      if (filtered.some(m => getSchedule(m) === s.key)) {
        expandedSchedules.add(s.key);
      }
    });
  }

  container.innerHTML = SCHEDULES.map(s => {
    const items = filtered.filter(m => getSchedule(m) === s.key);

    if (!items.length) return "";

    const isOpen = expandedSchedules.has(s.key);

    return `
      <section class="schedule-section">
        <button
          type="button"
          class="schedule-toggle ${isOpen ? "active" : ""}"
          data-schedule="${s.key}"
          aria-expanded="${isOpen}"
        >
          <span>
            <span class="drs-schedule-heading">
              <strong>${esc(s.title)}</strong>
              <span class="drs-schedule-count">${items.length}</span>
            </span>
            <small>${esc(s.description)}</small>
          </span>
          <span class="arrow">${isOpen ? "⌃" : "⌄"}</span>
        </button>

        ${isOpen ? `
          <div class="schedule-content">
            <div class="product-grid">
              ${items.map(productCard).join("")}
            </div>
          </div>
        ` : ""}
      </section>
    `;
  }).join("");
}

/* =====================================================
   BABY CARE CATEGORIES
===================================================== */

function babyIcon(category) {
  const c = category.toLowerCase();

  if (c.includes("diaper")) return "🧷";
  if (c.includes("cream")) return "🧴";
  if (c.includes("lotion")) return "🧴";
  if (c.includes("oil")) return "🫒";
  if (c.includes("powder")) return "🧂";
  if (c.includes("soap")) return "🧼";
  if (c.includes("wipe")) return "🧻";
  if (c.includes("shampoo")) return "🧴";

  return "👶";
}

function babyEnquiry(name) {
  const message =
    "Hello DRS Pharmacy, I want to enquire about " +
    name +
    ". Please share availability and price.";

  window.open(
    "https://wa.me/" + PHONE + "?text=" + encodeURIComponent(message),
    "_blank"
  );
}

function babyProductCard(m) {
  const name = getName(m);
  const brand = getBrand(m);
  const pack = getPack(m);
  const qty = getStock(m);

  return `
    <article class="product drs-product-card">
      ${productImage(m, true)}

      <div class="drs-product-brand">${esc(brand)}</div>

      <h3>${esc(name)}</h3>

      <p class="generic">${esc(pack)}</p>

      ${priceHTML(m)}
      ${stockHTML(m)}

      <button
        class="add-btn"
        type="button"
        data-baby-enquiry="${esc(name)}"
        ${qty <= 0 ? "disabled" : ""}
      >${qty > 0 ? "ENQUIRE ON WHATSAPP →" : "OUT OF STOCK"}</button>
    </article>
  `;
}

function renderBabyCare() {
  const grid = el("babyCategoryGrid");
  const area = el("babyProductArea");

  if (!grid || !area) return;

  const categories = [...new Set(
    babyProducts.map(m =>
      String(m.subcategory || "Other").trim()
    )
  )].filter(Boolean);

  if (!babyProducts.length) {
    grid.innerHTML = "";
    area.innerHTML = `
      <div class="empty">
        No Baby Care products currently listed.
        Please check again later or contact DRS Pharmacy.
      </div>
    `;
    return;
  }

  if (
    !selectedBabyCategory ||
    !categories.includes(selectedBabyCategory)
  ) {
    selectedBabyCategory = categories[0];
  }

  grid.innerHTML = categories.map(category => {
    const count = babyProducts.filter(m =>
      String(m.subcategory || "Other").trim() === category
    ).length;

    const active = selectedBabyCategory === category;

    return `
      <div
        class="baby-item drs-category-card ${active ? "active" : ""}"
        data-baby-category="${esc(category)}"
        role="button"
        tabindex="0"
        aria-pressed="${active}"
      >
        <div class="emoji">${babyIcon(category)}</div>
        <strong>${esc(category.toUpperCase())}</strong>
        <small>${count} products</small>
        <button type="button">EXPLORE →</button>
      </div>
    `;
  }).join("");

  renderBabyProducts();
}

function renderBabyProducts() {
  const area = el("babyProductArea");
  if (!area) return;

  const items = babyProducts.filter(m =>
    String(m.subcategory || "Other").trim() === selectedBabyCategory
  );

  area.innerHTML = `
    <h3 class="drs-baby-heading">${esc(selectedBabyCategory)}</h3>
    <div class="product-grid">
      ${items.length
        ? items.map(babyProductCard).join("")
        : '<div class="empty">No products in this category.</div>'
      }
    </div>
  `;
}

/* =====================================================
   API CONNECTION
===================================================== */

function extractProducts(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.items)) return data.items;
  if (Array.isArray(data.medicines)) return data.medicines;
  if (Array.isArray(data.data)) return data.data;
  if (data.data && Array.isArray(data.data.items)) {
    return data.data.items;
  }
  if (data.data && Array.isArray(data.data.medicines)) {
    return data.data.medicines;
  }
  return [];
}

async function requestCatalogue(url) {
  const response = await fetch(url, {
    method:"GET",
    headers:{
      "Accept":"application/json"
    },
    cache:"no-store",
    credentials:"omit"
  });

  if (!response.ok) {
    throw new Error("API returned HTTP " + response.status);
  }

  return await response.json();
}

async function fetchCatalogue() {
  let firstError = null;

  try {
    return await requestCatalogue(MEDICINE_API);
  } catch (error) {
    firstError = error;
  }

  /*
    Fallback: if the website domain also routes
    /api/public/medicines to the Worker, try same-origin.
  */

  try {
    return await requestCatalogue(SAME_ORIGIN_API);
  } catch (fallbackError) {
    throw new Error(
      "External API: " + (firstError?.message || "Failed") +
      " | Same-origin API: " + fallbackError.message
    );
  }
}

async function loadMedicines() {
  const notice = el("catalogueNotice");
  const container = el("scheduleContainer");

  if (notice) {
    notice.textContent = "Connecting securely to DRS Pharmacy stock...";
  }

  if (container) {
    container.innerHTML = `
      <div class="drs-loading">
        <div style="font-size:28px;margin-bottom:10px">💊</div>
        Loading DRS medicine catalogue...
      </div>
    `;
  }

  try {
    const data = await fetchCatalogue();

    const all = extractProducts(data);

    medicines = all.filter(m =>
      m &&
      !isBabyProduct(m) &&
      m.id !== undefined
    );

    const babyFromApi = Array.isArray(data.babyCare)
      ? data.babyCare
      : [];

    babyProducts = babyFromApi.length
      ? babyFromApi.filter(m => m && m.id !== undefined)
      : all.filter(m => m && isBabyProduct(m));

    if (notice) {
      notice.textContent =
        medicines.length + " medicines and " +
        babyProducts.length +
        " Baby Care products received from DRS database.";
    }

    expandedSchedules.clear();
    activeScheduleFilter = "ALL";

    renderFilterChips();
    renderMedicines();
    renderBabyCare();
    renderCart();

  } catch (error) {
    medicines = [];
    babyProducts = [];

    if (notice) {
      notice.textContent =
        "Unable to connect to DRS Pharmacy catalogue.";
    }

    if (el("medicineCount")) {
      el("medicineCount").textContent = "Catalogue unavailable";
    }

    if (container) {
      container.innerHTML = `
        <div class="drs-api-error">
          <strong>Medicine catalogue could not load.</strong>
          <br>
          ${esc(error.message)}
          <br><br>
          This may be a Worker API, CORS or database connection issue.
          <br>
          <button type="button" id="drsRetryCatalogue">RETRY CONNECTION</button>
        </div>
      `;
    }

    renderBabyCare();

    console.error("DRS Medicine API Error:", error);
  }
}

/* =====================================================
   CART MANAGEMENT
===================================================== */

function addToCart(id) {
  const m = medicines.find(x => getId(x) === String(id));
  if (!m) return;

  if (requiresVerification(m)) {
    alert(
      "This medicine requires pharmacist verification. Please contact DRS Pharmacy."
    );
    return;
  }

  const available = getStock(m);

  if (available <= 0) {
    alert("This medicine is currently out of stock.");
    return;
  }

  cart[id] = (cart[id] || 0) + 1;

  if (cart[id] > available) {
    cart[id] = available;
    alert("Available stock limit reached.");
  }

  renderCart();
  openCart();
}

function changeQty(id, delta) {
  const m = medicines.find(x => getId(x) === String(id));
  if (!m) return;

  cart[id] = (cart[id] || 0) + delta;

  if (cart[id] <= 0) {
    delete cart[id];
  } else if (cart[id] > getStock(m)) {
    cart[id] = getStock(m);
    alert("Available stock limit reached.");
  }

  renderCart();
}

function renderCart() {
  const box = el("cartItems");
  if (!box) return;

  box.innerHTML = "";

  let total = 0;
  let count = 0;

  Object.keys(cart).forEach(id => {
    const m = medicines.find(x => getId(x) === String(id));
    if (!m) return;

    const qty = cart[id];
    const price = getPrice(m);

    total += qty * price;
    count += qty;

    const row = document.createElement("div");
    row.className = "cart-row";

    const info = document.createElement("div");

    const name = document.createElement("div");
    name.className = "drs-cart-row-name";
    name.textContent = getName(m);

    const linePrice = document.createElement("div");
    linePrice.className = "drs-cart-row-price";
    linePrice.textContent = money(price) + " each";

    info.append(name, linePrice);

    const controls = document.createElement("div");
    controls.className = "drs-cart-quantity";

    const minus = document.createElement("button");
    minus.type = "button";
    minus.textContent = "−";
    minus.setAttribute("aria-label", "Decrease quantity");
    minus.addEventListener("click", () => changeQty(id, -1));

    const number = document.createElement("strong");
    number.textContent = qty;

    const plus = document.createElement("button");
    plus.type = "button";
    plus.textContent = "+";
    plus.setAttribute("aria-label", "Increase quantity");
    plus.addEventListener("click", () => changeQty(id, 1));

    controls.append(minus, number, plus);
    row.append(info, controls);
    box.append(row);
  });

  if (!count) {
    box.innerHTML = `
      <div class="drs-cart-empty">
        <span>🛒</span>
        Your shopping bag is empty.<br>
        Explore medicines to get started.
      </div>
    `;
  }

  if (el("cartCount")) {
    el("cartCount").textContent = count;
  }

  if (el("cartTotal")) {
    el("cartTotal").textContent = total.toFixed(2);
  }
}

function openCart() {
  if (el("drawer")) el("drawer").classList.add("open");
  if (el("overlay")) el("overlay").classList.add("open");
}

function closeCart() {
  if (el("drawer")) el("drawer").classList.remove("open");
  if (el("overlay")) el("overlay").classList.remove("open");
}

/* =====================================================
   WHATSAPP ORDER REQUEST
===================================================== */

function submitOrder(e) {
  e.preventDefault();

  if (!Object.keys(cart).length) {
    alert("Please add medicines first.");
    return;
  }

  const name = el("customerName")?.value.trim() || "";
  const phone = el("customerPhone")?.value.trim() || "";
  const address = el("customerAddress")?.value.trim() || "";

  if (!name) {
    alert("Please enter customer name.");
    return;
  }

  if (!/^[0-9]{10}$/.test(phone)) {
    alert("Enter a valid 10-digit mobile number.");
    return;
  }

  if (!address) {
    alert("Please enter delivery address.");
    return;
  }

  let total = 0;

  const lines = Object.keys(cart).map(id => {
    const m = medicines.find(x => getId(x) === String(id));
    if (!m) return "";

    const lineTotal = getPrice(m) * cart[id];
    total += lineTotal;

    return getName(m) + " x " + cart[id] + " = " + money(lineTotal);
  }).filter(Boolean).join("\n");

  const message =
    "NEW ONLINE DRS ORDER REQUEST\n\n" +
    lines +
    "\n\nTotal: " + money(total) +
    "\nCustomer: " + name +
    "\nMobile: " + phone +
    "\nAddress: " + address +
    "\n\nPlease confirm stock and order availability.\n" +
    "Order is subject to pharmacy confirmation and applicable prescription verification.";

  window.open(
    "https://wa.me/" + PHONE + "?text=" + encodeURIComponent(message),
    "_blank"
  );
}

/* =====================================================
   PRESCRIPTION ASSISTANCE
===================================================== */

function setupPrescription() {
  const fileInput = el("prescriptionFile");
  const sendButton = el("sendPrescriptionBtn");

  if (!fileInput || !sendButton) return;

  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];

    if (!file) {
      if (el("fileName")) el("fileName").textContent = "No file selected";
      return;
    }

    const allowed = [
      "image/jpeg",
      "image/png",
      "application/pdf"
    ];

    if (!allowed.includes(file.type) || file.size > 5 * 1024 * 1024) {
      alert("Select JPG, PNG or PDF file up to 5 MB.");
      fileInput.value = "";
      if (el("fileName")) el("fileName").textContent = "No file selected";
      return;
    }

    if (el("fileName")) {
      el("fileName").textContent =
        "Selected: " + file.name + " · Attach manually in WhatsApp";
    }
  });

  sendButton.addEventListener("click", () => {
    const patient = el("patientName")?.value.trim() || "";
    const mobile = el("patientMobile")?.value.trim() || "";

    if (!patient) {
      alert("Enter patient name.");
      return;
    }

    if (!/^[0-9]{10}$/.test(mobile)) {
      alert("Enter a valid 10-digit mobile number.");
      return;
    }

    if (!fileInput.files[0]) {
      alert("Please select your prescription.");
      return;
    }

    const message =
      "Hello DRS Pharmacy,\n" +
      "Patient: " + patient +
      "\nMobile: " + mobile +
      "\nI will attach my prescription file in this chat.";

    window.open(
      "https://wa.me/" + PHONE + "?text=" + encodeURIComponent(message),
      "_blank"
    );
  });
}

/* =====================================================
   EVENT HANDLERS
===================================================== */

function setupEvents() {
  const search = el("search");
  const scheduleContainer = el("scheduleContainer");
  const babyGrid = el("babyCategoryGrid");
  const babyArea = el("babyProductArea");

  if (search) {
    search.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(renderMedicines, 180);
    });
  }

  if (scheduleContainer) {
    scheduleContainer.addEventListener("click", e => {
      const scheduleButton = e.target.closest("[data-schedule]");

      if (scheduleButton) {
        toggleSchedule(scheduleButton.dataset.schedule);
        return;
      }

      const addButton = e.target.closest("[data-add-id]");

      if (addButton) {
        addToCart(addButton.dataset.addId);
      }

      if (e.target.closest("#drsRetryCatalogue")) {
        loadMedicines();
      }
    });
  }

  const filterContainer = el("drsFilterChips");

  if (filterContainer) {
    filterContainer.addEventListener("click", e => {
      const button = e.target.closest("[data-filter-schedule]");
      if (!button) return;

      activeScheduleFilter = button.dataset.filterSchedule;

      filterContainer.querySelectorAll(".drs-filter-chip").forEach(chip => {
        chip.classList.toggle("active", chip === button);
      });

      expandedSchedules.clear();
      renderMedicines();
    });
  }

  if (babyGrid) {
    babyGrid.addEventListener("click", e => {
      const button = e.target.closest("[data-baby-category]");
      if (!button) return;

      selectedBabyCategory = button.dataset.babyCategory;
      renderBabyCare();
    });

    babyGrid.addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;

      const card = e.target.closest("[data-baby-category]");
      if (!card) return;

      e.preventDefault();
      selectedBabyCategory = card.dataset.babyCategory;
      renderBabyCare();
    });
  }

  if (babyArea) {
    babyArea.addEventListener("click", e => {
      const button = e.target.closest("[data-baby-enquiry]");
      if (button) {
        babyEnquiry(button.dataset.babyEnquiry);
      }
    });
  }

  if (el("openCartBtn")) {
    el("openCartBtn").addEventListener("click", openCart);
  }

  if (el("closeCartBtn")) {
    el("closeCartBtn").addEventListener("click", closeCart);
  }

  if (el("overlay")) {
    el("overlay").addEventListener("click", closeCart);
  }

  if (el("orderForm")) {
    el("orderForm").addEventListener("submit", submitOrder);
  }

  setupPrescription();
}

/* =====================================================
   INITIALISE
===================================================== */

function initialiseOnlineDRS() {
  setupEvents();
  renderCart();
  loadMedicines();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialiseOnlineDRS);
} else {
  initialiseOnlineDRS();
}
