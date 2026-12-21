
"use strict";

const API_URL = "/api/public/medicines";

let medicines = [];
let filteredMedicines = [];

const $ = id => document.getElementById(id);

async function loadMedicines() {
  const message = $("catalogueNotice");
  const grid = $("medicineGrid");

  message.textContent = "Loading medicines from DRS database...";
  grid.innerHTML = '<div class="empty">Loading medicines...</div>';

  try {
    const response = await fetch(API_URL, {
      method: "GET",
      cache: "no-store",
      headers: { "Accept": "application/json" }
    });

    if (!response.ok) {
      throw new Error("Medicine API error: " + response.status);
    }

    const data = await response.json();

    medicines = Array.isArray(data.medicines)
      ? data.medicines
      : [];

    filteredMedicines = medicines;

    message.textContent = medicines.length
      ? medicines.length + " medicine records loaded from DRS database."
      : "Database connected, but no medicine records found.";

    renderMedicines();

  } catch (error) {
    console.error("Medicine loading error:", error);

    message.textContent =
      "Unable to load medicines. Please contact DRS Pharmacy.";

    grid.innerHTML =
      '<div class="empty">Medicine database connection failed.</div>';
  }
}

function renderMedicines() {
  const grid = $("medicineGrid");
  if (!grid) return;

  const search = ($("search")?.value || "")
    .trim()
    .toLowerCase();

  filteredMedicines = medicines.filter(m => {
    const text = [
      m.name,
      m.generic_name,
      m.manufacturer,
      m.batch_no
    ].join(" ").toLowerCase();

    return text.includes(search);
  });

  grid.replaceChildren();

  if (!filteredMedicines.length) {
    grid.innerHTML =
      '<div class="empty">No medicines found. Try another search.</div>';
    return;
  }

  filteredMedicines.forEach(m => {
    const card = document.createElement("article");
    card.className = "product";

    const art = document.createElement("div");
    art.className = "product-art";
    art.textContent = "💊";

    const tag = document.createElement("span");
    tag.className = "product-tag";
    tag.textContent =
      Number(m.quantity) > 0 ? "IN STOCK" : "OUT OF STOCK";
    art.appendChild(tag);

    const name = document.createElement("h3");
    name.textContent = m.name || "Medicine";

    const generic = document.createElement("p");
    generic.className = "generic";
    generic.textContent = m.generic_name || m.manufacturer || "";

    const batch = document.createElement("p");
    batch.className = "small";
    batch.textContent = "Batch: " + (m.batch_no || "-");

    const expiry = document.createElement("p");
    expiry.className = "small";
    expiry.textContent = "Expiry: " + (m.expiry || "-");

    const price = document.createElement("p");
    price.className = "product-price";
    price.textContent =
      "₹" + Number(m.selling_price || 0).toFixed(2);

    const stock = document.createElement("p");
    stock.className = "stock-label";
    stock.textContent =
      "Stock: " + Number(m.quantity || 0);

    const button = document.createElement("button");
    button.className = "add-btn";
    button.type = "button";
    button.textContent = "ENQUIRE ON WHATSAPP";

    button.addEventListener("click", () => {
      const message =
        "Hello DRS Pharmacy, I want to enquire about " +
        (m.name || "medicine") +
        ", Batch: " + (m.batch_no || "-");

      window.open(
        "https://wa.me/919660073709?text=" +
        encodeURIComponent(message),
        "_blank"
      );
    });

    card.append(
      art,
      name,
      generic,
      batch,
      expiry,
      price,
      stock,
      button
    );

    grid.appendChild(card);
  });

  const notice = $("catalogueNotice");
  if (notice) {
    notice.textContent =
      filteredMedicines.length + " matching medicine records found.";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const search = $("search");

  if (search) {
    search.addEventListener("input", renderMedicines);
  }

  loadMedicines();
});
