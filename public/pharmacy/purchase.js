
"use strict";

const $ = id => document.getElementById(id);

let suppliers = [];
let medicineCatalogue = [];
let medicineOptions = [];
let stockSearchTimer = null;

const money = value => Number(value || 0).toFixed(2);

function status(message, error = false) {
  const el = $("status");
  el.textContent = message;
  el.style.color = error ? "#c62828" : "#087443";
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Server request failed");
  }

  return data;
}

// =====================================
// MEDICINE DATABASE CATALOGUE
// =====================================

function createMedicineDatalist() {
  let list = $("medicineCatalogue");

  if (!list) {
    list = document.createElement("datalist");
    list.id = "medicineCatalogue";
    document.body.appendChild(list);
  }

  return list;
}

function medicineLabel(m) {
  return [
    m.name || "",
    "Batch: " + (m.batch_no || "-"),
    "Expiry: " + (m.expiry || "-"),
    "Stock: " + (m.quantity ?? 0)
  ].join(" | ");
}

function renderMedicineSuggestions(search = "") {
  const list = createMedicineDatalist();
  const q = search.trim().toLowerCase();

  list.replaceChildren();
  medicineOptions = [];

  medicineCatalogue.forEach(m => {
    const searchable = [
      m.name,
      m.generic_name,
      m.manufacturer,
      m.batch_no,
      m.barcode
    ].join(" ").toLowerCase();

    if (q && !searchable.includes(q)) return;

    const label = medicineLabel(m);
    const option = document.createElement("option");

    option.value = label;
    list.appendChild(option);

    medicineOptions.push({
      label,
      medicine: m
    });
  });
}

async function loadMedicineCatalogue() {
  status("Loading complete medicine database...");

  const data = await api("/api/medicines");

  medicineCatalogue = Array.isArray(data.items)
    ? data.items
    : [];

  renderMedicineSuggestions();

  status(
    medicineCatalogue.length +
    " medicine batches loaded from database."
  );
}

function fillMedicineDetails(input, medicine) {
  const row = input.closest("tr");

  if (!row || !medicine) return;

  const values = {
    name: medicine.name,
    generic_name: medicine.generic_name,
    manufacturer: medicine.manufacturer,
    batch_no: medicine.batch_no,
    expiry: medicine.expiry,
    pack: medicine.pack,
    hsn: medicine.hsn,
    gst_rate: medicine.gst_rate,
    purchase_price: medicine.purchase_price,
    mrp: medicine.mrp,
    selling_price: medicine.selling_price
  };

  Object.entries(values).forEach(([key, value]) => {
    const field = row.querySelector(
      '[data-field="' + key + '"]'
    );

    if (field && value !== null && value !== undefined) {
      field.value = value;
    }
  });

  const qty = row.querySelector('[data-field="quantity"]');

  if (qty && !qty.value) qty.value = "1";

  const free = row.querySelector('[data-field="free_quantity"]');

  if (free && !free.value) free.value = "0";

  calculateTotal();

  status(
    "Medicine selected: " + medicine.name +
    " | Batch: " + medicine.batch_no
  );
}

function handleMedicineSelection(input) {
  const value = input.value.trim();

  let match = medicineOptions.find(
    x => x.label === value
  );

  if (!match) {
    const exact = medicineCatalogue.filter(
      m => String(m.name || "").toLowerCase() ===
           value.toLowerCase()
    );

    if (exact.length === 1) {
      match = { medicine: exact[0] };
    }
  }

  if (match) {
    fillMedicineDetails(input, match.medicine);
  }
}

// =====================================
// INPUT HELPERS
// =====================================

function makeInput(type, placeholder, value = "") {
  const input = document.createElement("input");

  input.type = type;
  input.placeholder = placeholder;
  input.value = value;

  if (type === "number") {
    input.min = "0";
    input.step = "any";
  }

  input.addEventListener("input", calculateTotal);

  return input;
}

function addCell(row, element) {
  const td = document.createElement("td");
  td.appendChild(element);
  row.appendChild(td);
}

// =====================================
// ADD PURCHASE MEDICINE ROW
// =====================================

