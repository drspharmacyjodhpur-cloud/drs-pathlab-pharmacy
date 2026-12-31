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

/* DRS PREMIUM PRODUCT DETAIL */

.drs-detail-overlay {
  position:fixed;
  inset:0;
  z-index:99999;
  background:rgba(4,25,32,.68);
  display:none;
  overflow-y:auto;
  padding:20px;
}

.drs-detail-overlay.open {
  display:block;
}

.drs-detail-panel {
  max-width:1050px;
  margin:25px auto;
  background:#fff;
  border-radius:22px;
  overflow:hidden;
  position:relative;
  box-shadow:0 20px 70px rgba(0,0,0,.2);
}

.drs-detail-close {
  position:absolute;
  right:15px;
  top:15px;
  z-index:3;
  border:0;
  background:#edf5f1;
  color:#082f3d;
  width:40px;
  height:40px;
  border-radius:50%;
  font-size:23px;
  cursor:pointer;
}

.drs-detail-layout {
  display:grid;
  grid-template-columns:1fr 1.15fr;
  gap:30px;
  padding:35px;
}

.drs-detail-image {
  min-height:360px;
  background:#f3f8f5;
  border-radius:18px;
  display:flex;
  align-items:center;
  justify-content:center;
  overflow:hidden;
}

.drs-detail-image img {
  width:100%;
  height:360px;
  object-fit:contain;
  padding:20px;
}

.drs-detail-emoji {
  font-size:100px;
}

.drs-detail-brand {
  color:#16816e;
  font-size:12px;
  font-weight:800;
  text-transform:uppercase;
  letter-spacing:1px;
}

.drs-detail-title {
  color:#082f3d;
  font-size:27px;
  line-height:1.4;
  margin:12px 0;
}

.drs-detail-generic {
  color:#71858a;
  font-size:13px;
  line-height:1.7;
}

.drs-detail-price {
  font-size:30px;
  font-weight:850;
  color:#079b83;
  margin:20px 0 8px;
}

.drs-detail-stock {
  margin:15px 0;
  font-size:13px;
  font-weight:700;
}

.drs-detail-info {
  border-top:1px solid #e3ece7;
  margin-top:22px;
}

.drs-detail-info-row {
  display:flex;
  justify-content:space-between;
  gap:15px;
  padding:13px 0;
  border-bottom:1px solid #edf1ef;
  font-size:12px;
}

.drs-detail-info-row span:first-child {
  color:#829197;
}

.drs-detail-info-row strong {
  color:#163b47;
  text-align:right;
}

.drs-detail-action {
  width:100%;
  min-height:50px;
  border:0;
  border-radius:12px;
  background:#082f3d;
  color:white;
  font-weight:800;
  cursor:pointer;
  margin-top:20px;
}

.drs-detail-action:disabled {
  background:#dce5e1;
  color:#77847f;
  cursor:not-allowed;
}

.drs-detail-disclaimer {
  background:#fff7e9;
  color:#805d2c;
  padding:13px;
  border-radius:10px;
  font-size:11px;
  line-height:1.7;
  margin-top:15px;
}

@media(max-width:700px) {
  .drs-detail-overlay {
    padding:8px;
  }

  .drs-detail-panel {
    margin:10px auto;
    border-radius:16px;
  }

  .drs-detail-layout {
    grid-template-columns:1fr;
    gap:20px;
    padding:18px;
  }

  .drs-detail-image {
    min-height:230px;
  }

  .drs-detail-image img {
    height:230px;
  }

  .drs-detail-title {
    font-size:21px;
  }
}

 
/* NETMEDS STYLE MEDICINE CATALOGUE */

.drs-netmeds-section {
  background:#087ca8;
  padding:24px 18px 28px;
  margin:22px -25px;
  overflow:hidden;
}

.drs-netmeds-heading {
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  margin-bottom:20px;
}

.drs-netmeds-heading h2 {
  color:white;
  font-size:23px;
  font-weight:800;
  margin:0;
}

.drs-netmeds-heading span {
  color:white;
  font-size:11px;
  font-weight:700;
}

.drs-horizontal-products {
  display:flex;
  gap:14px;
  overflow-x:auto;
  overflow-y:hidden;
  scroll-snap-type:x mandatory;
  padding:2px 0 12px;
  -webkit-overflow-scrolling:touch;
}

.drs-horizontal-products::-webkit-scrollbar {
  display:none;
}

.drs-horizontal-products .drs-product-card {
  flex:0 0 238px;
  width:238px;
  min-width:238px;
  border:0;
  border-radius:17px;
  padding:10px;
  scroll-snap-align:start;
  position:relative;
  box-shadow:0 3px 12px #00000012;
}

.drs-horizontal-products .product-art {
  height:180px;
  background:#f5f5f5;
  border-radius:15px;
}

