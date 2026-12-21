
"use strict";

// DRS Pharmacy medicine catalogue
// Uses medicines, cart and addToCart() from index.html.

const DRS_MEDICINE_API = "/api/public/medicines";

function isMedicineNotExpired(expiry) {
  if (!expiry) return true;

  const value = String(expiry).trim();

  // Format: MM/YY or MM/YYYY (example: 07/28)
  const monthYear = value.match(/^(\d{1,2})\/(\d{2}|\d{4})$/);

  if (monthYear) {
    const month = Number(monthYear[1]);
    let year = Number(monthYear[2]);

    if (year < 100) year += 2000;

    if (month < 1 || month > 12) return false;

    // Expiry is valid through the last day of that month.
    const lastDay = new Date(year, month, 0, 23, 59, 59);
    return lastDay >= new Date();
  }

  // Format: YYYY-MM-DD
  const dateMatch = value.match(/^\d{4}-\d{2}-\d{2}$/);

  if (dateMatch) {
    const [year, month, day] = value.split("-").map(Number);
    const expiryDate = new Date(year, month - 1, day, 23, 59, 59);
    return !Number.isNaN(expiryDate.getTime()) &&
      expiryDate >= new Date();
  }

  // Unknown date format: don't hide the medicine automatically.
  return true;
}

async function loadMedicines() {
  const notice = document.getElementById("catalogueNotice");
  const grid = document.getElementById("medicineGrid");

  if (notice) notice.textContent = "Loading medicines...";
  if (grid) grid.innerHTML = '<div class="empty">Loading medicines...</div>';

  try {
    const response = await fetch(DRS_MEDICINE_API, {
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

    renderMedicines();

  } catch (error) {
    console.error("DRS Medicine Loading Error:", error);

    if (notice) {
      notice.textContent = "Unable to connect to DRS Pharmacy stock.";
    }

    if (grid) {
      grid.innerHTML =
        '<div class="empty">Medicine database connection failed.</div>';
    }
  }
}

function renderMedicines() {
  const grid = document.getElementById("medicineGrid");
  const searchInput = document.getElementById("search");

  if (!grid) return;

  const search = (searchInput?.value || "").trim().toLowerCase();

  const filtered = medicines.filter(m => {
    const searchableText = [
      m.name,
      m.generic_name,
      m.manufacturer,
      m.batch_no,
      m.barcode
    ].join(" ").toLowerCase();

    return (
      (!search || searchableText.includes(search)) &&
      Number(m.quantity) > 0 &&
      isMedicineNotExpired(m.expiry)
    );
  });

  grid.replaceChildren();

  if (!filtered.length) {
    grid.innerHTML =
      '<div class="empty">No matching in-stock medicines found.</div>';
  } else {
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
      price.textContent = "₹" + Number(m.selling_price || 0).toFixed(2);

      const stock = document.createElement("p");
      stock.className = "stock-label";
      stock.textContent = "● Available · " + Number(m.quantity) + " in stock";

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

      card.append(art, name, generic, price, stock, button);
      grid.appendChild(card);
    });
  }

  const notice = document.getElementById("catalogueNotice");
  if (notice) {
    notice.textContent =
      filtered.length + " matching in-stock medicines found.";
  }
}

// Load catalogue only after all page scripts are initialized
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", loadMedicines);
} else {
  loadMedicines();
}