function addMedicineRow() {
  const row = document.createElement("tr");

  const fields = [
    ["name", "text", "Search medicine name", ""],
    ["generic_name", "text", "Generic name", ""],
    ["manufacturer", "text", "Manufacturer", ""],
    ["batch_no", "text", "Batch number", ""],
    ["expiry", "date", "", ""],
    ["pack", "text", "10 tablets", ""],
    ["quantity", "number", "1", "1"],
    ["free_quantity", "number", "0", "0"],
    ["hsn", "text", "HSN", ""],
    ["gst_rate", "number", "0", "0"],
    ["purchase_price", "number", "0", ""],
    ["mrp", "number", "0", ""],
    ["selling_price", "number", "0", ""]
  ];

  fields.forEach(([key, type, placeholder, defaultValue]) => {
    const input = makeInput(
      type,
      placeholder,
      defaultValue
    );

    input.dataset.field = key;

    if (key === "name") {
      input.setAttribute("list", "medicineCatalogue");
      input.autocomplete = "off";

      input.addEventListener("input", () => {
        renderMedicineSuggestions(input.value);
      });

      input.addEventListener("change", () => {
        handleMedicineSelection(input);
      });

      input.addEventListener("blur", () => {
        handleMedicineSelection(input);
      });
    }

    if (
      key === "name" ||
      key === "batch_no" ||
      key === "expiry" ||
      key === "quantity" ||
      key === "purchase_price" ||
      key === "selling_price"
    ) {
      input.required = true;
    }

    if (key === "gst_rate") {
      input.max = "100";
    }

    addCell(row, input);
  });

  const remove = document.createElement("button");

  remove.type = "button";
  remove.textContent = "Remove";
  remove.className = "remove-btn";

  remove.addEventListener("click", () => {
    row.remove();
    calculateTotal();
  });

  addCell(row, remove);

  $("medicineRows").appendChild(row);

  calculateTotal();
}

// =====================================
// GET ROW DATA
// =====================================

function getRowData(row) {
  const data = {};

  row.querySelectorAll("[data-field]").forEach(input => {
    data[input.dataset.field] =
      input.type === "number"
        ? Number(input.value || 0)
        : input.value.trim();
  });

  return data;
}

// =====================================
// PURCHASE TOTAL
// =====================================

function calculateTotal() {
  const rows = Array.from(
    $("medicineRows").querySelectorAll("tr")
  );

  let total = 0;
  let quantity = 0;
  let count = 0;

  rows.forEach(row => {
    const item = getRowData(row);

    if (item.name) count++;

    quantity +=
      Number(item.quantity || 0) +
      Number(item.free_quantity || 0);

    total +=
      Number(item.quantity || 0) *
      Number(item.purchase_price || 0) *
      (1 + Number(item.gst_rate || 0) / 100);
  });

  $("totalItems").textContent = count;
  $("totalQty").textContent = quantity;
  $("totalAmount").textContent = money(total);
}

// =====================================
// SUPPLIER DATABASE
// =====================================

async function loadSuppliers() {
  const data = await api("/api/suppliers");

  suppliers = data.items || [];

  const select = $("supplier");
  select.replaceChildren();

  const first = document.createElement("option");

  first.value = "";
  first.textContent = "Select Supplier (Optional)";

  select.appendChild(first);

  suppliers.forEach(supplier => {
    const option = document.createElement("option");

    option.value = supplier.id;
    option.textContent = supplier.name;

    select.appendChild(option);
  });
}

async function getSupplierId() {
  const selected = $("supplier").value;

  if (selected) return selected;

  const supplierName = (
    $("supplierName").value.trim() ||
    "DHRUVI HEALTHCARE PVT LTD"
  );

  const existing = suppliers.find(
    s => String(s.name || "").trim().toLowerCase() ===
         supplierName.toLowerCase()
  );

  if (existing) return existing.id;

  const isDhruvi =
    supplierName.toLowerCase() ===
    "dhruvi healthcare pvt ltd";

  const result = await api("/api/suppliers", {
    method: "POST",
    body: JSON.stringify({
      name: supplierName,
      phone: isDhruvi ? "0291-4069227" : "",
      address: isDhruvi
        ? "27 B Heavy Industrial Area, Dairy Jodhpur"
        : ""
    })
  });

  return result.id;
}

// =====================================
// LIVE STOCK TABLE
// =====================================

