
"use strict";

/* DRS PHARMACY CONFIGURATION */
const PHONE = "919660073709";

const MEDICINE_API =
  "https://drs-pharmacy-test.drspharmacyjodhpur.workers.dev/api/public/medicines";

let medicines = [];
let babyProducts = [];
let cart = {};
let expandedSchedules = new Set();
let selectedBabyCategory = "";

const el = id => document.getElementById(id);

const SCHEDULES = [
  {key:"OTC",title:"OTC · Non-prescription",description:"Non-prescription products, where correctly classified."},
  {key:"G",title:"Schedule G",description:"Medical supervision and applicable label warnings."},
  {key:"H",title:"Schedule H",description:"Prescription medicines. Valid prescription verification required."},
  {key:"H1",title:"Schedule H1",description:"Additional prescription and record controls apply."},
  {key:"X",title:"Schedule X",description:"Restricted medicines subject to applicable legal controls."},
  {key:"OTHER",title:"Schedule not recorded",description:"Schedule information is not available. Verify before dispensing."}
];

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

function isBabyProduct(m) {
  return String(m.product_type || "").toUpperCase() === "BABY_CARE" ||
         String(m.category || "").toUpperCase() === "BABY_CARE";
}

function getSchedule(m) {
  let raw = String(
    m.drug_schedule ?? m.schedule ?? m.schedule_type ?? ""
  ).trim().toUpperCase();

  raw = raw.replace(/^SCHEDULE\s*/, "").replace(/\s+/g, "");

  if (["OTC","NON-PRESCRIPTION","NONPRESCRIPTION"].includes(raw)) return "OTC";
  if (["G","H","H1","X"].includes(raw)) return raw;

  return "OTHER";
}

/* PRODUCT VISUALS */

function productVisual(m, baby = false) {
  const name = String(m.name || m.product_name || "").toLowerCase();
  const category = String(m.subcategory || m.category || "").toLowerCase();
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
  const url = m.image_url || m.image || m.photo_url || m.product_image || "";
  const emoji = productVisual(m, baby);
  const title = m.name || m.product_name || "Product";

  if (url) {
    return `
      <div class="product-art">
        <span class="product-tag">${baby ? "BABY CARE" : "DRS PHARMACY"}</span>
        <img src="${esc(url)}" alt="${esc(title)}"
          onerror="this.style.display='none';this.nextElementSibling.style.display='block'">
        <span class="product-emoji" style="display:none">${emoji}</span>
      </div>`;
  }

  return `
    <div class="product-art">
      <span class="product-tag">${baby ? "BABY CARE" : "DRS PHARMACY"}</span>
      <span class="product-emoji">${emoji}</span>
    </div>`;
}

/* MEDICINE CARDS */

function productCard(m) {
  const id = String(m.id ?? "");
  const name = esc(m.name || "Medicine");
  const generic = esc(m.generic_name || m.manufacturer || "");
  const price = Number(m.selling_price || 0);
  const qty = Number(m.quantity || 0);
  const schedule = getSchedule(m);

  const restricted =
    Boolean(Number(m.requires_prescription)) ||
    ["G","H","H1","X","OTHER"].includes(schedule);

  let button = "";

  if (qty <= 0) {
    button = `<button class="add-btn" disabled>OUT OF STOCK</button>`;
  } else if (restricted) {
    button = `<button class="add-btn" disabled>PHARMACIST VERIFICATION REQUIRED</button>`;
  } else {
    button = `
      <button class="add-btn" type="button" data-add-id="${esc(id)}">
        ADD TO CART +
      </button>`;
  }

  return `
    <article class="product">
      ${productImage(m)}
      <h3>${name}</h3>
      <p class="generic">${generic}</p>
      <div class="product-price">${money(price)}</div>
      <p class="stock-label">
        ${qty > 0 ? "Available stock: " + qty : "Currently unavailable"}
      </p>
      ${button}
    </article>`;
}

/* MEDICINE SCHEDULE ACCORDION */

