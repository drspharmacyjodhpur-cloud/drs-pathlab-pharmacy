"use strict";

const $ = (id) => document.getElementById(id);
let inventoryItems = [];
let sourceInventoryItems = [];

/*
 * DRS Pharmacy: 78 bill line entries from 12 uploaded bill photos.
 * IMPORTANT: This is a browser display preview, NOT a D1 database import.
 */
const BILL_ROWS = [
["DHJD119181","17/12/2026","ATORVA 20MG TAB (1X15)",15,4,0,"IB02409B","08/29",202.54,154.31,5,617.24],
["DHJD119181","17/12/2026","CLOPIVAS AP 75 TAB(15)",15,4,0,"6EC0509","08/28",129.26,98.48,5,393.92],
["DHJD119181","17/12/2026","FLAGYL 400MG TAB 20S",20,10,0,"FLA26034","03/29",32.68,24.90,5,249],
["DHJD119181","17/12/2026","OTRIVIN PAED NASAL DROP 10ML",1,3,0,"PP26021","06/29",45.04,35.74,5,107.22],
["DHJD119181","17/12/2026","VICKS FAST RELIEF ADULT N/S",1,3,0,"PX26126","07/29",132.86,105.44,5,316.32],
["DHJD119181","17/12/2026","RZOLE DSR",10,10,0,"ICM0138","06/28",175.31,18,5,180],
["DHJD119181","17/12/2026","SN 15 PLUS TAB",10,5,1,"DS-530","03/28",120.65,91.92,5,459.60],
["DHJD119181","17/12/2026","SARIDON TAB",10,11,0,"GZ6NE069","06/29",55,40,5,440],
["DHJD119181","17/12/2026","CLOHEX ADS MOUTH WASH 80ML",1,5,0,"CDM26072","06/28",100.54,76.60,5,383],
["DHJD119181","17/12/2026","CLOHEX ADS MOUTH WASH 200ML",1,4,0,"CDM26074","07/28",297.77,226.87,5,907.48],
["DHJD119181","17/12/2026","CLOHEX ADS MOUTH WASH 200ML",1,1,0,"CDM26076","07/28",297.77,226.87,5,226.87],
["DHJD119181","17/12/2026","L HIST MON 5",15,5,0,"26860715","03/28",257.80,27.39,5,136.95],
["DHJD119181","17/12/2026","CLAVAM 625MG TAB",10,5,1,"26443076","01/28",196.73,149.89,5,749.45],
["DHJD119181","17/12/2026","CHESTON COLD TAB (1X10) WHITE",10,25,0,"CND26163","04/28",72.36,20.57,5,514.25],
["DHJD119181","17/12/2026","MUCINAC 600 TAB",10,4,0,"6SB0955","09/28",402.80,306.90,5,1227.60],
["DHJD119181","17/12/2026","SHELCAL 500 TAB 1X15",15,5,0,"JTR126089A","08/28",163.45,124.53,5,622.65],

["DHJD95971","27/10/2026","FORACORT 200 CFC FREE INH (120)",1,2,0,"6SN1383","06/29",381.76,290.87,5,581.74],
["DHJD95971","27/10/2026","FORACORT 200 ROTACAP",1,2,0,"6BA1117","04/28",184.57,140.62,5,281.24],
["DHJD95971","27/10/2026","FORACORT 400 CFC FREE INH",1,2,0,"6SN1214","05/29",434.70,331.20,5,662.40],
["DHJD95971","27/10/2026","FORACORT 400 ROTACAP",1,2,0,"6SA1783","06/28",224.27,170.87,5,341.74],
["DHJD95971","27/10/2026","SEBAMED BABY BODY MILK 400ML",1,1,0,"54275A07","05/28",1420,1002.83,18,1002.83],

["DHJD95972","27/10/2026","CLAVAM 625MG TAB",10,5,1,"26442720","12/27",196.73,149.89,5,749.45],

["DHJD113375","06/12/2026","AUGMENTIN DUO 625MG TAB (1X10)",10,6,0,"826D310","01/28",196.65,138.30,5,829.80],
["DHJD113375","06/12/2026","CARDIVAS 3.125MG TAB 15S",15,1,0,"S1H1415A","07/29",88,67.05,5,67.05],
["DHJD113375","06/12/2026","CLOHEX ADS MOUTH WASH 200ML",1,3,0,"CDM26074","07/28",297.77,226.87,5,680.61],
["DHJD113375","06/12/2026","DENTE 91 SENSITIVE TOOTHPAST",1,3,0,"EZA006","08/28",177,134.86,5,404.58],
["DHJD113375","06/12/2026","ENAFlX TOOTH PASTE 70GM",1,2,0,"B.EN26037","07/28",288,219.43,5,438.86],
["DHJD113375","06/12/2026","FOLVITE TAB",45,3,0,"RN0608","12/27",73.05,59.97,5,179.91],
["DHJD113375","06/12/2026","LIVOGEN Z TAB",15,1,0,"6203C84205","12/27",108.92,82.98,5,82.98],
["DHJD113375","06/12/2026","LOOZ SOLUTION 240ML",1,1,0,"L1526413","08/28",317.52,241.92,5,241.92],
["DHJD113375","06/12/2026","OMNIDENT T.P. 70GM",1,3,0,"OM26093","06/28",168,128,5,384],
["DHJD113375","06/12/2026","OPTINEURON INJ 3ML (1X10)",1,10,0,"A26275VP","12/27",14.30,10.90,5,109],
["DHJD113375","06/12/2026","PANTOCID HP TAB KIT",1,1,0,"FJD0024","03/28",246,187.43,5,187.43],
["DHJD113375","06/12/2026","PANTOP HP KIT (1X6)",1,1,0,"MPF261830","05/28",225,171.43,5,171.43],
["DHJD113375","06/12/2026","SHY NM PASTE 100GM",1,3,0,"B.SN26057","06/29",328,249.91,5,749.73],

["DHJD106080","21/11/2026","CHESTON COLD TAB (1X10)",10,12,0,"CND26161","04/28",72.36,21.78,5,261.36],
["DHJD106080","21/11/2026","KETOFORD-DT 10MG TAB 10S",10,20,0,"KEO603E","04/28",56,12.38,5,247.60],
["DHJD106080","21/11/2026","MOVEXX MR TAB",10,10,0,"CPLA126005","04/28",137.25,24.35,5,243.50],
["DHJD106080","21/11/2026","PHENSEDYL DX SYP 100ML",1,5,0,"PNA26106","06/28",144.49,23.44,5,117.20],
["DHJD106080","21/11/2026","REXCOF DX SYP 100ML",1,5,0,"CPL60217","04/28",145.42,31.79,5,159],

["DHJD106072","21/11/2026","CLAVAM 375MG TAB",10,1,0,"26441911","10/27",247.50,169.71,5,169.71],
["DHJD106072","21/11/2026","CLAVAM 375MG TAB",10,4,0,"26441911","10/27",247.50,169.71,5,678.84],
["DHJD106072","21/11/2026","CLAVAM 625MG TAB",20,15,3,"26442720","12/27",196.73,149.89,5,2248.35],
["DHJD106072","21/11/2026","FLAGYL 200MG TAB 20S",20,10,0,"FGA26003","12/28",17.43,13.28,5,132.80],
["DHJD106072","21/11/2026","FLAGYL 400MG TAB 20S",20,20,0,"FLA26034","03/29",32.68,24.90,5,498],
["DHJD106072","21/11/2026","FLEXON TAB (1X15)",15,9,1,"DPF260925","05/29",35.25,26.86,5,241.74],
["DHJD106072","21/11/2026","KETOROL DT TAB",15,4,0,"E2602091","08/29",201.05,153.18,5,612.72],
["DHJD106072","21/11/2026","KETOROL DT TAB",15,6,0,"E2602091","08/29",201.05,153.18,5,919.08],
["DHJD106072","21/11/2026","SM FIBRO CAP 1X20",20,2,0,"26AJ0033","08/28",367,279.62,5,559.24],

["DHJD108782","26/11/2026","DEXONA INJ 2ML (1X10)",1,1,0,"NB00249A","09/27",109.40,83.30,5,83.30],
["DHJD108782","26/11/2026","LYNX 1ML INJ",1,10,0,"SLD2613","04/29",17.30,13.18,5,131.80],
["DHJD108782","26/11/2026","MEGA CV 625MG TAB (1X10)",10,3,0,"MPG262580","12/27",190.92,116.37,5,349.11],
["DHJD108782","26/11/2026","REXIDIN-M FORTE GEL 20G",1,5,0,"26AX0078","07/28",135,102.86,5,514.30],
["DHJD108782","26/11/2026","SN 15 PLUS TAB",10,5,1,"DS-529","02/28",120.65,91.92,5,459.60],
["DHJD108782","26/11/2026","ZERODOL SP TAB (1X10)",10,5,0,"FND0726063B","01/29",150.85,114.94,5,574.70],

["DHJD111123","01/12/2026","MUCINAC 600 TAB",10,1,0,"6SB0756","07/28",402.80,306.90,5,306.90],
["DHJD111123","01/12/2026","MUCINAC 600 TAB",10,2,0,"6SB0816","08/28",402.80,306.90,5,613.80],
["DHJD111123","01/12/2026","PAN 40MG TAB",15,5,0,"26442827","12/28",192.80,146.90,5,734.50],
["DHJD111123","01/12/2026","VIGORE 100MG TAB (1X4)",4,5,0,"GHA0765","06/29",131.48,15.18,5,75.90],
["DHJD111123","01/12/2026","VIGORE 50MG TAB (1X4)",4,5,0,"GS11745","06/29",88.11,9,5,45],
["DHJD111123","01/12/2026","WIKORYL SUSP 75ML",1,5,0,"2613000839","07/29",128.95,88.43,5,442.15],

["DHJD93893","23/10/2026","SEBAMED BABY BODY LOTION 100",1,1,0,"6A195A35","05/29",590,416.67,18,416.67],
["DHJD93893","23/10/2026","UDILIV 300MG TAB (1X15)",15,2,0,"922924D7","07/29",1016.34,774.35,5,1548.70],

["DHJD117296","14/12/2026","AJADUO 25/5 TAB",10,3,0,"JC02232","07/28",214.25,163.24,5,489.72],
["DHJD117296","14/12/2026","COFSILS ORANGE RIB LOZEN",15,5,0,"6M60163","04/29",35.62,20.45,5,102.25],
["DHJD117296","14/12/2026","FLEXON TAB (1X15)",15,9,1,"DPG261153","06/29",35.25,26.86,5,241.74],
["DHJD117296","14/12/2026","MEGA CV 625MG TAB (1X10)",10,8,2,"MPH262749","01/28",190.92,145.46,5,1163.68],
["DHJD117296","14/12/2026","ORO CV 625MG",10,10,0,"BHE22AJB","03/28",195.34,52.50,5,525],
["DHJD117296","14/12/2026","VICKS BABY RUB 10ML",1,7,1,"630509","09/28",59,46.82,5,327.74],
["DHJD117296","14/12/2026","VICKS COUGH DROPS 200S",1,1,0,"6304C56703","09/28",230,182.78,5,182.78],

["DHJD116812","13/12/2026","MONTEK BL TAB (1X10)",10,5,0,"BFD0143","07/28",233,177.52,5,887.60],
["DHJD116812","13/12/2026","PREGANEWS",1,4,6,"B8HTZ206","07/29",60,45.71,5,182.84],
["DHJD116812","13/12/2026","SM FIBRO CAP 1X20",20,2,0,"26AJ0027","06/28",367,279.62,5,559.24],
["DHJD116812","13/12/2026","SM FIBRO CAP 1X20",20,3,0,"26AJ0033","08/28",367,279.62,5,838.86],

["DHJD114959","09/12/2026","CALPOL 500 + TAB 15S",15,6,0,"EA26344","07/28",14.35,10.09,5,60.54],
["DHJD114959","09/12/2026","DOLO 650 TAB 15S",15,5,1,"DOB54525","06/30",32.28,24.59,5,122.95],
["DHJD114959","09/12/2026","LYNX 2ML INJ",1,5,0,"SLB2625","05/29",27.90,21.26,5,106.30],
["DHJD114959","09/12/2026","SN 15 PLUS TAB",10,3,0,"DS-530","03/28",120.65,76.60,5,229.80]
];

