
"use strict";

/*
 DRS PHARMACY STOCK MANAGEMENT
 Uses existing D1 medicines table and Worker APIs.
*/

(() => {
  const API = {
    list: "/api/medicines",
    create: "/api/medicines",
    update: id => "/api/medicines/" + encodeURIComponent(id),
    me: "/api/me"
  };

  let medicines = [];
  let initialized = false;

  const $ = id => document.getElementById(id);

  async function request(url, options = {}) {
    const response = await fetch(url, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });

    let data = {};
    try {
      data = await response.json();
    } catch (_) {}

    if (!response.ok) {
      throw new Error(data.error || "Request failed: " + response.status);
    }

    return data;
  }

  function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function showMessage(message, success = true) {
    const box = $("drsStockMessage");
    if (!box) return;

    box.textContent = message;
    box.style.display = "block";
    box.style.color = success ? "#17633a" : "#a12626";
    box.style.background = success ? "#e7f7ed" : "#fff0ef";
  }

  function buildPanel() {
    if (initialized || !$("app")) return;

    initialized = true;

    const section = element("section");
    section.id = "drsStockModule";

    section.innerHTML = `
      <div class="card">
        <div class="top">
          <div>
            <h2>📦 DRS Stock Management</h2>
            <p class="note">
              Complete medicine and batch inventory.
            </p>
          </div>
          <button type="button" id="drsStockRefresh"
            class="secondary">Refresh Stock</button>
        </div>

        <div id="drsStockMessage"
          style="display:none;padding:12px;border-radius:9px;margin:12px 0">
        </div>

        <div class="stats">
          <div class="stat">
            Total Batches<strong id="drsTotal">0</strong>
          </div>
          <div class="stat">
            Total Units<strong id="drsUnits">0</strong>
          </div>
          <div class="stat">
            Low Stock<strong id="drsLow">0</strong>
          </div>
          <div class="stat">
            Expired<strong id="drsExpired">0</strong>
          </div>
        </div>
      </div>

      <div class="card">
        <h2>Add Medicine / New Batch</h2>

        <form id="drsAddForm">
          <div class="grid">
            <div>
              <label>Medicine Name *</label>
              <input id="drsName" required>
            </div>
            <div>
              <label>Generic Name</label>
              <input id="drsGeneric">
            </div>
            <div>
              <label>Manufacturer</label>
              <input id="drsManufacturer">
            </div>
            <div>
              <label>Batch Number *</label>
              <input id="drsBatch" required>
            </div>
            <div>
              <label>Expiry Date *</label>
              <input id="drsExpiry" type="date" required>
            </div>
            <div>
              <label>HSN</label>
              <input id="drsHSN">
            </div>
            <div>
              <label>GST %</label>
              <input id="drsGST" type="number"
                min="0" max="100" step="0.01" value="0">
            </div>
            <div>
              <label>Purchase Price ₹</label>
              <input id="drsPurchase" type="number"
                min="0" step="0.01" value="0">
            </div>
            <div>
              <label>Selling Price ₹</label>
              <input id="drsSelling" type="number"
                min="0" step="0.01" value="0">
            </div>
            <div>
              <label>Opening Quantity *</label>
              <input id="drsQuantity" type="number"
                min="0" step="1" value="0" required>
            </div>
            <div>
              <label>Reorder Level</label>
              <input id="drsReorder" type="number"
                min="0" value="5">
            </div>
            <div>
              <label>Barcode</label>
              <input id="drsBarcode">
            </div>
          </div>

          <button class="wide" type="submit">
            SAVE MEDICINE TO DATABASE
          </button>
        </form>
      </div>

      <div class="card">
        <h2>Medicine Stock List</h2>

        <label>Search Medicine / Batch / Barcode</label>
        <input id="drsSearch"
          placeholder="Search here...">

        <div class="wrap">
          <table>
            <thead>
              <tr>
                <th>Medicine</th>
                <th>Batch</th>
                <th>Expiry</th>
                <th>Quantity</th>
                <th>Sell Price</th>
                <th>Update</th>
              </tr>
            </thead>
            <tbody id="drsStockRows">
              <tr><td colspan="6">Loading...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    $("app").appendChild(section);

    $("drsStockRefresh").addEventListener("click", loadStock);

    $("drsSearch").addEventListener("input", renderStock);

    $("drsAddForm").addEventListener("submit", addMedicine);

    loadStock();
  }

  function expired(date) {
    if (!date) return false;

    const d = new Date(String(date).slice(0, 10) + "T23:59:59");
    return !Number.isNaN(d.getTime()) && d < new Date();
  }

  async function loadStock() {
    try {
      const data = await request(API.list);

      medicines = Array.isArray(data.items) ? data.items : [];

      renderStock();
      showMessage("Stock successfully loaded.", true);

    } catch (error) {
      showMessage(error.message, false);
    }
  }

  function renderStock() {
    const rows = $("drsStockRows");
    if (!rows) return;

    const search = ($("drsSearch").value || "")
      .trim().toLowerCase();

    const filtered = medicines.filter(m =>
      [
        m.name,
        m.generic_name,
        m.manufacturer,
        m.batch_no,
        m.barcode
      ].join(" ").toLowerCase().includes(search)
    );

    const units = medicines.reduce(
      (sum, m) => sum + Number(m.quantity || 0), 0
    );

    const low = medicines.filter(m =>
      Number(m.quantity || 0) <= Number(m.reorder_level || 0)
    ).length;

    const expiredCount = medicines.filter(m =>
      expired(m.expiry)
    ).length;

    $("drsTotal").textContent = medicines.length;
    $("drsUnits").textContent = units;
    $("drsLow").textContent = low;
    $("drsExpired").textContent = expiredCount;

    rows.replaceChildren();

    if (!filtered.length) {
      const tr = element("tr");
      const td = element("td", "No medicines found.");
      td.colSpan = 6;
      tr.appendChild(td);
      rows.appendChild(tr);
      return;
    }

    filtered.forEach(m => {
      const tr = element("tr");

      const values = [
        m.name,
        m.batch_no,
        m.expiry,
        Number(m.quantity || 0),
        "₹" + Number(m.selling_price || 0).toFixed(2)
      ];

      values.forEach(value => {
        tr.appendChild(element("td", String(value ?? "")));
      });

      const action = element("td");
      const input = element("input");
      input.type = "number";
      input.min = "0";
      input.step = "1";
      input.value = Number(m.quantity || 0);
      input.style.width = "85px";

      const button = element("button", "Update");
      button.type = "button";

      button.addEventListener("click", async () => {
        const quantity = Number(input.value);

        if (!Number.isInteger(quantity) || quantity < 0) {
          showMessage("Enter a valid quantity.", false);
          return;
        }

        button.disabled = true;

        try {
          await request(API.update(m.id), {
            method: "PATCH",
            body: JSON.stringify({ quantity })
          });

          showMessage("Stock quantity updated successfully.");
          await loadStock();

        } catch (error) {
          showMessage(error.message, false);
        } finally {
          button.disabled = false;
        }
      });

      action.append(input, button);
      tr.appendChild(action);
      rows.appendChild(tr);
    });
  }

  async function addMedicine(event) {
    event.preventDefault();

    const data = {
      name: $("drsName").value.trim(),
      generic_name: $("drsGeneric").value.trim(),
      manufacturer: $("drsManufacturer").value.trim(),
      batch_no: $("drsBatch").value.trim(),
      expiry: $("drsExpiry").value,
      hsn: $("drsHSN").value.trim(),
      gst_rate: Number($("drsGST").value),
      purchase_price: Number($("drsPurchase").value),
      selling_price: Number($("drsSelling").value),
      quantity: Number($("drsQuantity").value),
      reorder_level: Number($("drsReorder").value),
      barcode: $("drsBarcode").value.trim()
    };

    if (!data.name || !data.batch_no || !data.expiry) {
      showMessage("Medicine, batch and expiry are required.", false);
      return;
    }

    if (
      !Number.isFinite(data.quantity) || data.quantity < 0 ||
      !Number.isInteger(data.quantity) ||
      !Number.isFinite(data.gst_rate) ||
      data.gst_rate < 0 || data.gst_rate > 100 ||
      !Number.isFinite(data.purchase_price) ||
      data.purchase_price < 0 ||
      !Number.isFinite(data.selling_price) ||
      data.selling_price < 0 ||
      !Number.isFinite(data.reorder_level) ||
      data.reorder_level < 0
    ) {
      showMessage("Please check quantity, prices and GST.", false);
      return;
    }

    try {
      await request(API.create, {
        method: "POST",
        body: JSON.stringify(data)
      });

      showMessage("New medicine batch saved successfully.");

      $("drsAddForm").reset();
      await loadStock();

    } catch (error) {
      showMessage(error.message, false);
    }
  }

  async function start() {
    try {
      await request(API.me);
      buildPanel();
    } catch (_) {
      // User is not logged in yet.
    }
  }

  function observeLogin() {
    const app = $("app");
    if (!app) return;

    const observer = new MutationObserver(() => {
      if (!app.classList.contains("hidden") && !initialized) {
        start();
      }
    });

    observer.observe(app, {
      attributes: true,
      attributeFilter: ["class"]
    });

    start();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", observeLogin);
  } else {
    observeLogin();
  }
})();