function toggleSchedule(key) {
  if (expandedSchedules.has(key)) {
    expandedSchedules.delete(key);
  } else {
    expandedSchedules.add(key);
  }

  renderMedicines();
}

function renderMedicines() {
  const search = el("search").value.trim().toLowerCase();
  const container = el("scheduleContainer");

  const filtered = medicines.filter(m => {
    const text = [
      m.name,
      m.generic_name,
      m.manufacturer,
      m.batch_no,
      m.drug_schedule,
      m.category,
      m.subcategory,
      m.pack
    ].join(" ").toLowerCase();

    return text.includes(search);
  });

  el("medicineCount").textContent =
    filtered.length + " medicines found";

  if (!filtered.length) {
    container.innerHTML =
      '<div class="empty">No matching medicines found. Please contact DRS Pharmacy.</div>';
    return;
  }

  if (search) {
    SCHEDULES.forEach(s => {
      const has = filtered.some(m => getSchedule(m) === s.key);

      if (has) expandedSchedules.add(s.key);
      else expandedSchedules.delete(s.key);
    });
  }

  container.innerHTML = SCHEDULES.map(s => {
    const items = filtered.filter(m => getSchedule(m) === s.key);

    if (!items.length) return "";

    const isOpen = expandedSchedules.has(s.key);

    return `
      <section class="schedule-section">
        <button type="button"
          class="schedule-toggle ${isOpen ? "active" : ""}"
          data-schedule="${s.key}"
          aria-expanded="${isOpen}">
          <span>
            <strong>${s.title}</strong>
            <small>${items.length} products · ${s.description}</small>
          </span>
          <span class="arrow">⌄</span>
        </button>

        ${isOpen ? `
          <div class="schedule-content">
            <div class="product-grid">
              ${items.map(productCard).join("")}
            </div>
          </div>` : ""}
      </section>`;
  }).join("");
}

/* BABY CARE */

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
    name + ". Please share availability and price.";

  window.open(
    "https://wa.me/" + PHONE + "?text=" + encodeURIComponent(message),
    "_blank"
  );
}

function babyProductCard(m) {
  const name = esc(m.name || m.product_name || "Baby Care Product");
  const brand = esc(m.brand || m.manufacturer || "");
  const pack = esc(m.pack_size || m.pack || "");
  const qty = Number(m.quantity ?? m.stock_quantity ?? 0);

  return `
    <article class="product">
      ${productImage(m, true)}
      <h3>${name}</h3>
      <p class="generic">${brand} ${pack}</p>
      <div class="product-price">${money(m.selling_price)}</div>
      <p class="stock-label">
        ${qty > 0 ? "Available stock: " + qty : "Currently unavailable"}
      </p>
      <button class="add-btn" type="button"
        data-baby-enquiry="${name}">
        ENQUIRE ON WHATSAPP →
      </button>
    </article>`;
}

function renderBabyCare() {
  const grid = el("babyCategoryGrid");
  const area = el("babyProductArea");

  const categories = [...new Set(
    babyProducts.map(m =>
      String(m.subcategory || m.category || "Other").trim()
    )
  )].filter(Boolean);

  if (!babyProducts.length) {
    grid.innerHTML = "";
    area.innerHTML =
      '<div class="empty">No Baby Care products currently listed.</div>';
    return;
  }

  if (!selectedBabyCategory ||
      !categories.includes(selectedBabyCategory)) {
    selectedBabyCategory = categories[0];
  }

  grid.innerHTML = categories.map(category => {
    const count = babyProducts.filter(m =>
      String(m.subcategory || m.category || "Other").trim() === category
    ).length;

    return `
      <div class="baby-item ${selectedBabyCategory === category ? "active" : ""}">
        <div class="emoji">${babyIcon(category)}</div>
        <strong>${esc(category.toUpperCase())}</strong>
        <small>${count} products</small>
        <button type="button"
          data-baby-category="${esc(category)}">EXPLORE</button>
      </div>`;
  }).join("");

  renderBabyProducts();
}