.drs-horizontal-products .product-art img {
  padding:7px;
}

.drs-horizontal-products .product-tag {
  display:none;
}

.drs-horizontal-products .drs-product-brand {
  margin-top:8px;
}

.drs-horizontal-products .drs-product-card h3 {
  font-size:15px;
  min-height:43px;
  margin:6px 2px;
}

.drs-horizontal-products .drs-product-meta {
  font-size:10px;
}

.drs-horizontal-products .drs-price-current {
  color:#171717;
  font-size:19px;
}

.drs-horizontal-products .drs-mrp {
  font-size:12px;
}

.drs-horizontal-products .drs-discount {
  color:#e60080;
  background:transparent;
  padding:3px 0;
  font-size:12px;
}

.drs-horizontal-products .drs-stock-status {
  margin-bottom:8px;
}

.drs-horizontal-products .add-btn {
  position:absolute;
  top:151px;
  right:17px;
  width:49px;
  height:49px;
  min-height:49px;
  padding:0;
  border:0;
  border-radius:50%;
  background:#13c9ad;
  color:#062e37;
  font-size:27px;
  box-shadow:0 4px 12px #0002;
}

.drs-horizontal-products .add-btn:disabled {
  position:static;
  width:100%;
  height:auto;
  border-radius:9px;
  font-size:10px;
  background:#e8eeee;
}

.drs-horizontal-products .drs-schedule-note {
  font-size:10px;
}

@media(max-width:700px) {
  .drs-netmeds-section {
    margin:18px -13px;
    padding:23px 14px;
  }

  .drs-netmeds-heading h2 {
    font-size:21px;
  }

  .drs-horizontal-products .drs-product-card {
    flex-basis:238px;
    width:238px;
    min-width:238px;
  }

  .drs-horizontal-products .product-art {
    height:180px;
  }
}

/* DRS PREMIUM MOBILE CATALOGUE FIX */

.drs-netmeds-section {
  background: #f5f8fb !important;
  color: #17384d !important;
  padding: 24px 18px !important;
  margin: 22px 0 !important;
  overflow: visible !important;
  border-radius: 18px;
}

.drs-netmeds-heading h2 {
  color: #092f43 !important;
}

.drs-netmeds-section .product-grid {
  display: grid !important;
  grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
  gap: 12px !important;
  width: 100% !important;
}

.drs-netmeds-section .drs-product-card {
  width: 100% !important;
  min-width: 0 !important;
  overflow: hidden !important;
  background: #fff !important;
  border-radius: 15px !important;
  padding: 10px !important;
}

.drs-netmeds-section .product-art {
  width: 100% !important;
  height: 145px !important;
  background: #f5f8fb !important;
}

.drs-netmeds-section .product-art img {
  width: 100% !important;
  height: 100% !important;
  object-fit: contain !important;
}

