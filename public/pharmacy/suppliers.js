
"use strict";

const $ = (id) => document.getElementById(id);

let suppliers = [];

function supplierStatus(message, error = false) {
  const el = $("status");
  if (!el) return;

  el.textContent = message;
  el.style.color = error ? "#c62828" : "#087443";
}

async function supplierRequest(url, options = {}) {
  const response = await fetch(url, {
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
    throw new Error(data.error || "Request failed");
  }

  return data;
}

function renderSuppliers() {
  const tbody = $("supplierRows");
  if (!tbody) return;

  const search = ($("supplierSearch")?.value || "").toLowerCase();

  const filtered = suppliers.filter(s =>
    [s.name, s.phone, s.gstin, s.address]
      .some(value => String(value || "").toLowerCase().includes(search))
  );

  tbody.replaceChildren();

  if (!filtered.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.textContent = "No suppliers found.";
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  filtered.forEach((supplier, index) => {
    const tr = document.createElement("tr");

    [
      index + 1,
      supplier.name,
      supplier.phone || "-",
      supplier.gstin || "-",
      supplier.address || "-"
    ].forEach(value => {
      const td = document.createElement("td");
      td.textContent = String(value);
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });

  if ($("totalSuppliers")) {
    $("totalSuppliers").textContent = suppliers.length;
  }
}

async function loadSuppliers() {
  try {
    supplierStatus("Loading suppliers...");

    const data = await supplierRequest("/api/suppliers");
    suppliers = data.items || [];

    renderSuppliers();
    supplierStatus("Supplier list loaded.");

  } catch (error) {
    supplierStatus(error.message, true);
  }
}

async function saveSupplier(event) {
  event.preventDefault();

  const name = $("supplierName")?.value.trim() || "";
  const phone = $("supplierPhone")?.value.trim() || "";
  const gstin = $("supplierGstin")?.value.trim().toUpperCase() || "";
  const address = $("supplierAddress")?.value.trim() || "";

  if (!name) {
    supplierStatus("Supplier name is required.", true);
    return;
  }

  if (phone && !/^[0-9+\-\s]{8,16}$/.test(phone)) {
    supplierStatus("Please enter a valid phone number.", true);
    return;
  }

  if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) {
    supplierStatus("GSTIN must contain 15 characters.", true);
    return;
  }

  const button = $("saveSupplier");
  if (button) button.disabled = true;

  try {
    supplierStatus("Saving supplier...");

    await supplierRequest("/api/suppliers", {
      method: "POST",
      body: JSON.stringify({
        name,
        phone,
        gstin,
        address
      })
    });

    $("supplierForm")?.reset();

    await loadSuppliers();
    supplierStatus("Supplier saved successfully.");

  } catch (error) {
    supplierStatus(error.message, true);

  } finally {
    if (button) button.disabled = false;
  }
}

function initSuppliers() {
  if (!$("supplierRows")) return;

  $("supplierForm")?.addEventListener("submit", saveSupplier);

  $("supplierSearch")?.addEventListener("input", renderSuppliers);

  $("refreshSuppliers")?.addEventListener("click", loadSuppliers);

  loadSuppliers();
}

document.addEventListener("DOMContentLoaded", initSuppliers);

