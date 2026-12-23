
"use strict";

/* =========================================
   DRS PHARMACY - ONLINE DRS
   Apollo-style Pharmacy Catalogue
   Existing Cloudflare Worker API preserved
========================================= */

const PHONE = "919660073709";

const MEDICINE_API =
  "https://drs-pharmacy-test.drspharmacyjodhpur.workers.dev/api/public/medicines";

let medicines = [];
let babyProducts = [];
let cart = {};
let expandedSchedules = new Set();
let selectedBabyCategory = "";

/* DOM HELPER */

const el = id => document.getElementById(id);

/* SCHEDULE CONFIGURATION */

const SCHEDULES = [
  {
    key:"OTC",
    title:"OTC · Non-prescription",
    description:"Products correctly classified as non-prescription."
  },
  {
    key:"G",
    title:"Schedule G",
    description:"Medical supervision and applicable label warnings."
  },
  {
    key:"H",
    title:"Schedule H",
    description:"Prescription medicines. Valid prescription verification required."
  },
  {
    key:"H1",
    title:"Schedule H1",
    description:"Additional prescription and record controls apply."
  },
  {
    key:"X",
    title:"Schedule X",
    description:"Restricted medicines subject to applicable legal controls."
  },
  {
    key:"OTHER",
    title:"Schedule not recorded",
    description:"Schedule information must be verified before dispensing."
  }
];

/* ADDITIONAL UI STYLES */

(function addStyles(){

  const style = document.createElement("style");

  style.textContent = `
    .drs-product-brand{
      color:#16816e;
      font-size:10px;
      font-weight:bold;
      margin:7px 2px;
      text-transform:uppercase;
    }

    .drs-product-meta{
      color:#81949a;
      font-size:10px;
      line-height:1.6;
      margin:5px 2px;
    }

    .drs-price-row{
      display:flex;
      align-items:baseline;
      flex-wrap:wrap;
      gap:8px;
      margin:13px 2px 7px;
    }

    .drs-mrp{
      color:#91a0a4;
      text-decoration:line-through;
      font-size:12px;
    }

    .drs-discount{
      color:#16816e;
      background:#e7f5ed;
      border-radius:20px;
      padding:5px 8px;
      font-size:10px;
      font-weight:bold;
    }

    .drs-schedule-note{
      background:#fff7e9;
      color:#805d2c;
      padding:9px;
      border-radius:9px;
      font-size:10px;
      line-height:1.6;
      margin:9px 0;
    }

    .drs-stock-low{
      color:#b46b27!important;
    }

    .drs-search-info{
      font-size:11px;
      color:#81949a;
      margin:8px 3px;
    }

    .drs-cart-empty{
      text-align:center;
      padding:35px 10px;
      color:#81949a;
      line-height:1.8;
    }

    .drs-cart-empty span{
      display:block;
      font-size:42px;
      margin-bottom:10px;
    }

    .drs-product-brand:empty{
      display:none;
    }

    .baby-item.active{
      border-color:#079b83;
      background:#f0faf6;
    }

    .schedule-toggle{
      transition:all .2s ease;
    }

    .product{
      transition:all .2s ease;
    }

    .product:hover{
      transform:translateY(-3px);
    }
  `;

  document.head.appendChild(style);

})();

/* =========================================
   COMMON HELPERS
========================================= */

