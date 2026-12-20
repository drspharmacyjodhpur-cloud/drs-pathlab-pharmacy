
"use strict";

const API = "";

const $ = (id) => document.getElementById(id);

let medicines = [];
let suppliers = [];

function money(value) {
  return Number(value || 0).toFixed(2);
}

async function api(path, options = {}) {
  const response = await fetch(API + path, {
    credentials: "same-origin",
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

function setStatus(message, error = false) {
  const el = $("status");
  el.textContent = message;
  el.style.color = error ? "#c62828" : "#087443";
}

function makeInput(type, value = "", placeholder = "") {
  const input = document.createElement("input");
  input.type = type;
  input.value = value;
  input.placeholder = placeholder;
  if (type === "number") {
    input.min = "0";
    input.step = "any";
  }
  return input;
}

function addCell(row, element) {
  const td = document.createElement("td");
  td.appendChild(element);
  row.appendChild(td);
}

function addTextCell(row, value) {
  const td = document.createElement("td");
  td.textContent = value || "-";
  row.appendChild(td);
}

function addMedicineRow() {
  const row = document.createElement("tr");

  const select = document.createElement("select");
  select.required = true;
  select.innerHTML = '<option value="">Select medicine</option>';

  medicines.forEach(m => {
    const option = document.createElement("option");
    option.value = m.id;
    option.textContent = `${m.name} | ${m.batch_no}`;
    select.appendChild(option);
  });

  const generic = makeInput("text");
  const manufacturer = makeInput("text");
  const batch = makeInput("text");
  const expiry = makeInput("date");
  const pack = makeInput("text", "", "N/A");
  const qty = makeInput("number", "1");
  const free = makeInput("number", "0");
  const hsn = makeInput("text");
  const gst = makeInput("number", "0");
  const purchase = makeInput("number", "0");
  const mrp = makeInput("number", "0");
  const selling = makeInput("number", "0");

  [generic, manufacturer, batch, expiry, hsn].forEach(x => {
    x.readOnly = true;
  });

  // Current database/API does not yet store free quantity separately.
  free.disabled = true;
  free.title = "Free quantity support will be enabled after the Worker API update.";

  // MRP is not a separate field in the current database.
  mrp.disabled = true;
  mrp.title = "MRP field requires a database update.";

  [qty, gst, purchase, selling].forEach(x => {
    x.addEventListener("input", calculateTotal);
  });

  select.addEventListener("change", () => {
    const m = medicines.find(x => x.id === select.value);
    if (!m) return;

    generic.value = m.generic_name || "";
    manufacturer.value = m.manufacturer || "";
    batch.value = m.batch_no || "";
    expiry.value = m.expiry || "";
    hsn.value = m.hsn || "";
    gst.value = m.gst_rate || 0;
    purchase.value = m.purchase_price || 0;
    selling.value = m.selling_price || 0;

    calculateTotal();
  });

  addCell(row, select);
  addCell(row, generic);
  addCell(row, manufacturer);
  addCell(row, batch);
  addCell(row, expiry);
  addCell(row, pack);
  addCell(row, qty);
  addCell(row, free);
  addCell(row, hsn);
  addCell(row, gst);
  addCell(row, purchase);
  addCell(row, mrp);
  addCell(row, selling);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = "✕";
  remove.className = "remove-btn";
  remove.addEventListener("click", () => {
    row.remove();
    calculateTotal();
  });

  addCell(row, remove);
  $("medicineRows").appendChild(row);
  calculateTotal();
}

function getRows() {
  return Array.from($("medicineRows").querySelectorAll("tr"));
}

function calculateTotal() {
  let total = 0;
  let quantity = 0;
  let count = 0;

  getRows().forEach(row => {
    const cells = row.querySelectorAll("td");
    if (!cells.length) return;

    const inputs = row.querySelectorAll("input");
    const select = row.querySelector("select");

    const qty = Number(inputs[5]?.value || 0);
    const price = Number(inputs[9]?.value || 0);
    const gst = Number(inputs[8]?.value || 0);

    if (select?.value) count++;
    quantity += qty;
    total += qty * price * (1 + gst / 100);
  });

  $("totalItems").textContent = count;
  $("totalQty").textContent = quantity;
  $("totalAmount").textContent = money(total);
}

async function loadSuppliers() {
  const data = await api("/api/suppliers");
  suppliers = data.items || [];

  $("supplier").innerHTML =
    '<option value="">Select Supplier (Optional)</option>';

  suppliers.forEach(s => {
    const option = document.createElement("option");
    option.value = s.id;
    option.textContent = s.name;
    $("supplier").appendChild(option);
  });
}

async function loadMedicines() {
  const data = await api("/api/medicines");
  medicines = data.items || [];

  if (!medicines.length) {
    setStatus("पहले Medicines section में medicine और batch जोड़ें।", true);
    return;
  }

  if (!$("medicineRows").children.length) {
    addMedicineRow();
  }
}

async function loadStock() {
  const search = $("stockSearch").value.trim();
  const data = await api(
    "/api/medicines?q=" + encodeURIComponent(search)
  );

  const rows = $("stockRows");
  rows.replaceChildren();

  const items = data.items || [];

  if (!items.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.textContent = "No stock records found.";
    tr.appendChild(td);
    rows.appendChild(tr);
    return;
  }

  items.forEach(m => {
    const tr = document.createElement("tr");

    [
      m.name,
      m.batch_no,
      m.expiry,
      m.quantity,
      "₹" + money(m.purchase_price),
      "₹" + money(m.selling_price)
    ].forEach(value => addTextCell(tr, String(value ?? "")));

    rows.appendChild(tr);
  });
}

async function savePurchase(event) {
  event.preventDefault();
  setStatus("");

  const rows = getRows();

  if (!rows.length) {
    setStatus("कम से कम एक medicine जोड़ें।", true);
    return;
  }

  const items = [];

  for (const row of rows) {
    const select = row.querySelector("select");
    const inputs = row.querySelectorAll("input");

    const medicineId = select.value;
    const quantity = Number(inputs[5].value);
    const purchasePrice = Number(inputs[9].value);
    const gstRate = Number(inputs[8].value);

    if (!medicineId || quantity <= 0 ||
        purchasePrice < 0 || gstRate < 0 || gstRate > 100) {
      setStatus("Medicine, quantity, price और GST जाँचें।", true);
      return;
    }

    items.push({
      medicine_id: medicineId,
      quantity,
      purchase_price: purchasePrice,
      gst_rate: gstRate
    });
  }

  const invoiceNo = $("invoiceNo").value.trim();
  const purchaseDate = $("purchaseDate").value;

  if (!invoiceNo || !purchaseDate) {
    setStatus("Invoice number और purchase date आवश्यक हैं।", true);
    return;
  }

  const payload = {
    supplier_id: $("supplier").value || null,
    invoice_no: invoiceNo,
    purchase_date: purchaseDate,
    notes: $("notes").value.trim(),
    items
  };

  const button = $("savePurchase");
  button.disabled = true;
  button.textContent = "Saving Purchase...";

  try {
    const result = await api("/api/purchases", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    setStatus(
      "Purchase saved successfully. Stock updated. Total: ₹" +
      money(result.total)
    );

    $("purchaseForm").reset();
    $("medicineRows").replaceChildren();
    $("purchaseDate").value = new Date().toISOString().slice(0, 10);

    await loadMedicines();
    await loadStock();

  } catch (error) {
    setStatus(error.message, true);
  } finally {
    button.disabled = false;
    button.textContent = "SAVE PURCHASE & UPDATE STOCK";
  }
}

async function initPurchase() {
  $("purchaseDate").value = new Date().toISOString().slice(0, 10);

  $("addRow").addEventListener("click", addMedicineRow);
  $("purchaseForm").addEventListener("submit", savePurchase);
  $("refreshStock").addEventListener("click", loadStock);

  $("stockSearch").addEventListener("input", () => {
    loadStock().catch(e => setStatus(e.message, true));
  });

  try {
    await Promise.all([loadSuppliers(), loadMedicines()]);
    await loadStock();
  } catch (error) {
    setStatus(error.message, true);
  }
}

document.addEventListener("DOMContentLoaded", initPurchase);