const BILL_MEDICINES = BILL_ROWS.map(r => {
  const [
    invoice_no, invoice_date, name, pack_size, bill_qty, free_qty,
    batch_no, expiry_display, selling_price, purchase_price, gst_rate, line_amount
  ] = r;

  const [mm, yy] = expiry_display.split("/");

  return {
    name,
    generic_name: "",
    manufacturer: "Dhruvi Healthcare",
    batch_no,
    expiry: `20${yy}-${mm.padStart(2, "0")}-01`,
    expiry_display,
    quantity: (Number(bill_qty) + Number(free_qty)) * Number(pack_size),
    purchase_price: Number(purchase_price),
    selling_price: Number(selling_price),
    gst_rate: Number(gst_rate),
    reorder_level: 0,
    invoice_no,
    invoice_date,
    bill_qty: Number(bill_qty),
    free_qty: Number(free_qty),
    pack_size: Number(pack_size),
    line_amount: Number(line_amount)
  };
});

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

function normalizeItem(item) {
  return {
    ...item,
    name: item.name || item.medicine_name || "-",
    generic_name: item.generic_name || "",
    manufacturer: item.manufacturer || "Dhruvi Healthcare",
    expiry_display: item.expiry_display || item.expiry || "-",
    quantity: Number(item.quantity || 0),
    purchase_price: Number(item.purchase_price || 0),
    selling_price: Number(item.selling_price || 0),
    gst_rate: Number(item.gst_rate || 0),
    reorder_level: Number(item.reorder_level || 0)
  };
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
      item.generic_name || "-",
      item.manufacturer || "-",
      item.batch_no || "-",
      item.expiry_display || item.expiry || "-",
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

function isExpired(item) {
  if (!item.expiry) return false;

  const expiry = new Date(item.expiry);
  if (Number.isNaN(expiry.getTime())) return false;

  const endOfMonth = new Date(
    expiry.getFullYear(),
    expiry.getMonth() + 1,
    0
  );

  return endOfMonth < new Date();
}

function updateSummary(items) {
  const total = items.length;

  const units = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  );

  const low = items.filter(item =>
    Number(item.quantity || 0) <= Number(item.reorder_level || 0)
  ).length;

  const expired = items.filter(isExpired).length;

  if ($("totalProducts")) $("totalProducts").textContent = total;
  if ($("totalUnits")) $("totalUnits").textContent = units;
  if ($("lowStock")) $("lowStock").textContent = low;
  if ($("expiredStock")) $("expiredStock").textContent = expired;
}