function esc(value){

  return String(value ?? "").replace(/[&<>"']/g,c=>({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[c]);

}

function money(value){

  return "₹" + Number(value || 0).toLocaleString("en-IN",{
    minimumFractionDigits:2,
    maximumFractionDigits:2
  });

}

function getName(m){

  return String(
    m.name ||
    m.product_name ||
    m.medicine_name ||
    "Medicine"
  );

}

function getPrice(m){

  return Number(
    m.selling_price ??
    m.sale_price ??
    m.price ??
    0
  );

}

function getMRP(m){

  return Number(
    m.mrp ??
    m.maximum_retail_price ??
    m.mrp_price ??
    0
  );

}

function getStock(m){

  return Math.max(0,Number(
    m.quantity ??
    m.stock_quantity ??
    m.available_stock ??
    0
  ));

}

function getBrand(m){

  return String(
    m.brand ||
    m.manufacturer ||
    ""
  );

}

function getPack(m){

  return String(
    m.pack_size ||
    m.pack ||
    m.packaging ||
    ""
  );

}

function getGeneric(m){

  return String(
    m.generic_name ||
    m.composition ||
    ""
  );

}

/* =========================================
   PRODUCT CLASSIFICATION
========================================= */

function isBabyProduct(m){

  return (
    String(m.product_type || "").toUpperCase() === "BABY_CARE" ||
    String(m.category || "").toUpperCase() === "BABY_CARE"
  );

}

function getSchedule(m){

  let raw = String(
    m.drug_schedule ??
    m.schedule ??
    m.schedule_type ??
    ""
  ).trim().toUpperCase();

  raw = raw.replace(/^SCHEDULE\s*/,"").replace(/\s+/g,"");

  if(["OTC","NON-PRESCRIPTION","NONPRESCRIPTION"].includes(raw)){
    return "OTC";
  }

  if(["G","H","H1","X"].includes(raw)){
    return raw;
  }

  return "OTHER";

}

function requiresVerification(m){

  const schedule = getSchedule(m);

  return (
    Boolean(Number(m.requires_prescription)) ||
    m.requires_prescription === true ||
    ["H","H1","X","OTHER"].includes(schedule)
  );

}

function getScheduleNote(m){

  const schedule = getSchedule(m);

  if(schedule === "G"){
    return "Medical supervision and applicable label warnings must be followed.";
  }

  if(schedule === "H" || schedule === "H1"){
    return "Valid prescription and pharmacist verification required.";
  }

  if(schedule === "X"){
    return "Restricted medicine. Applicable legal controls must be followed.";
  }

  if(schedule === "OTHER"){
    return "Schedule classification must be verified by the pharmacist.";
  }

  return "";

}

/* =========================================
   PRODUCT VISUALS
========================================= */

function productVisual(m,baby=false){

  const name = getName(m).toLowerCase();

  const category = String(
    m.subcategory ||
    m.category ||
    ""
  ).toLowerCase();

  const text = name + " " + category;

  if(baby){

    if(/diaper|nappy/.test(text)) return "🧷";
    if(/cream|rash|lotion|shampoo|wash/.test(text)) return "🧴";
    if(/oil/.test(text)) return "🫒";
    if(/powder/.test(text)) return "🧂";
    if(/wipes/.test(text)) return "🧻";
    if(/bottle|feeder/.test(text)) return "🍼";
    if(/soap/.test(text)) return "🧼";

    return "👶";
  }

  if(/syrup|suspension|susp/.test(text)) return "🧴";
  if(/injection|inject|vial|ampoule/.test(text)) return "💉";
  if(/cream|ointment|gel/.test(text)) return "🧴";
  if(/drops|eye|ear/.test(text)) return "💧";
  if(/capsule|cap\b|tablet|tab\b/.test(text)) return "💊";
  if(/inhaler|respule|nebul/.test(text)) return "🌬️";
  if(/spray/.test(text)) return "🧴";
  if(/powder|sachet/.test(text)) return "📦";
  if(/soap/.test(text)) return "🧼";

  return "💊";

}

function productImage(m,baby=false){

  const url =
    m.image_url ||
    m.image ||
    m.photo_url ||
    m.product_image ||
    "";

  const emoji = productVisual(m,baby);
  const title = getName(m);

  const tag = baby ? "BABY CARE" : "DRS PHARMACY";

  if(url){

    return `
      <div class="product-art">

        <span class="product-tag">${tag}</span>

        <img
          src="${esc(url)}"
          alt="${esc(title)}"
          loading="lazy"
          onerror="
            this.style.display='none';
            this.nextElementSibling.style.display='block';
          "
        >

        <span class="product-emoji" style="display:none">
          ${emoji}
        </span>

      </div>
    `;

  }

  return `
    <div class="product-art">

      <span class="product-tag">${tag}</span>

      <span class="product-emoji">${emoji}</span>

    </div>
  `;

}

/* =========================================
   PRICE DISPLAY
========================================= */

function priceHTML(m){

  const price = getPrice(m);
  const mrp = getMRP(m);

  let discount = 0;

  if(mrp > price && mrp > 0){
    discount = Math.round((mrp-price)/mrp*100);
  }

  return `
    <div class="drs-price-row">

      <span class="product-price">
        ${money(price)}
      </span>

      ${mrp > price ? `
        <span class="drs-mrp">
          ${money(mrp)}
        </span>

        <span class="drs-discount">
          ${discount}% OFF
        </span>
      ` : ""}

    </div>
  `;

}

/* =========================================
   MEDICINE PRODUCT CARD
========================================= */

function productCard(m){

  const id = String(m.id ?? "");

  const name = getName(m);
  const generic = getGeneric(m);
  const brand = getBrand(m);
  const pack = getPack(m);

  const qty = getStock(m);
  const schedule = getSchedule(m);

  const restricted = requiresVerification(m);

  let button = "";

  if(qty <= 0){

    button = `
      <button class="add-btn" disabled>
        OUT OF STOCK
      </button>
    `;

  }else if(restricted){

    button = `
      <button class="add-btn" disabled>
        PHARMACIST VERIFICATION REQUIRED
      </button>
    `;

  }else{

    button = `
      <button
        class="add-btn"
        type="button"
        data-add-id="${esc(id)}"
      >
        ADD TO CART +
      </button>
    `;

  }

  const scheduleNote = getScheduleNote(m);

  return `
    <article class="product">

      ${productImage(m)}

      <div class="drs-product-brand">
        ${esc(brand)}
      </div>

      <h3>${esc(name)}</h3>

      <p class="generic">
        ${esc(generic)}
      </p>

      <div class="drs-product-meta">
        ${pack ? "Pack: "+esc(pack)+" · " : ""}
        ${schedule === "OTHER" ? "Schedule verification pending" : "Schedule "+esc(schedule)}
      </div>

      ${priceHTML(m)}

      <p class="stock-label ${qty <= 10 && qty > 0 ? "drs-stock-low" : ""}">
        ${qty > 0
          ? "Available stock: "+qty
          : "Currently unavailable"}
      </p>

      ${scheduleNote ? `
        <div class="drs-schedule-note">
          ${esc(scheduleNote)}
        </div>
      ` : ""}

      ${button}

    </article>
  `;

}

/* =========================================
   MEDICINE SEARCH
========================================= */

function getSearchText(m){

  return [
    getName(m),
    getGeneric(m),
    getBrand(m),
    m.batch_no,
    m.drug_schedule,
    m.schedule,
    m.category,
    m.subcategory,
    getPack(m),
    m.composition
  ].join(" ").toLowerCase();

}

/* =========================================
   SCHEDULE ACCORDION
========================================= */

function toggleSchedule(key){

  if(expandedSchedules.has(key)){
    expandedSchedules.delete(key);
  }else{
    expandedSchedules.add(key);
  }

  renderMedicines();

}

function renderMedicines(){

  const searchElement = el("search");

  const search = searchElement
    ? searchElement.value.trim().toLowerCase()
    : "";

  const container = el("scheduleContainer");

  if(!container) return;

  const filtered = medicines.filter(m=>{
    return getSearchText(m).includes(search);
  });

  el("medicineCount").textContent =
    filtered.length + " medicines found";

  if(!filtered.length){

    container.innerHTML = `
      <div class="empty">
        No matching medicines found.<br>
        Please check spelling or contact DRS Pharmacy.
      </div>
    `;

    return;

  }

  if(search){

    SCHEDULES.forEach(s=>{

      const has = filtered.some(
        m=>getSchedule(m)===s.key
      );

      if(has){
        expandedSchedules.add(s.key);
      }else{
        expandedSchedules.delete(s.key);
      }

    });

  }

  container.innerHTML = SCHEDULES.map(s=>{

    const items = filtered.filter(
      m=>getSchedule(m)===s.key
    );

    if(!items.length) return "";

    const isOpen = expandedSchedules.has(s.key);

    return `
      <section class="schedule-section">

        <button
          type="button"
          class="schedule-toggle ${isOpen?"active":""}"
          data-schedule="${s.key}"
          aria-expanded="${isOpen}"
        >

          <span>

            <strong>${s.title}</strong>

            <small>
              ${items.length} products · ${s.description}
            </small>

          </span>

          <span class="arrow">⌄</span>

        </button>

        ${isOpen ? `

          <div class="schedule-content">

            <div class="product-grid">
              ${items.map(productCard).join("")}
            </div>

          </div>

        ` : ""}

      </section>
    `;

  }).join("");

}

/* =========================================
   BABY CARE
========================================= */

function babyIcon(category){

  const c = category.toLowerCase();

  if(c.includes("diaper")) return "🧷";
  if(c.includes("cream")) return "🧴";
  if(c.includes("lotion")) return "🧴";
  if(c.includes("oil")) return "🫒";
  if(c.includes("powder")) return "🧂";
  if(c.includes("soap")) return "🧼";
  if(c.includes("wipe")) return "🧻";
  if(c.includes("shampoo")) return "🧴";

  return "👶";

}

function babyEnquiry(name){

  const message =
    "Hello DRS Pharmacy, I want to enquire about " +
    name +
    ". Please share availability and price.";

  window.open(
    "https://wa.me/"+PHONE+"?text="+encodeURIComponent(message),
    "_blank"
  );

}

function babyProductCard(m){

  const name = getName(m);
  const brand = getBrand(m);
  const pack = getPack(m);
  const qty = getStock(m);

  return `
    <article class="product">

      ${productImage(m,true)}

      <div class="drs-product-brand">
        ${esc(brand)}
      </div>

      <h3>${esc(name)}</h3>

      <p class="generic">
        ${esc(pack)}
      </p>

      ${priceHTML(m)}

      <p class="stock-label">
        ${qty>0
          ? "Available stock: "+qty
          : "Currently unavailable"}
      </p>

      <button
        class="add-btn"
        type="button"
        data-baby-enquiry="${esc(name)}"
        ${qty<=0?"disabled":""}
      >
        ${qty>0?"ENQUIRE ON WHATSAPP →":"OUT OF STOCK"}
      </button>

    </article>
  `;

}

function renderBabyCare(){

  const grid = el("babyCategoryGrid");
  const area = el("babyProductArea");

  if(!grid || !area) return;

  const categories = [...new Set(
    babyProducts.map(m=>
      String(m.subcategory || m.category || "Other").trim()
    )
  )].filter(Boolean);

  if(!babyProducts.length){

    grid.innerHTML = "";

    area.innerHTML = `
      <div class="empty">
        No Baby Care products currently listed.
        Please check again later.
      </div>
    `;

    return;

  }

  if(
    !selectedBabyCategory ||
    !categories.includes(selectedBabyCategory)
  ){

    selectedBabyCategory = categories[0];

  }

  grid.innerHTML = categories.map(category=>{

    const count = babyProducts.filter(m=>
      String(m.subcategory || m.category || "Other").trim()===category
    ).length;

    return `
      <div class="baby-item ${
        selectedBabyCategory===category?"active":""
      }">

        <div class="emoji">
          ${babyIcon(category)}
        </div>

        <strong>${esc(category.toUpperCase())}</strong>

        <small>${count} products</small>

        <button
          type="button"
          data-baby-category="${esc(category)}"
        >
          EXPLORE
        </button>

      </div>
    `;

  }).join("");

  renderBabyProducts();

}

function renderBabyProducts(){

  const area = el("babyProductArea");

  if(!area) return;

  const items = babyProducts.filter(m=>
    String(m.subcategory || m.category || "Other").trim()
    ===selectedBabyCategory
  );

  area.innerHTML = `

    <h3 style="
      font-family:Georgia,serif;
      font-weight:normal;
      color:var(--navy);
      margin-bottom:17px;
    ">
      ${esc(selectedBabyCategory)}
    </h3>

    <div class="product-grid">

      ${items.length
        ? items.map(babyProductCard).join("")
        : '<div class="empty">No products in this category.</div>'
      }

    </div>

  `;

}

/* =========================================
   LOAD PRODUCTS FROM CLOUDFLARE D1 API
========================================= */

async function loadMedicines(){

  const notice = el("catalogueNotice");
  const container = el("scheduleContainer");

  if(notice){
    notice.textContent =
      "Connecting to DRS Pharmacy stock...";
  }

  try{

    const response = await fetch(MEDICINE_API,{
      method:"GET",
      headers:{
        "Accept":"application/json"
      },
      cache:"no-store"
    });

    if(!response.ok){
      throw new Error(
        "Medicine API returned "+response.status
      );
    }

    const data = await response.json();

    let all = [];

    if(Array.isArray(data)){

      all = data;

    }else if(Array.isArray(data.items)){

      all = data.items;

    }else if(Array.isArray(data.medicines)){

      all = data.medicines;

    }else if(Array.isArray(data.data)){

      all = data.data;

    }else if(data.data && Array.isArray(data.data.items)){

      all = data.data.items;

    }

    medicines = all.filter(m=>
      m &&
      !isBabyProduct(m) &&
      m.id !== undefined
    );

    babyProducts = Array.isArray(data.babyCare)
      ? data.babyCare.filter(m=>m && m.id!==undefined)
      : all.filter(m=>m && isBabyProduct(m));

    if(notice){

      notice.textContent =
        medicines.length+
        " medicines and "+
        babyProducts.length+
        " Baby Care products received from DRS database.";

    }

    renderMedicines();
    renderBabyCare();

  }catch(error){

    medicines = [];
    babyProducts = [];

    if(notice){

      notice.textContent =
        "Unable to load medicines. Please check API connection.";

    }

    if(el("medicineCount")){
      el("medicineCount").textContent =
        "Catalogue unavailable";
    }

    if(container){

      container.innerHTML = `
        <div class="empty">

          <strong>Medicine catalogue could not load.</strong>

          <br>

          Error: ${esc(error.message)}

          <br>

          Please check Worker API and database connection.

        </div>
      `;

    }

    renderBabyCare();

    console.error("DRS Medicine API Error:",error);

  }

}

/* =========================================
   CART MANAGEMENT
========================================= */

function addToCart(id){

  const m = medicines.find(
    x=>String(x.id)===String(id)
  );

  if(!m) return;

  if(requiresVerification(m)){

    alert(
      "This medicine requires pharmacist verification. Please contact DRS Pharmacy."
    );

    return;

  }

  const available = getStock(m);

  if(available<=0){

    alert("This medicine is currently out of stock.");

    return;

  }

  cart[id] = (cart[id] || 0)+1;

  if(cart[id]>available){

    cart[id]=available;

    alert("Available stock limit reached.");

  }

  renderCart();
  openCart();

}

function changeQty(id,delta){

  const m = medicines.find(
    x=>String(x.id)===String(id)
  );

  if(!m) return;

  cart[id]=(cart[id] || 0)+delta;

  if(cart[id]<=0){

    delete cart[id];

  }else if(cart[id]>getStock(m)){

    cart[id]=getStock(m);

    alert("Available stock limit reached.");

  }

  renderCart();

}

function renderCart(){

  const box = el("cartItems");

  if(!box) return;

  box.innerHTML="";

  let total=0;
  let count=0;

  Object.keys(cart).forEach(id=>{

    const m=medicines.find(
      x=>String(x.id)===String(id)
    );

    if(!m) return;

    const qty=cart[id];
    const price=getPrice(m);

    total+=qty*price;
    count+=qty;

    const row=document.createElement("div");
    row.className="cart-row";

    const info=document.createElement("div");

    info.textContent=
      getName(m)+" · "+money(price);

    const controls=document.createElement("div");
    controls.className="qty";

    const minus=document.createElement("button");
    minus.type="button";
    minus.textContent="−";

    minus.addEventListener("click",()=>{
      changeQty(id,-1);
    });

    const number=document.createElement("strong");
    number.textContent=qty;

    const plus=document.createElement("button");
    plus.type="button";
    plus.textContent="+";

    plus.addEventListener("click",()=>{
      changeQty(id,1);
    });

    controls.append(minus,number,plus);

    row.append(info,controls);

    box.append(row);

  });

  if(!count){

    box.innerHTML=`
      <div class="drs-cart-empty">
        <span>🛒</span>
        Your shopping bag is empty.<br>
        Explore medicines to get started.
      </div>
    `;

  }

  el("cartCount").textContent=count;

  el("cartTotal").textContent=total.toFixed(2);

}

function openCart(){

  el("drawer").classList.add("open");

  el("overlay").classList.add("open");

}

function closeCart(){

  el("drawer").classList.remove("open");

  el("overlay").classList.remove("open");

}

/* =========================================
   ORDER REQUEST - WHATSAPP
========================================= */

function submitOrder(e){

  e.preventDefault();

  if(!Object.keys(cart).length){

    alert("Please add medicines first.");

    return;

  }

  const name=el("customerName").value.trim();

  const phone=el("customerPhone").value.trim();

  const address=el("customerAddress").value.trim();

  if(!name){

    alert("Please enter customer name.");

    return;

  }

  if(!/^[0-9]{10}$/.test(phone)){

    alert("Enter a valid 10-digit mobile number.");

    return;

  }

  if(!address){

    alert("Please enter delivery address.");

    return;

  }

  let total=0;

  const lines=Object.keys(cart).map(id=>{

    const m=medicines.find(
      x=>String(x.id)===String(id)
    );

    if(!m) return "";

    const price=getPrice(m)*cart[id];

    total+=price;

    return (
      getName(m)+
      " x "+cart[id]+
      " = "+money(price)
    );

  }).filter(Boolean).join("\n");

  const message=
    "NEW ONLINE DRS ORDER REQUEST\n\n"+
    lines+
    "\n\nTotal: "+money(total)+
    "\nCustomer: "+name+
    "\nMobile: "+phone+
    "\nAddress: "+address+
    "\n\nPlease confirm stock and order availability.\n"+
    "Order is subject to pharmacy confirmation and applicable prescription verification.";

  window.open(
    "https://wa.me/"+PHONE+
    "?text="+encodeURIComponent(message),
    "_blank"
  );

}

/* =========================================
   PRESCRIPTION ASSISTANCE
========================================= */

function setupPrescription(){

  const fileInput=el("prescriptionFile");

  if(!fileInput) return;

  fileInput.addEventListener("change",()=>{

    const file=fileInput.files[0];

    if(!file){

      el("fileName").textContent="No file selected";

      return;

    }

    const allowed=[
      "image/jpeg",
      "image/png",
      "application/pdf"
    ];

    if(
      !allowed.includes(file.type) ||
      file.size>5*1024*1024
    ){

      alert(
        "Select JPG, PNG or PDF file up to 5 MB."
      );

      fileInput.value="";

      el("fileName").textContent="No file selected";

      return;

    }

    el("fileName").textContent=
      "Selected: "+file.name+
      " · Attach manually in WhatsApp";

  });

  el("sendPrescriptionBtn").addEventListener("click",()=>{

    const patient=el("patientName").value.trim();

    const mobile=el("patientMobile").value.trim();

    if(!patient){

      alert("Enter patient name.");

      return;

    }

    if(!/^[0-9]{10}$/.test(mobile)){

      alert("Enter a valid 10-digit mobile number.");

      return;

    }

    if(!fileInput.files[0]){

      alert("Please select your prescription.");

      return;

    }

    const message=
      "Hello DRS Pharmacy,\n"+
      "Patient: "+patient+
      "\nMobile: "+mobile+
      "\nI will attach my prescription file in this chat.";

    window.open(
      "https://wa.me/"+PHONE+
      "?text="+encodeURIComponent(message),
      "_blank"
    );

  });

}

/* =========================================
   EVENT HANDLERS
========================================= */

function setupEvents(){

  const search=el("search");

  if(search){

    search.addEventListener("input",()=>{

      if(!search.value.trim()){

        expandedSchedules.clear();

      }

      renderMedicines();

    });

  }

  el("scheduleContainer").addEventListener("click",e=>{

    const scheduleButton=e.target.closest("[data-schedule]");

    if(scheduleButton){

      toggleSchedule(scheduleButton.dataset.schedule);

      return;

    }

    const addButton=e.target.closest("[data-add-id]");

    if(addButton){

      addToCart(addButton.dataset.addId);

    }

  });

  el("babyCategoryGrid").addEventListener("click",e=>{

    const button=e.target.closest("[data-baby-category]");

    if(!button) return;

    selectedBabyCategory=button.dataset.babyCategory;

    renderBabyCare();

  });

  el("babyProductArea").addEventListener("click",e=>{

    const button=e.target.closest("[data-baby-enquiry]");

    if(button){

      babyEnquiry(button.dataset.babyEnquiry);

    }

  });

  el("openCartBtn").addEventListener("click",openCart);

  el("closeCartBtn").addEventListener("click",closeCart);

  el("overlay").addEventListener("click",closeCart);

  el("orderForm").addEventListener("submit",submitOrder);

  setupPrescription();

}

/* =========================================
   INITIALISE ONLINE DRS
========================================= */

document.addEventListener("DOMContentLoaded",()=>{

  setupEvents();

  renderCart();

  loadMedicines();

});