async function loadStock() {
  const search = $("stockSearch").value.trim();

  const data = await api(
    "/api/medicines?q=" + encodeURIComponent(search)
  );

  const tbody = $("stockRows");

  tbody.replaceChildren();

  const items = data.items || [];

  if (!items.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");

    td.colSpan = 6;
    td.textContent = "No stock records found.";

    tr.appendChild(td);
    tbody.appendChild(tr);

    return;
  }

  items.forEach(item => {
    const tr = document.createElement("tr");

    [
      item.name,
      item.batch_no,
      item.expiry,
      item.quantity,
      "₹" + money(item.purchase_price),
      "₹" + money(item.selling_price)
    ].forEach(value => {
      const td = document.createElement("td");

      td.textContent = String(value ?? "-");

      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
}

// =====================================
// VALIDATE PURCHASE
// =====================================

function validateItem(item) {
  if (!item.name || !item.batch_no || !item.expiry) {
    return "Medicine name, batch and expiry are required.";
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(item.expiry) ||
    !Number.isFinite(
      Date.parse(item.expiry + "T00:00:00Z")
    )
  ) {
    return "Invalid expiry date for " + item.name;
  }

  if (
    !Number.isFinite(item.quantity) ||
    item.quantity <= 0 ||
    !Number.isFinite(item.free_quantity) ||
    item.free_quantity < 0 ||
    !Number.isFinite(item.purchase_price) ||
    item.purchase_price < 0 ||
    !Number.isFinite(item.selling_price) ||
    item.selling_price < 0 ||
    !Number.isFinite(item.mrp) ||
    item.mrp < 0 ||
    !Number.isFinite(item.gst_rate) ||
    item.gst_rate < 0 ||
    item.gst_rate > 100
  ) {
    return "Please check quantity, prices and GST for " + item.name;
  }

  return "";
}

// =====================================
// SAVE PURCHASE AND UPDATE STOCK
// =====================================

async function savePurchase(event) {
  event.preventDefault();

  const rows = Array.from(
    $("medicineRows").querySelectorAll("tr")
  );

  if (!rows.length) {
    status("Please add at least one medicine.", true);
    return;
  }

  // Resolve medicine suggestions before saving.
  rows.forEach(row => {
    const input = row.querySelector('[data-field="name"]');
    if (input) handleMedicineSelection(input);
  });

  const items = rows.map(getRowData);

  for (const item of items) {
    const error = validateItem(item);

    if (error) {
      status(error, true);
      return;
    }
  }

  const invoiceNo = $("invoiceNo").value.trim();
  const purchaseDate = $("purchaseDate").value;

  if (!invoiceNo || !purchaseDate) {
    status("Invoice number and purchase date are required.", true);
    return;
  }

  const button = $("savePurchase");

  button.disabled = true;
  button.textContent = "Saving Purchase...";

  try {
    status("Saving purchase and updating stock...");

    const supplierId = await getSupplierId();

    const payload = {
      supplier_id: supplierId,
      invoice_no: invoiceNo,
      purchase_date: purchaseDate,
      notes: $("notes").value.trim(),
      items
    };

    const result = await api("/api/purchases", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    status(
      "Purchase saved successfully. New batches: " +
      result.newBatches +
      ", Updated batches: " +
      result.updatedBatches +
      ", Total: ₹" +
      money(result.total)
    );

    $("purchaseForm").reset();

    $("medicineRows").replaceChildren();

    $("supplierName").value =
      "DHRUVI HEALTHCARE PVT LTD";

    $("purchaseDate").value =
      new Date().toISOString().slice(0, 10);

    addMedicineRow();

    await Promise.all([
      loadSuppliers(),
      loadMedicineCatalogue(),
      loadStock()
    ]);

  } catch (error) {
    status(error.message, true);

  } finally {
    button.disabled = false;
    button.textContent = "SAVE PURCHASE & UPDATE STOCK";
  }
}

// =====================================
// INITIALIZE PURCHASE SYSTEM
// =====================================

async function initPurchase() {
  $("supplierName").value =
    "DHRUVI HEALTHCARE PVT LTD";

  $("purchaseDate").value =
    new Date().toISOString().slice(0, 10);

  $("addRow").addEventListener("click", addMedicineRow);

  $("purchaseForm").addEventListener(
    "submit",
    savePurchase
  );

  $("refreshStock").addEventListener("click", () => {
    loadStock().catch(error => status(error.message, true));
  });

  $("stockSearch").addEventListener("input", () => {
    clearTimeout(stockSearchTimer);

    stockSearchTimer = setTimeout(() => {
      loadStock().catch(error => status(error.message, true));
    }, 300);
  });

  try {
    await Promise.all([
      loadSuppliers(),
      loadMedicineCatalogue(),
      loadStock()
    ]);

    addMedicineRow();

    status(
      "Purchase system ready. Medicine catalogue loaded."
    );

  } catch (error) {
    status(error.message, true);
  }
}

document.addEventListener(
  "DOMContentLoaded",
  initPurchase
);