function renderBabyProducts() {
  const area = el("babyProductArea");

  const items = babyProducts.filter(m =>
    String(m.subcategory || m.category || "Other").trim() === selectedBabyCategory
  );

  area.innerHTML = `
    <h3 style="font-family:Georgia,serif;font-weight:normal;color:var(--navy);margin-bottom:17px">
      ${esc(selectedBabyCategory)}
    </h3>
    <div class="product-grid">
      ${items.length
        ? items.map(babyProductCard).join("")
        : '<div class="empty">No products in this category.</div>'}
    </div>`;
}

/* LOAD MEDICINES FROM WORKER API */

async function loadMedicines() {
  const notice = el("catalogueNotice");
  const container = el("scheduleContainer");

  notice.textContent = "Connecting to DRS Pharmacy stock...";

  try {
    const response = await fetch(MEDICINE_API, {
      method: "GET",
      headers: {"Accept":"application/json"}
    });

    if (!response.ok) {
      throw new Error("Medicine API returned " + response.status);
    }

    const data = await response.json();

    const all = Array.isArray(data)
      ? data
      : (data.items || data.medicines || data.data || []);

    medicines = all.filter(m =>
      m && !isBabyProduct(m) && m.id !== undefined
    );

    babyProducts = Array.isArray(data.babyCare)
      ? data.babyCare.filter(m => m && m.id !== undefined)
      : all.filter(m => m && isBabyProduct(m));

    notice.textContent =
      medicines.length + " medicines and " +
      babyProducts.length + " Baby Care products received from DRS database.";

    renderMedicines();
    renderBabyCare();

  } catch (error) {
    medicines = [];
    babyProducts = [];

    notice.textContent =
      "Unable to load medicines. Please check API connection.";

    el("medicineCount").textContent = "Catalogue unavailable";

    container.innerHTML = `
      <div class="empty">
        <strong>Medicine catalogue could not load.</strong><br>
        Error: ${esc(error.message)}<br>
        Please check the Worker API CORS settings.
      </div>`;

    renderBabyCare();
    console.error("DRS Medicine API Error:", error);
  }
}

/* CART */

function addToCart(id) {
  const m = medicines.find(x => String(x.id) === String(id));

  if (!m) return;

  const schedule = getSchedule(m);

  if (Boolean(Number(m.requires_prescription)) ||
      ["G","H","H1","X","OTHER"].includes(schedule)) {
    alert("This medicine requires pharmacist verification. Please contact DRS Pharmacy.");
    return;
  }

  const available = Number(m.quantity || 0);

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
  const m = medicines.find(x => String(x.id) === String(id));

  if (!m) return;

  cart[id] = (cart[id] || 0) + delta;

  if (cart[id] <= 0) {
    delete cart[id];
  } else if (cart[id] > Number(m.quantity || 0)) {
    cart[id] = Number(m.quantity || 0);
    alert("Available stock limit reached.");
  }

  renderCart();
}

function renderCart() {
  const box = el("cartItems");
  box.innerHTML = "";

  let total = 0;
  let count = 0;

  Object.keys(cart).forEach(id => {
    const m = medicines.find(x => String(x.id) === String(id));

    if (!m) return;

    const qty = cart[id];
    const price = Number(m.selling_price || 0);

    total += qty * price;
    count += qty;

    const row = document.createElement("div");
    row.className = "cart-row";

    const info = document.createElement("div");
    info.textContent = m.name + " · " + money(price);

    const controls = document.createElement("div");
    controls.className = "qty";

    const minus = document.createElement("button");
    minus.type = "button";
    minus.textContent = "−";
    minus.addEventListener("click", () => changeQty(id, -1));

    const number = document.createElement("strong");
    number.textContent = qty;

    const plus = document.createElement("button");
    plus.type = "button";
    plus.textContent = "+";
    plus.addEventListener("click", () => changeQty(id, 1));

    controls.append(minus, number, plus);
    row.append(info, controls);
    box.append(row);
  });

  if (!count) {
    box.innerHTML =
      '<p class="small">Your cart is empty. Explore medicines to get started.</p>';
  }

  el("cartCount").textContent = count;
  el("cartTotal").textContent = total.toFixed(2);
}