@media(max-width:700px) {
  .drs-netmeds-section {
    padding: 18px 12px !important;
  }

  .drs-netmeds-section .product-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 10px !important;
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

function getMedicineCategory(m) {
  const text = (
    getName(m) + " " +
    getGeneric(m) + " " +
    getBrand(m) + " " +
    (m.category || "") + " " +
    (m.subcategory || "")
  ).toLowerCase();

  const rules = [
    ["Bacterial Infections", /antibiotic|azithromycin|amoxicillin|clavulan|cefixime|cefpodoxime|cephalexin|levofloxacin|ciprofloxacin|ofloxacin|doxycycline|metronidazole|antibacterial/],
    ["Cough & Cold", /cough|cold|cetirizine|levocetirizine|montelukast|ambroxol|dextromethorphan|phenylephrine|chlorpheniramine|lozenge/],
    ["Fever", /paracetamol|acetaminophen|fever|calpol|dolo/],
    ["Diabetes", /diabetes|metformin|glimepiride|glipizide|sitagliptin|linagliptin|vildagliptin|insulin|empagliflozin|dapagliflozin|acarbose/],
    ["Digestion", /digestion|digestive|antacid|pantoprazole|rabeprazole|omeprazole|domperidone|ondansetron|loperamide|probiotic|lactulose|enzyme|gastric/],
    ["Pain Relief", /pain|ibuprofen|diclofenac|aceclofenac|etoricoxib|brufen|nimesulide|analgesic/],
    ["Muscle Spasm", /spasm|drotaverine|cyclopam|mefenamic|muscle relaxant/],
    ["Heart & Blood Pressure", /cardiac|heart|hypertension|amlodipine|telmisartan|losartan|atenolol|metoprolol|atorvastatin|rosuvastatin|clopidogrel/],
    ["Vitamins & Supplements", /vitamin|multivitamin|calcium|iron|folic acid|zinc|b12|supplement|nutritional/],
    ["Skin Care", /skin|cream|ointment|antifungal|clotrimazole|terbinafine|mupirocin|moisturizer/],
    ["Eye & Ear Care", /eye|ophthalmic|ear|otic|eyedrop|eardrop/],
    ["Respiratory Care", /asthma|inhaler|salbutamol|budesonide|respule|nebul|bronchodilator/],
    ["Allergy Care", /allergy|allergic|fexofenadine|desloratadine/],
    ["Women's Health", /women|female|menstrual|gynaec|gynec|pregnancy/],
    ["Dandruff & Hair Care", /dandruff|ketoconazole shampoo|hair fall|hair loss|scalp/]
  ];

  for (const [category, pattern] of rules) {
    if (pattern.test(text)) return category;
  }

  // Use database category only if it is meaningful.
  const original = String(m.subcategory || "").trim();

  if (original && original.length < 35) {
    return original;
  }

  return "Other Medicines";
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
  const pack = getPack(m);
  const qty = getStock(m);
  const restricted = requiresVerification(m);

  let button = "";

  if (qty <= 0) {
    button = `<button class="add-btn" disabled>OUT OF STOCK</button>`;
  } else if (restricted) {
    button = `
      <button class="add-btn pharmacist-btn" type="button"
        disabled>PHARMACIST REVIEW REQUIRED</button>
    `;
  } else {
    button = `
      <button class="add-btn" type="button"
        data-add-id="${esc(id)}">＋</button>
    `;
  }

  return `
    <article class="product drs-product-card"
      data-product-detail="${esc(id)}"
      style="cursor:pointer">

      ${productImage(m)}

      <div class="drs-product-brand">${esc(brand)}</div>

      <h3>${esc(name)}</h3>

      <div class="drs-product-meta">
        ${pack ? "Pack: " + esc(pack) : ""}
      </div>

      ${priceHTML(m)}
      ${stockHTML(m)}

      ${restricted ? `
        <div class="drs-schedule-note">
          Prescription/pharmacist verification required.
        </div>
      ` : ""}

      ${button}
    </article>
  `;
}


/* =====================================================
   DRS PRODUCT DETAIL PAGE
===================================================== */

function setupProductDetail() {
  if (el("drsProductDetail")) return;

  const overlay = document.createElement("div");
  overlay.id = "drsProductDetail";
  overlay.className = "drs-detail-overlay";

  overlay.innerHTML = `
    <div class="drs-detail-panel">
      <button class="drs-detail-close" type="button"
        aria-label="Close product details">×</button>
      <div id="drsDetailContent"></div>
    </div>
  `;

  document.body.appendChild(overlay);

  overlay.addEventListener("click", e => {
    if (
      e.target === overlay ||
      e.target.closest(".drs-detail-close")
    ) {
      closeProductDetail();
    }
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeProductDetail();
  });
}

function openProductDetail(productId, baby = false) {
  const source = baby ? babyProducts : medicines;
  const m = source.find(x => getId(x) === String(productId));

  if (!m) return;

  setupProductDetail();

  const overlay = el("drsProductDetail");
  const content = el("drsDetailContent");

  if (!overlay || !content) return;

  const name = getName(m);
  const brand = getBrand(m);
  const generic = getGeneric(m);
  const pack = getPack(m);
  const mrp = getMRP(m);
  const price = getPrice(m);
  const qty = getStock(m);
  const schedule = getSchedule(m);
  const restricted = !baby && requiresVerification(m);

  const rawImage = String(
    m.image_url || m.image || m.photo_url ||
    m.product_image || ""
  ).trim();

  const discount = mrp > price && mrp > 0
    ? Math.round((mrp - price) / mrp * 100)
    : 0;

  const image = rawImage
    ? `<img src="${esc(rawImage)}"
         alt="${esc(name)}"
         onerror="this.style.display='none'">`
    : `<span class="drs-detail-emoji">${
        productVisual(m, baby)
      }</span>`;

  const stockText = qty <= 0
    ? "Currently unavailable"
    : qty <= 10
      ? `Limited stock · ${qty} available`
      : "In stock";

  const button = qty <= 0
    ? `<button class="drs-detail-action" disabled>
         OUT OF STOCK
       </button>`
    : restricted
      ? `<button class="drs-detail-action" disabled>
         ASK PHARMACIST
         </button>`
      : baby
        ? `<button class="drs-detail-action"
             data-detail-baby="${esc(getId(m))}">
             ENQUIRE ON WHATSAPP
           </button>`
        : `<button class="drs-detail-action"
             data-detail-add="${esc(getId(m))}">
             ADD TO CART
           </button>`;

  content.innerHTML = `
    <div class="drs-detail-layout">
      <div class="drs-detail-image">
        ${image}
      </div>

      <div>
        <div class="drs-detail-brand">
          ${esc(brand || "DRS PHARMACY")}
        </div>

        <h1 class="drs-detail-title">
          ${esc(name)}
        </h1>

        <p class="drs-detail-generic">
          ${esc(generic || "Product information as recorded in DRS catalogue")}
        </p>

        <div class="drs-detail-price">
          ${money(price)}
        </div>

        ${mrp > price && mrp > 0 ? `
          <p>
            <del>${money(mrp)}</del>
            <span class="drs-discount">${discount}% OFF</span>
          </p>
        ` : ""}

        <div class="drs-detail-stock">
          ${esc(stockText)}
        </div>

        <div class="drs-detail-info">
          ${detailRow("Brand / Manufacturer", brand)}
          ${detailRow("Pack Size", pack)}
          ${detailRow("Category", baby ? "Baby Care" : "Medicine")}
          ${detailRow("Subcategory", m.subcategory)}
          ${detailRow("Drug Schedule", baby ? "" : schedule)}
          ${detailRow("Product ID", getId(m))}
        </div>

      

        ${button}

        <div class="drs-detail-disclaimer">
          Product availability and final order confirmation
          are subject to DRS Pharmacy verification.
        </div>
      </div>
    </div>
  `;

  overlay.classList.add("open");
  document.body.style.overflow = "hidden";
}

function detailRow(label, value) {
  if (value === undefined || value === null ||
      String(value).trim() === "") return "";

  return `
    <div class="drs-detail-info-row">
      <span>${esc(label)}</span>
      <strong>${esc(value)}</strong>
    </div>
  `;
}

function closeProductDetail() {
  const overlay = el("drsProductDetail");
  if (overlay) overlay.classList.remove("open");

  document.body.style.overflow = "";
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

  const filtered = medicines.filter(m =>
    getSearchText(m).includes(search)
  );

  if (countElement) {
    countElement.textContent =
      filtered.length + " medicines available in catalogue";
  }

  if (!filtered.length) {
    container.innerHTML = `
      <div class="empty" style="padding:30px;text-align:center">
        No matching medicines found.
        Please contact DRS Pharmacy.
      </div>
    `;
    return;
  }

  const categoryOrder = [
    "Bacterial Infections",
    "Cough & Cold",
    "Fever",
    "Diabetes",
    "Digestion",
    "Pain Relief",
    "Muscle Spasm",
    "Heart & Blood Pressure",
    "Vitamins & Supplements",
    "Skin Care",
    "Eye & Ear Care",
    "Respiratory Care",
    "Allergy Care",
    "Women's Health",
    "Dandruff & Hair Care",
    "Other Medicines"
  ];

  const groups = {};

  filtered.forEach(m => {
    const category = getMedicineCategory(m);

    if (!groups[category]) {
      groups[category] = [];
    }

    groups[category].push(m);
  });

  const categories = [
    ...categoryOrder.filter(c => groups[c]),
    ...Object.keys(groups).filter(
      c => !categoryOrder.includes(c)
    )
  ];

  container.innerHTML = categories.map(category => `
    <section class="drs-netmeds-section">

      <div class="drs-netmeds-heading">
        <h2>${esc(category)}</h2>
        <span>${groups[category].length} products</span>
      </div>

      <div class="drs-horizontal-products">
        ${groups[category].map(productCard).join("")}
      </div>

    </section>
  `).join("");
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
    <article class="product drs-product-card"
  data-baby-detail="${esc(getId(m))}"
  style="cursor:pointer">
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
        " Baby Care products received from DRS.";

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
  /* DRS PRODUCT DETAIL CLICK EVENTS */

  document.addEventListener("click", e => {

    const add = e.target.closest("[data-detail-add]");

    if (add) {
      const productId = add.dataset.detailAdd;
      closeProductDetail();
      addToCart(productId);
      return;
    }

    const babyEnquiryButton =
      e.target.closest("[data-detail-baby]");

    if (babyEnquiryButton) {
      const product = babyProducts.find(
        m => getId(m) === babyEnquiryButton.dataset.detailBaby
      );

      if (product) {
        closeProductDetail();
        babyEnquiry(getName(product));
      }
      return;
    }

    if (e.target.closest("button")) return;

    const medicineCard =
      e.target.closest("[data-product-detail]");

    if (medicineCard) {
      openProductDetail(
        medicineCard.dataset.productDetail
      );
      return;
    }

    const babyCard =
      e.target.closest("[data-baby-detail]");

    if (babyCard) {
      openProductDetail(
        babyCard.dataset.babyDetail,
        true
      );
    }

  });

}

/* =====================================================
   INITIALISE
===================================================== */

function initialiseOnlineDRS() {
  setupEvents();
  setupProductDetail();
  renderCart();
  loadMedicines();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialiseOnlineDRS);
} else {
  initialiseOnlineDRS();
}
