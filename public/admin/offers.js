
/* DRS PHARMACY - ADMIN OFFERS MANAGER */

let drsOffers = [];
let drsEditingOfferId = null;

function offerDateValue(value) {
  if (!value) return "";
  return String(value).slice(0, 16);
}

async function loadOffers() {
  const table = document.getElementById("offerRows");
  if (!table) return;

  table.innerHTML =
    '<tr><td colspan="7">Loading offers...</td></tr>';

  try {
    const d = await api("/api/offers");
    drsOffers = d.items || [];

    table.innerHTML = drsOffers.map(o => `
      <tr>
        <td><b>${esc(o.title)}</b><br>
          <small>${esc(o.description || "")}</small>
        </td>
        <td>${esc(o.offer_type)}</td>
        <td>${Number(o.discount_value || 0)}</td>
        <td>₹${Number(o.min_order_value || 0).toFixed(2)}</td>
        <td>${esc(o.ends_at || "No expiry")}</td>
        <td>
          <span class="badge-stock ${Number(o.is_active) ? "" : "badge-low"}">
            ${Number(o.is_active) ? "ACTIVE" : "INACTIVE"}
          </span>
        </td>
        <td>
          <button type="button" class="small-btn"
            onclick="editOffer('${esc(o.id)}')">EDIT</button>
          <button type="button" class="small-btn secondary"
            onclick="toggleOffer('${esc(o.id)}',${Number(o.is_active) ? 0 : 1})">
            ${Number(o.is_active) ? "DEACTIVATE" : "ACTIVATE"}
          </button>
          <button type="button" class="small-btn danger"
            onclick="deleteOffer('${esc(o.id)}')">DELETE</button>
        </td>
      </tr>
    `).join("") ||
    '<tr><td colspan="7">No offers created yet.</td></tr>';

  } catch (e) {
    table.innerHTML =
      '<tr><td colspan="7">Unable to load offers.</td></tr>';
    msg(e.message);
  }
}

function resetOfferForm() {
  drsEditingOfferId = null;

  [
    "offerTitle",
    "offerDescription",
    "offerDiscount",
    "offerMinimum",
    "offerImage",
    "offerLink",
    "offerStart",
    "offerEnd"
  ].forEach(id => {
    document.getElementById(id).value = "";
  });

  document.getElementById("offerType").value = "GENERAL";
  document.getElementById("offerActive").value = "1";
  document.getElementById("offerSaveBtn").textContent = "SAVE OFFER";
  document.getElementById("offerFormTitle").textContent = "Create New Offer";
}

function editOffer(id) {
  const o = drsOffers.find(x => String(x.id) === String(id));
  if (!o) return;

  drsEditingOfferId = o.id;

  document.getElementById("offerTitle").value = o.title || "";
  document.getElementById("offerDescription").value = o.description || "";
  document.getElementById("offerType").value = o.offer_type || "GENERAL";
  document.getElementById("offerDiscount").value = o.discount_value || 0;
  document.getElementById("offerMinimum").value = o.min_order_value || 0;
  document.getElementById("offerImage").value = o.banner_image || "";
  document.getElementById("offerLink").value = o.link_url || "";
  document.getElementById("offerStart").value = offerDateValue(o.starts_at);
  document.getElementById("offerEnd").value = offerDateValue(o.ends_at);
  document.getElementById("offerActive").value = String(o.is_active);

  document.getElementById("offerSaveBtn").textContent = "UPDATE OFFER";
  document.getElementById("offerFormTitle").textContent = "Edit Offer";

  document.getElementById("offerForm").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

async function saveOffer() {
  const title = document.getElementById("offerTitle").value.trim();
  const type = document.getElementById("offerType").value;
  const discount = Number(document.getElementById("offerDiscount").value || 0);
  const minimum = Number(document.getElementById("offerMinimum").value || 0);

  if (!title) {
    msg("Please enter offer title.");
    return;
  }

  if (discount < 0 || minimum < 0 ||
      (type === "PERCENTAGE" && discount > 100)) {
    msg("Please enter a valid discount and minimum order value.");
    return;
  }

  const startValue = document.getElementById("offerStart").value;
  const endValue = document.getElementById("offerEnd").value;

  const b = {
    title,
    description: document.getElementById("offerDescription").value.trim(),
    offer_type: type,
    discount_value: discount,
    min_order_value: minimum,
    banner_image: document.getElementById("offerImage").value.trim(),
    link_url: document.getElementById("offerLink").value.trim(),
    starts_at: startValue ? new Date(startValue).toISOString() : null,
    ends_at: endValue ? new Date(endValue).toISOString() : null,
    is_active: Number(document.getElementById("offerActive").value)
  };

  if (startValue && endValue &&
      new Date(endValue) <= new Date(startValue)) {
    msg("Expiry must be later than start date.");
    return;
  }

  const button = document.getElementById("offerSaveBtn");
  button.disabled = true;

  try {
    if (drsEditingOfferId) {
      await api("/api/offers/" + encodeURIComponent(drsEditingOfferId), {
        method: "PATCH",
        body: JSON.stringify(b)
      });
      msg("Offer updated successfully.", true);
    } else {
      await api("/api/offers", {
        method: "POST",
        body: JSON.stringify(b)
      });
      msg("New offer created successfully.", true);
    }

    resetOfferForm();
    await loadOffers();

  } catch (e) {
    msg(e.message);
  } finally {
    button.disabled = false;
  }
}

async function toggleOffer(id, active) {
  try {
    await api("/api/offers/" + encodeURIComponent(id), {
      method: "PATCH",
      body: JSON.stringify({ is_active: active })
    });

    msg(active ? "Offer activated." : "Offer deactivated.", true);
    await loadOffers();

  } catch (e) {
    msg(e.message);
  }
}

async function deleteOffer(id) {
  if (!confirm("Are you sure you want to delete this offer?")) return;

  try {
    await api("/api/offers/" + encodeURIComponent(id), {
      method: "DELETE"
    });

    msg("Offer deleted successfully.", true);
    await loadOffers();

  } catch (e) {
    msg(e.message);
  }
}
