
"use strict";

// DRS Pharmacy Public Medicine Catalogue
// Uses global medicines, cart and addToCart() from index.html.

const DRS_MEDICINE_API = "/api/public/medicines";

// Check medicine expiry safely.
function isMedicineNotExpired(expiry) {
  if (!expiry) return true;

  const value = String(expiry).trim();
  let expiryDate = null;

  // Format: MM/YY or MM/YYYY
  const monthYear = value.match(/^(\d{1,2})\/(\d{2}|\d{4})$/);

  if (monthYear) {
    const month = Number(monthYear[1]);
    let year = Number(monthYear[2]);

    if (year < 100) year += 2000;
    if (month < 1 || month > 12) return false;

    expiryDate = new Date(year, month, 0, 23, 59, 59);
  }

  // Format: YYYY-MM-DD
  const dateMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (dateMatch) {
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);

    expiryDate = new Date(year, month - 1, day, 23, 59, 59);

    if (
      expiryDate.getFullYear() !== year ||
      expiryDate.getMonth() !== month - 1 ||
      expiryDate.getDate() !== day
    ) {
      return false;
    }
  }

  // Unknown format: don't hide automatically.
  if (!expiryDate) return true;

  return expiryDate >= new Date();
}

// Load medicines from DRS database.
async function loadMedicines() {
  const notice = document.getElementById("catalogueNotice");
  const grid = document.getElementById("medicineGrid");

  if (notice) notice.textContent = "Loading DRS medicines...";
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
      throw new Error("API error: " + response.status);
    }

    const data = await response.json();

    medicines = Array.isArray(data.medicines)
      ? data.medicines
      : [];

    renderMedicines();

  } catch (error) {
    console.error("DRS Catalogue Error:", error);

    if (notice) {
      notice.textContent = "Unable to load medicines.";
    }

    if (grid) {
      grid.innerHTML =
        '<div class="empty">Medicine database connection failed. Please try again.</div>';
    }
  }
}

// Display medicine cards.
function renderMedicines() {
  const grid = document.getElementById("medicineGrid");
  const searchInput = document.getElementById("search");

  if (!grid) return;

  const search = (searchInput?.value || "")
    .trim()
    .toLowerCase();

  const filtered = medicines.filter(m => {
    const searchableText = [
      m.name,
      m.generic_name,
      m.manufacturer,
      m.batch_no,
      m.barcode
    ].join(" ").toLowerCase();

    return !search || searchableText.includes(search);
  });

  grid.replaceChildren();

  if (!filtered.length) {
    grid.innerHTML =
      '<div class="empty">No matching medicines found.</div>';
  }

  filtered.forEach(m => {
    const available =
      Number(m.quantity) > 0 &&
      isMedicineNotExpired(m.expiry);

    const card = document.createElement("article");
    card.className = "product";

    const art = document.createElement("div");
    art.className = "product-art";

    const icon = document.createElement("span");
    icon.textContent = "💊";

    const tag = document.createElement("span");
    tag.className = "product-tag";
    tag.textContent = available ? "DRS AVAILABLE" : "NOT AVAILABLE";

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

    stock.textContent = Number(m.quantity) > 0
      ? "● " + Number(m.quantity) + " in stock"
      : "● Out of stock";

    const button = document.createElement("button");
    button.className = "add-btn";
    button.type = "button";

    if (available) {
      button.textContent = "ADD TO BAG +";

      button.addEventListener("click", () => {
        if (typeof addToCart !== "function") {
          alert("Cart connection unavailable. Please refresh.");
          return;
        }

        addToCart(m.id);
      });
    } else {
      button.textContent = "NOT AVAILABLE";
      button.disabled = true;
    }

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
      filtered.length + " medicines found in DRS database.";
  }
}

// Start after page scripts are initialized.
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", loadMedicines);
} else {
  loadMedicines();
}
