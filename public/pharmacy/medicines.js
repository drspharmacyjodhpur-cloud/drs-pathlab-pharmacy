
"use strict";

// DRS Pharmacy medicine catalogue
// Uses medicines, cart and addToCart() from index.html.

const DRS_MEDICINE_API = "/api/public/medicines";

async function loadMedicines() {
  const notice = document.getElementById("catalogueNotice");
  const grid = document.getElementById("medicineGrid");

  if (notice) {
    notice.textContent = "Loading medicines from DRS database...";
  }

  if (grid) {
    grid.innerHTML = '<div class="empty">Loading medicines...</div>';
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
      throw new Error("Medicine API error: " + response.status);
    }

    const data = await response.json();

    // Use the medicines array declared in index.html.
    medicines = Array.isArray(data.medicines)
      ? data.medicines
      : [];

    if (notice) {
      notice.textContent = medicines.length
        ? medicines.length + " medicine records loaded from DRS database."
        : "Database connected, but no medicine records found.";
    }

    renderMedicines();

  } catch (error) {
    console.error("DRS Medicine Loading Error:", error);

    if (notice) {
      notice.textContent =
        "Unable to connect to DRS Pharmacy stock.";
    }

    if (grid) {
      grid.innerHTML =
        '<div class="empty">Medicine database connection failed. Please contact DRS Pharmacy.</div>';
    }
  }
}

function renderMedicines() {
  const grid = document.getElementById("medicineGrid");
  const searchInput = document.getElementById("search");

  if (!grid) return;

  const search = (searchInput?.value || "")
    .trim()
    .toLowerCase();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const filtered = medicines.filter(m => {
    const searchableText = [
      m.name,
      m.generic_name,
      m.manufacturer,
      m.batch_no,
      m.barcode
    ].join(" ").toLowerCase();

    const matchesSearch =
      !search || searchableText.includes(search);

    const inStock = Number(m.quantity) > 0;

    let notExpired = true;

    if (m.expiry) {
      const expiryDate = new Date(m.expiry + "T23:59:59");
      notExpired =
        !Number.isNaN(expiryDate.getTime()) &&
        expiryDate >= today;
    }

    return matchesSearch && inStock && notExpired;
  });

  grid.replaceChildren();

  if (!filtered.length) {
    grid.innerHTML =
      '<div class="empty">No matching in-stock medicines found. Please contact DRS Pharmacy for assistance.</div>';

    return;
  }

  filtered.forEach(m => {
    const card = document.createElement("article");
    card.className = "product";

    const art = document.createElement("div");
    art.className = "product-art";

    const icon = document.createElement("span");
    icon.textContent = "💊";

    const tag = document.createElement("span");
    tag.className = "product-tag";
    tag.textContent = "DRS AVAILABLE";

    art.append(icon, tag);

    const name = document.createElement("h3");
    name.textContent = m.name || "Medicine";

    const generic = document.createElement("p");
    generic.className = "generic";
    generic.textContent =
      m.generic_name || m.manufacturer || "DRS Pharmacy";

    const price = document.createElement("p");
    price.className = "product-price";
    price.textContent =
      "₹" + Number(m.selling_price || 0).toFixed(2);

    const stock = document.createElement("p");
    stock.className = "stock-label";
    stock.textContent =
      "● Available · " + Number(m.quantity) + " in stock";

    const button = document.createElement("button");
    button.className = "add-btn";
    button.type = "button";
    button.textContent = "ADD TO BAG +";

    button.addEventListener("click", () => {
      if (typeof addToCart !== "function") {
        alert("Cart connection unavailable. Please refresh the page.");
        return;
      }

      addToCart(m.id);
    });

    card.append(
      art,
      name,
      generic,
      price,
      stock,
      button
    );

    grid.appendChild(card);
  });

  const notice = document.getElementById("catalogueNotice");

  if (notice) {
    notice.textContent =
      filtered.length + " matching in-stock medicines found.";
  }
}

// Load catalogue after the page HTML is ready.
loadMedicines();
