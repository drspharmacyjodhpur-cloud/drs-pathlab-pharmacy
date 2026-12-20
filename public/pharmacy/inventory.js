
"use strict";

const $ = (id) => document.getElementById(id);

let inventoryItems = [];

function money(value) {
  return Number(value || 0).toFixed(2);
}

async function api(path) {
  const response = await fetch(path, {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store"
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Unable to load inventory");
  }

  return data;
}

function showStatus(message, error = false) {
  const el = $("status");
  if (!el) return;

  el.textContent = message;
  el.style.color = error ? "#c62828" : "#087443";
}

function renderInventory(items) {
  const tbody = $("inventoryRows");
  if (!tbody) return;

  tbody.replaceChildren();

  if (!items.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 9;
    td.textContent = "No inventory records found.";
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  items.forEach(item => {
    const tr = document.createElement("tr");

    const values = [
      item.name,
      item.generic_name,
      item.manufacturer,
      item.batch_no,
      item.expiry,
      item.quantity,
      "₹" + money(item.purchase_price),
      "₹" + money(item.selling_price),
      Number(item.quantity) <= Number(item.reorder_level)
        ? "LOW STOCK"
        : "IN STOCK"
    ];

    values.forEach(value => {
      const td = document.createElement("td");
      td.textContent = String(value ?? "-");
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
}

function updateSummary(items) {
  const total = items.length;

  const units = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0), 0
  );

  const low = items.filter(
    item => Number(item.quantity || 0) <=
            Number(item.reorder_level || 0)
  ).length;

  const expired = items.filter(
    item => item.expiry && item.expiry < new Date().toISOString().slice(0, 10)
  ).length;

  if ($("totalProducts")) $("totalProducts").textContent = total;
  if ($("totalUnits")) $("totalUnits").textContent = units;
  if ($("lowStock")) $("lowStock").textContent = low;
  if ($("expiredStock")) $("expiredStock").textContent = expired;
}

async function loadInventory() {
  try {
    showStatus("Loading inventory...");

    const query = $("inventorySearch")?.value.trim() || "";
    const data = await api(
      "/api/medicines?q=" + encodeURIComponent(query)
    );

    inventoryItems = data.items || [];

    renderInventory(inventoryItems);
    updateSummary(inventoryItems);

    showStatus("Inventory loaded successfully.");

  } catch (error) {
    showStatus(error.message, true);
  }
}

function exportInventoryCSV() {
  if (!inventoryItems.length) {
    showStatus("No inventory data to export.", true);
    return;
  }

  const columns = [
    "name",
    "generic_name",
    "manufacturer",
    "batch_no",
    "expiry",
    "quantity",
    "purchase_price",
    "selling_price",
    "gst_rate",
    "reorder_level"
  ];

  const escapeCSV = value =>
    '"' + String(value ?? "").replace(/"/g, '""') + '"';

  const lines = [
    columns.join(","),
    ...inventoryItems.map(item =>
      columns.map(key => escapeCSV(item[key])).join(",")
    )
  ];

  const blob = new Blob(
    ["\uFEFF" + lines.join("\r\n")],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "DRS-Pharmacy-Inventory.csv";
  link.click();

  URL.revokeObjectURL(url);
}

function initInventory() {
  if (!$("inventoryRows")) return;

  $("refreshInventory")?.addEventListener("click", loadInventory);

  $("inventorySearch")?.addEventListener("input", () => {
    loadInventory();
  });

  $("exportInventory")?.addEventListener(
    "click",
    exportInventoryCSV
  );

  loadInventory();
}

document.addEventListener("DOMContentLoaded", initInventory);