function openCart() {
  el("drawer").classList.add("open");
  el("overlay").classList.add("open");
}

function closeCart() {
  el("drawer").classList.remove("open");
  el("overlay").classList.remove("open");
}

/* ORDER REQUEST */

function submitOrder(e) {
  e.preventDefault();

  if (!Object.keys(cart).length) {
    alert("Please add medicines first.");
    return;
  }

  const name = el("customerName").value.trim();
  const phone = el("customerPhone").value.trim();
  const address = el("customerAddress").value.trim();

  if (!/^[0-9]{10}$/.test(phone)) {
    alert("Enter a valid 10-digit mobile number.");
    return;
  }

  const lines = Object.keys(cart).map(id => {
    const m = medicines.find(x => String(x.id) === String(id));

    return m
      ? m.name + " x " + cart[id] + " = " +
        money(Number(m.selling_price || 0) * cart[id])
      : "";
  }).filter(Boolean).join("\n");

  const message =
    "Hello DRS Pharmacy, I want to request these medicines:\n" +
    lines +
    "\nName: " + name +
    "\nMobile: " + phone +
    "\nAddress: " + address;

  window.open(
    "https://wa.me/" + PHONE + "?text=" + encodeURIComponent(message),
    "_blank"
  );
}

/* PRESCRIPTION ASSISTANCE */

function setupPrescription() {
  const fileInput = el("prescriptionFile");

  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];

    if (!file) {
      el("fileName").textContent = "No file selected";
      return;
    }

    if (!["image/jpeg","image/png","application/pdf"].includes(file.type) ||
        file.size > 5 * 1024 * 1024) {
      alert("Select JPG, PNG or PDF up to 5 MB.");
      fileInput.value = "";
      el("fileName").textContent = "No file selected";
      return;
    }

    el("fileName").textContent =
      "Selected: " + file.name + " · Attach manually in WhatsApp";
  });

  el("sendPrescriptionBtn").addEventListener("click", () => {
    const patient = el("patientName").value.trim();
    const mobile = el("patientMobile").value.trim();

    if (!patient || !/^[0-9]{10}$/.test(mobile) || !fileInput.files[0]) {
      alert("Enter patient name, valid mobile number and select a file.");
      return;
    }

    const message =
      "Hello DRS Pharmacy,\nPatient: " + patient +
      "\nMobile: " + mobile +
      "\nI will attach my prescription file in this chat.";

    window.location.href =
      "https://wa.me/" + PHONE + "?text=" + encodeURIComponent(message);
  });
}

/* EVENT HANDLERS */

function setupEvents() {
  el("search").addEventListener("input", () => {
    if (!el("search").value.trim()) {
      expandedSchedules.clear();
    }

    renderMedicines();
  });

  el("scheduleContainer").addEventListener("click", e => {
    const scheduleButton = e.target.closest("[data-schedule]");

    if (scheduleButton) {
      toggleSchedule(scheduleButton.dataset.schedule);
      return;
    }

    const addButton = e.target.closest("[data-add-id]");

    if (addButton) {
      addToCart(addButton.dataset.addId);
    }
  });

  el("babyCategoryGrid").addEventListener("click", e => {
    const button = e.target.closest("[data-baby-category]");

    if (!button) return;

    selectedBabyCategory = button.dataset.babyCategory;
    renderBabyCare();
  });

  el("babyProductArea").addEventListener("click", e => {
    const button = e.target.closest("[data-baby-enquiry]");

    if (button) {
      babyEnquiry(button.dataset.babyEnquiry);
    }
  });

  el("openCartBtn").addEventListener("click", openCart);
  el("closeCartBtn").addEventListener("click", closeCart);
  el("overlay").addEventListener("click", closeCart);
  el("orderForm").addEventListener("submit", submitOrder);

  setupPrescription();
}

/* INITIALISE */

document.addEventListener("DOMContentLoaded", () => {
  setupEvents();
  renderCart();
  loadMedicines();
});