function applySearch(items) {
  const query = ($("inventorySearch")?.value || "")
    .trim()
    .toLowerCase();

  if (!query) return items;

  return items.filter(item => [
    item.name,
    item.generic_name,
    item.manufacturer,
    item.batch_no,
    item.invoice_no,
    item.expiry_display
  ].some(value =>
    String(value || "").toLowerCase().includes(query)
  ));
}

function displayItems(items) {
  sourceInventoryItems = items.map(normalizeItem);
  inventoryItems = applySearch(sourceInventoryItems);

  renderInventory(inventoryItems);
  updateSummary(inventoryItems);
}

async function loadInventory() {
  showStatus("Loading inventory...");

  try {
    const query = ($("inventorySearch")?.value || "").trim();

    const data = await api(
      "/api/medicines?q=" + encodeURIComponent(query)
    );

    const apiItems = Array.isArray(data.items) ? data.items : [];

    displayItems([...apiItems, ...BILL_MEDICINES]);

    showStatus(
      `Loaded ${apiItems.length} database records + 78 bill entries (preview).`
    );

  } catch (error) {
    displayItems(BILL_MEDICINES);

    showStatus(
      "Showing 78 bill entries preview only. D1/API error: " + error.message,
      true
    );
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
    "expiry_display",
    "quantity",
    "purchase_price",
    "selling_price",
    "gst_rate",
    "invoice_no",
    "invoice_date",
    "bill_qty",
    "free_qty",
    "pack_size",
    "line_amount"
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

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function initInventory() {
  if (!$("inventoryRows")) return;

  $("refreshInventory")?.addEventListener("click", loadInventory);

  $("inventorySearch")?.addEventListener("input", () => {
    inventoryItems = applySearch(sourceInventoryItems);
    renderInventory(inventoryItems);
    updateSummary(inventoryItems);
  });

  $("exportInventory")?.addEventListener(
    "click",
    exportInventoryCSV
  );

  loadInventory();
}

document.addEventListener("DOMContentLoaded", initInventory);
