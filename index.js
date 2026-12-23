
const json = (data, status = 200, extraHeaders = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "same-origin",
      ...extraHeaders
    }
  });

const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();
const enc = new TextEncoder();

const b64 = b => {
  const bytes = new Uint8Array(b);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
};

const hex = b =>
  [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");

async function sha(s) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}

// Cloudflare Workers supports PBKDF2 up to 100,000 iterations.
async function derive(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  return b64(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: enc.encode(salt),
        iterations: 100000,
        hash: "SHA-256"
      },
      key,
      256
    )
  );
}

function cookie(token) {
  return `drs_session=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`;
}

async function currentUser(req, env) {
  const token = (req.headers.get("Cookie") || "")
    .split(";")
    .map(x => x.trim())
    .find(x => x.startsWith("drs_session="))
    ?.slice(12);

  if (!token) return null;

  const s = await env.DB.prepare(
    "SELECT users.id,users.username,users.role FROM sessions JOIN users ON users.id=sessions.user_id WHERE token_hash=? AND expires_at>?"
  ).bind(await sha(token), now()).first();

  return s || null;
}

async function audit(env, u, action, entity = null, entityId = null, details = null) {
  await env.DB.prepare(
    "INSERT INTO audit_log(id,user_id,action,entity,entity_id,details,created_at) VALUES(?,?,?,?,?,?,?)"
  ).bind(
    id(),
    u?.id || null,
    action,
    entity,
    entityId,
    details ? JSON.stringify(details) : null,
    now()
  ).run();
}

async function body(req) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function cleanText(v, max = 200) {
  return String(v ?? "").trim().slice(0, max);
}

function parseJsonText(text) {
  let s = String(text || "").trim();
  s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");

  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");

  if (first < 0 || last < first) {
    throw new Error("OCR did not return valid JSON.");
  }

  return JSON.parse(s.slice(first, last + 1));
}

function getResponseText(data) {
  if (typeof data.output_text === "string") return data.output_text;

  const parts = [];
  for (const item of data.output || []) {
    for (const content of item.content || []) {
      if (content.type === "output_text" && content.text) {
        parts.push(content.text);
      }
    }
  }

  return parts.join("\n");
}

async function scanPurchaseInvoice(req, env, u) {
  if (!env.OPENAI_API_KEY) {
    return json({ error: "OPENAI_API_KEY secret is not configured in Worker." }, 503);
  }

  const form = await req.formData();
  const file = form.get("file");

  if (!file || typeof file.arrayBuffer !== "function") {
    return json({ error: "Please select an invoice photo or PDF." }, 400);
  }

  if (!file.size || file.size > 15 * 1024 * 1024) {
    return json({ error: "File must be smaller than 15 MB." }, 400);
  }

  const mime = String(file.type || "").toLowerCase();
  const isPdf = mime === "application/pdf";
  const isImage = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ].includes(mime);

  if (!isPdf && !isImage) {
    return json({
      error: "Supported formats: JPG, PNG, WEBP and PDF."
    }, 400);
  }

  const bytes = await file.arrayBuffer();
  const fileData = `data:${mime};base64,${b64(bytes)}`;

  const prompt = `
Read this pharmacy supplier purchase invoice carefully.

Return ONLY valid JSON. Do not include markdown or explanations.

Required JSON structure:
{
  "supplier_name": null,
  "invoice_no": null,
  "invoice_date": null,
  "invoice_total": null,
  "items": [
    {
      "medicine_name": null,
      "pack": null,
      "quantity": null,
      "free_quantity": 0,
      "total_received_quantity": null,
      "batch_no": null,
      "expiry": null,
      "mrp": null,
      "purchase_rate": null,
      "discount_percent": null,
      "gst_percent": null,
      "line_amount": null
    }
  ]
}

Rules:
- Extract every medicine line item visible on the invoice.
- Do not skip rows.
- Do not invent missing values. Use null when a value is unreadable or absent.
- quantity means paid/purchased quantity.
- free_quantity means bonus/free quantity.
- total_received_quantity = quantity + free_quantity.
- Keep medicine names as printed, without guessing a different medicine.
- Extract batch number and expiry carefully.
- Return invoice_date in YYYY-MM-DD format only when clearly identifiable.
- Return numeric values as numbers, not strings.
- Do not confuse MRP with purchase rate.
- Do not confuse invoice total with individual line amount.
- If a value is unclear, use null.
`;

  const content = isPdf
    ? [
        {
          type: "input_file",
          filename: cleanText(file.name, 120) || "invoice.pdf",
          file_data: fileData
        },
        { type: "input_text", text: prompt }
      ]
    : [
        {
          type: "input_image",
          image_url: fileData,
          detail: "high"
        },
        { type: "input_text", text: prompt }
      ];

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: env.OCR_MODEL || "gpt-4o",
      input: [
        {
          role: "user",
          content
        }
      ]
    })
  });

  const result = await response.json();

  if (!response.ok) {
    return json({
      error: "Invoice OCR service failed.",
      detail: result.error?.message || "OpenAI API request failed."
    }, 502);
  }

  let extracted;

  try {
    extracted = parseJsonText(getResponseText(result));
  } catch (e) {
    return json({
      error: "Could not read invoice data. Please upload a clearer image.",
      detail: String(e)
    }, 422);
  }

  if (!Array.isArray(extracted.items)) {
    return json({ error: "OCR response did not contain invoice items." }, 422);
  }

  const items = [];

  for (let i = 0; i < extracted.items.length; i++) {
    const x = extracted.items[i] || {};
    const medicineName = cleanText(x.medicine_name, 200);
    const batchNo = cleanText(x.batch_no, 100);

    let matches = [];

    if (medicineName && batchNo) {
      const found = await env.DB.prepare(
        "SELECT id,name,batch_no,expiry,quantity,mrp,purchase_price FROM medicines WHERE lower(trim(name))=lower(trim(?)) AND trim(batch_no)=trim(?) LIMIT 5"
      ).bind(medicineName, batchNo).all();

      matches = found.results || [];
    }

    const quantity = x.quantity == null ? null : num(x.quantity);
    const freeQuantity = num(x.free_quantity);
    const totalReceived = x.total_received_quantity == null
      ? (quantity == null ? null : quantity + freeQuantity)
      : num(x.total_received_quantity);

    items.push({
      line_no: i + 1,
      medicine_name: medicineName || null,
      pack: x.pack == null ? null : num(x.pack),
      quantity,
      free_quantity: freeQuantity,
      total_received_quantity: totalReceived,
      batch_no: batchNo || null,
      expiry: cleanText(x.expiry, 30) || null,
      mrp: x.mrp == null ? null : num(x.mrp),
      purchase_rate: x.purchase_rate == null ? null : num(x.purchase_rate),
      discount_percent: x.discount_percent == null ? null : num(x.discount_percent),
      gst_percent: x.gst_percent == null ? null : num(x.gst_percent),
      line_amount: x.line_amount == null ? null : num(x.line_amount),
      match_status: matches.length === 1
        ? "matched"
        : matches.length > 1
          ? "multiple_matches"
          : "not_found",
      medicine_id: matches.length === 1 ? matches[0].id : null,
      match_candidates: matches
    });
  }

  await audit(env, u, "purchase_invoice.scan", "purchase_invoice", null, {
    filename: cleanText(file.name, 120),
    item_count: items.length
  });

  return json({
    ok: true,
    invoice: {
      supplier_name: cleanText(extracted.supplier_name, 200) || null,
      invoice_no: cleanText(extracted.invoice_no, 100) || null,
      invoice_date: cleanText(extracted.invoice_date, 30) || null,
      invoice_total: extracted.invoice_total == null
        ? null
        : num(extracted.invoice_total)
    },
    items
  });
}

async function confirmPurchaseInvoice(req, env, u) {
  const b = await body(req);
  const invoice = b.invoice || b;

  const invoiceNo = cleanText(invoice.invoice_no, 100);
  const invoiceDate = cleanText(invoice.invoice_date, 30);
  const items = Array.isArray(b.items) ? b.items : invoice.items;

  if (!invoiceNo) {
    return json({ error: "Invoice number is required." }, 400);
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate)) {
    return json({ error: "Invoice date must be YYYY-MM-DD." }, 400);
  }

  if (!Array.isArray(items) || !items.length) {
    return json({ error: "Invoice items are required." }, 400);
  }

  if (items.length > 300) {
    return json({ error: "Too many invoice items." }, 400);
  }

  const duplicate = await env.DB.prepare(
    "SELECT invoice_no FROM drs_purchase_invoice_headers WHERE invoice_no=?"
  ).bind(invoiceNo).first();

  if (duplicate) {
    return json({
      error: "This purchase invoice number has already been saved.",
      duplicate: true
    }, 409);
  }

  const checked = [];
  let purchasedQty = 0;
  let freeQty = 0;
  let invoiceAmount = 0;

  for (let i = 0; i < items.length; i++) {
    const x = items[i] || {};
    const medicineName = cleanText(x.medicine_name, 200);
    const batchNo = cleanText(x.batch_no, 100);
    const expiry = cleanText(x.expiry, 30);

    const quantity = num(x.quantity);
    const freeQuantity = num(x.free_quantity);
    const totalReceived = x.total_received_quantity == null
      ? quantity + freeQuantity
      : num(x.total_received_quantity);

    const purchaseRate = num(x.purchase_rate);
    const mrp = x.mrp == null ? null : num(x.mrp);
    const gst = x.gst_percent == null ? null : num(x.gst_percent);
    const discount = x.discount_percent == null ? null : num(x.discount_percent);
    const lineAmount = x.line_amount == null
      ? quantity * purchaseRate
      : num(x.line_amount);

    if (!medicineName || !batchNo || !expiry) {
      return json({
        error: `Line ${i + 1}: medicine name, batch and expiry are required.`
      }, 400);
    }

    if (
      quantity < 0 ||
      freeQuantity < 0 ||
      totalReceived <= 0 ||
      purchaseRate < 0 ||
      (mrp !== null && mrp < 0)
    ) {
      return json({ error: `Line ${i + 1}: invalid quantity or price.` }, 400);
    }

    if (Math.abs(totalReceived - (quantity + freeQuantity)) > 0.0001) {
      return json({
        error: `Line ${i + 1}: received quantity must equal paid quantity plus free quantity.`
      }, 400);
    }

    let med = null;

    if (x.medicine_id) {
      med = await env.DB.prepare(
        "SELECT * FROM medicines WHERE id=? AND lower(trim(name))=lower(trim(?)) AND trim(batch_no)=trim(?)"
      ).bind(x.medicine_id, medicineName, batchNo).first();
    } else {
      const found = await env.DB.prepare(
        "SELECT * FROM medicines WHERE lower(trim(name))=lower(trim(?)) AND trim(batch_no)=trim(?) LIMIT 2"
      ).bind(medicineName, batchNo).all();

      if (found.results?.length === 1) med = found.results[0];

      if (found.results?.length > 1) {
        return json({
          error: `Line ${i + 1}: more than one medicine has this exact name and batch. Select the correct medicine record.`,
          medicine_name: medicineName,
          batch_no: batchNo
        }, 409);
      }
    }

    if (!med) {
      return json({
        error: `Line ${i + 1}: medicine not found for exact name and batch. Add or match the medicine first.`,
        medicine_name: medicineName,
        batch_no: batchNo
      }, 409);
    }

    checked.push({
      itemId: id(),
      lineNo: i + 1,
      med,
      medicineName,
      batchNo,
      expiry,
      quantity,
      freeQuantity,
      totalReceived,
      purchaseRate,
      mrp,
      gst,
      discount,
      lineAmount,
      pack: x.pack == null ? null : num(x.pack)
    });

    purchasedQty += quantity;
    freeQty += freeQuantity;
    invoiceAmount += lineAmount;
  }

  const statements = [];

  statements.push(
    env.DB.prepare(
      "INSERT INTO drs_purchase_invoice_headers(invoice_no,invoice_date,line_count,purchased_qty,free_qty,invoice_amount,source,created_at) VALUES(?,?,?,?,?,?,?,?)"
    ).bind(
      invoiceNo,
      invoiceDate,
      checked.length,
      purchasedQty,
      freeQty,
      invoice.invoice_total == null ? invoiceAmount : num(invoice.invoice_total),
      "Bill photo",
      now()
    )
  );

  for (const x of checked) {
    statements.push(
      env.DB.prepare(
        "INSERT INTO drs_purchase_invoice_items(item_id,invoice_no,line_no,medicine_name,pack,quantity,free_quantity,total_received_quantity,batch_no,expiry,mrp,purchase_rate,discount_percent,gst_percent,line_amount,source,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
      ).bind(
        x.itemId,
        invoiceNo,
        x.lineNo,
        x.medicineName,
        x.pack,
        x.quantity,
        x.freeQuantity,
        x.totalReceived,
        x.batchNo,
        x.expiry,
        x.mrp,
        x.purchaseRate,
        x.discount,
        x.gst,
        x.lineAmount,
        "Bill photo",
        now()
      )
    );

    // This table has no purchase trigger, so stock is updated explicitly here.
    statements.push(
      env.DB.prepare(
        "UPDATE medicines SET quantity=quantity+?,purchase_price=?,mrp=COALESCE(?,mrp),gst_rate=COALESCE(?,gst_rate),expiry=?,updated_at=? WHERE id=?"
      ).bind(
        x.totalReceived,
        x.purchaseRate,
        x.mrp,
        x.gst,
        x.expiry,
        now(),
        x.med.id
      )
    );

    statements.push(
      env.DB.prepare(
        "INSERT INTO stock_movements(id,medicine_id,movement_type,batch_no,expiry_date,quantity,unit_cost,reference_type,reference_id,notes,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)"
      ).bind(
        id(),
        x.med.id,
        "PURCHASE",
        x.batchNo,
        x.expiry,
        x.totalReceived,
        x.purchaseRate,
        "PURCHASE_INVOICE",
        invoiceNo,
        `Supplier invoice ${invoiceNo}; paid qty ${x.quantity}; free qty ${x.freeQuantity}`,
        u.id,
        now()
      )
    );
  }

  try {
    // D1 batch executes the statements transactionally.
    await env.DB.batch(statements);
  } catch (e) {
    const message = String(e?.message || e);

    if (
      message.toLowerCase().includes("unique") ||
      message.toLowerCase().includes("primary key")
    ) {
      return json({
        error: "This invoice number or invoice item has already been saved.",
        duplicate: true
      }, 409);
    }

    throw e;
  }

  await audit(env, u, "purchase_invoice.confirm", "purchase_invoice", invoiceNo, {
    line_count: checked.length,
    purchased_qty: purchasedQty,
    free_qty: freeQty,
    invoice_amount: invoiceAmount
  });

  return json({
    ok: true,
    invoice_no: invoiceNo,
    line_count: checked.length,
    purchased_qty: purchasedQty,
    free_qty: freeQty,
    total_stock_added: purchasedQty + freeQty,
    invoice_amount: invoice.invoice_total == null
      ? invoiceAmount
      : num(invoice.invoice_total)
  }, 201);
}

async function handle(req, env) {
  const url = new URL(req.url);
  const p = url.pathname;
  const method = req.method;

  if (p === "/api/health") {
    return json({
      ok: true,
      service: "DRS Pharmacy API",
      time: now(),
      mode: "test"
    });
  }

  if (p === "/api/prescriptions" && method === "POST") {
    return json({
      error: "Prescription file upload is disabled until private encrypted file storage is configured and tested."
    }, 503);
  }

  if (p === "/api/prescription-status" && method === "GET") {
    const phone = url.searchParams.get("phone") || "";

    if (!/^[0-9+\-\s]{8,16}$/.test(phone)) {
      return json({ error: "Valid phone required" }, 400);
    }

    const rows = await env.DB.prepare(
      "SELECT id,status,created_at,updated_at FROM prescriptions WHERE phone=? ORDER BY created_at DESC LIMIT 20"
    ).bind(phone).all();

    return json({ items: rows.results });
  }

  if (p === "/api/auth/setup" && method === "POST") {
    if (!env.BOOTSTRAP_SECRET) {
      return json({
        error: "Set BOOTSTRAP_SECRET in Worker secrets first."
      }, 503);
    }

    const b = await body(req);
    const secret = String(b.secret || "");
    const username = String(b.username || "").trim();
    const password = String(b.password || "");

    if (await sha(secret) !== await sha(env.BOOTSTRAP_SECRET)) {
      return json({ error: "Setup secret incorrect" }, 403);
    }

    const count = await env.DB.prepare(
      "SELECT COUNT(*) n FROM users"
    ).first();

    if (count.n > 0) {
      return json({ error: "Admin already initialized" }, 409);
    }

    if (
      !/^[a-zA-Z0-9_.-]{4,40}$/.test(username) ||
      password.length < 12
    ) {
      return json({
        error: "Username 4-40 chars; password minimum 12 chars."
      }, 400);
    }

    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await derive(password, salt);

    await env.DB.prepare(
      "INSERT INTO users(id,username,password_hash,salt,role,created_at) VALUES(?,?,?,?,'admin',?)"
    ).bind(id(), username, hash, salt, now()).run();

    return json({
      ok: true,
      message: "Admin created. Remove BOOTSTRAP_SECRET from Worker after setup."
    }, 201);
  }

  if (p === "/api/auth/login" && method === "POST") {
    const b = await body(req);

    const u = await env.DB.prepare(
      "SELECT * FROM users WHERE username=?"
    ).bind(String(b.username || "")).first();

    if (!u || await derive(String(b.password || ""), u.salt) !== u.password_hash) {
      return json({ error: "Invalid login" }, 401);
    }

    const token = b64(crypto.getRandomValues(new Uint8Array(32)));
    const expiry = new Date(Date.now() + 12 * 3600e3).toISOString();

    await env.DB.prepare(
      "INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)"
    ).bind(await sha(token), u.id, expiry, now()).run();

    return json(
      { ok: true, user: { username: u.username, role: u.role } },
      200,
      { "set-cookie": cookie(token) }
    );
  }

  if (p === "/api/auth/logout" && method === "POST") {
    const token = (req.headers.get("Cookie") || "")
      .split(";")
      .map(x => x.trim())
      .find(x => x.startsWith("drs_session="))
      ?.slice(12);

    if (token) {
      await env.DB.prepare(
        "DELETE FROM sessions WHERE token_hash=?"
      ).bind(await sha(token)).run();
    }

    return json(
      { ok: true },
      200,
      {
        "set-cookie":
          "drs_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"
      }
    );
  }

  const u = await currentUser(req, env);

  if (!u) return json({ error: "Login required" }, 401);

  if (p === "/api/me") return json({ user: u });

  // Purchase invoice photo/PDF OCR. Does not change stock.
  if (p === "/api/purchase-invoices/scan" && method === "POST") {
    return scanPurchaseInvoice(req, env, u);
  }

  // Saves reviewed invoice and updates stock exactly once.
  if (p === "/api/purchase-invoices/confirm" && method === "POST") {
    return confirmPurchaseInvoice(req, env, u);
  }

  if (p === "/api/dashboard" && method === "GET") {
    const [sales, rx, low, exp] = await Promise.all([
      env.DB.prepare(
        "SELECT COALESCE(SUM(grand_total),0) total,COUNT(*) bills FROM invoices WHERE date(created_at)=date('now','localtime') AND status='paid'"
      ).first(),
      env.DB.prepare(
        "SELECT COUNT(*) n FROM prescriptions WHERE status='new'"
      ).first(),
      env.DB.prepare(
        "SELECT COUNT(*) n FROM medicines WHERE quantity<=reorder_level"
      ).first(),
      env.DB.prepare(
        "SELECT COUNT(*) n FROM medicines WHERE expiry<=date('now','+90 day')"
      ).first()
    ]);

    return json({
      sales,
      rx: rx.n,
      low: low.n,
      exp: exp.n
    });
  }

  if (p === "/api/medicines" && method === "GET") {
    const q = "%" + (url.searchParams.get("q") || "") + "%";

    const r = await env.DB.prepare(
      "SELECT * FROM medicines WHERE name LIKE ? OR batch_no LIKE ? ORDER BY name,batch_no LIMIT 500"
    ).bind(q, q).all();

    return json({ items: r.results });
  }

  if (p === "/api/medicines" && method === "POST") {
    const b = await body(req);

    if (!b.name || !b.batch_no || !b.expiry) {
      return json({
        error: "Medicine name, batch and expiry required"
      }, 400);
    }

    const mid = id();

    await env.DB.prepare(
      "INSERT INTO medicines(id,name,generic_name,manufacturer,batch_no,expiry,hsn,gst_rate,purchase_price,selling_price,quantity,reorder_level,barcode,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
    ).bind(
      mid,
      String(b.name),
      b.generic_name || "",
      b.manufacturer || "",
      String(b.batch_no),
      String(b.expiry),
      b.hsn || "",
      num(b.gst_rate),
      num(b.purchase_price),
      num(b.selling_price),
      num(b.quantity),
      num(b.reorder_level),
      b.barcode || "",
      now(),
      now()
    ).run();

    await audit(env, u, "medicine.create", "medicine", mid, {
      name: b.name
    });

    return json({ ok: true, id: mid }, 201);
  }

  if (p.startsWith("/api/medicines/") && method === "PATCH") {
    const mid = p.split("/").pop();
    const b = await body(req);

    const fields = [
      "name", "generic_name", "manufacturer", "batch_no", "expiry",
      "hsn", "gst_rate", "purchase_price", "selling_price",
      "quantity", "reorder_level", "barcode"
    ];

    const sets = [];
    const vals = [];

    for (const f of fields) {
      if (b[f] !== undefined) {
        sets.push(`${f}=?`);
        vals.push(
          [
            "gst_rate", "purchase_price", "selling_price",
            "quantity", "reorder_level"
          ].includes(f) ? num(b[f]) : b[f]
        );
      }
    }

    if (!sets.length) return json({ error: "No changes" }, 400);

    sets.push("updated_at=?");
    vals.push(now(), mid);

    await env.DB.prepare(
      `UPDATE medicines SET ${sets.join(",")} WHERE id=?`
    ).bind(...vals).run();

    await audit(env, u, "medicine.update", "medicine", mid, b);

    return json({ ok: true });
  }

  if (p === "/api/suppliers" && method === "GET") {
    const r = await env.DB.prepare(
      "SELECT * FROM suppliers ORDER BY name"
    ).all();

    return json({ items: r.results });
  }

  if (p === "/api/suppliers" && method === "POST") {
    const b = await body(req);

    if (!b.name) return json({ error: "Supplier name required" }, 400);

    const sid = id();

    await env.DB.prepare(
      "INSERT INTO suppliers(id,name,phone,gstin,address,created_at) VALUES(?,?,?,?,?,?)"
    ).bind(
      sid,
      b.name,
      b.phone || "",
      b.gstin || "",
      b.address || "",
      now()
    ).run();

    await audit(env, u, "supplier.create", "supplier", sid);

    return json({ ok: true, id: sid }, 201);
  }

  if (p === "/api/purchases" && method === "POST") {
    const b = await body(req);

    if (!Array.isArray(b.items) || !b.items.length) {
      return json({ error: "Purchase items required" }, 400);
    }

    for (const x of b.items) {
      const med = await env.DB.prepare(
        "SELECT id FROM medicines WHERE id=?"
      ).bind(x.medicine_id).first();

      if (!med) return json({ error: "Unknown medicine in purchase" }, 400);

      if (num(x.quantity) <= 0 || num(x.purchase_price) < 0) {
        return json({ error: "Invalid purchase quantity or price" }, 400);
      }
    }

    const pid = id();

    const total = b.items.reduce(
      (s, x) =>
        s + num(x.quantity) * num(x.purchase_price) *
        (1 + num(x.gst_rate) / 100),
      0
    );

    await env.DB.prepare(
      "INSERT INTO purchases(id,supplier_id,invoice_no,purchase_date,total,notes,created_at) VALUES(?,?,?,?,?,?,?)"
    ).bind(
      pid,
      b.supplier_id || null,
      b.invoice_no || "",
      b.purchase_date || now().slice(0, 10),
      total,
      b.notes || "",
      now()
    ).run();

    const stmts = [];

    for (const x of b.items) {
      const qty = num(x.quantity);
      const price = num(x.purchase_price);
      const gst = num(x.gst_rate);

      stmts.push(
        env.DB.prepare(
          "INSERT INTO purchase_items(id,purchase_id,medicine_id,quantity,purchase_price,gst_rate,line_total) VALUES(?,?,?,?,?,?,?)"
        ).bind(
          id(),
          pid,
          x.medicine_id,
          qty,
          price,
          gst,
          qty * price * (1 + gst / 100)
        )
      );
    }

    // Existing D1 purchase_items trigger updates stock.
    await env.DB.batch(stmts);

    await audit(env, u, "purchase.create", "purchase", pid, { total });

    return json({ ok: true, id: pid, total }, 201);
  }

  if (p === "/api/invoices" && method === "POST") {
    const b = await body(req);

    if (!Array.isArray(b.items) || !b.items.length || !b.customer_name) {
      return json({
        error: "Customer and invoice items required"
      }, 400);
    }

    const checked = [];
    let subtotal = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    for (const x of b.items) {
      const m = await env.DB.prepare(
        "SELECT * FROM medicines WHERE id=?"
      ).bind(x.medicine_id).first();

      const q = num(x.quantity);

      if (!m || q <= 0 || m.quantity < q) {
        return json({
          error: `Insufficient stock or medicine missing: ${m?.name || "item"}`
        }, 409);
      }

      if (m.expiry < now().slice(0, 10)) {
        return json({
          error: `Expired batch cannot be billed: ${m.name}`
        }, 409);
      }

      const taxable = q * num(m.selling_price);
      const tax = taxable * num(m.gst_rate) / 100;

      subtotal += taxable;

      if (b.supply_type === "inter") igst += tax;
      else {
        cgst += tax / 2;
        sgst += tax / 2;
      }

      checked.push({ m, q, taxable, tax });
    }

    const discount = Math.min(
      subtotal,
      Math.max(0, num(b.discount))
    );

    const discountFactor = subtotal > 0
      ? (subtotal - discount) / subtotal
      : 1;

    cgst = 0;
    sgst = 0;
    igst = 0;

    for (const x of checked) {
      x.taxable = Number((x.taxable * discountFactor).toFixed(2));
      x.tax = Number(
        (x.taxable * num(x.m.gst_rate) / 100).toFixed(2)
      );

      if (b.supply_type === "inter") igst += x.tax;
      else {
        cgst += x.tax / 2;
        sgst += x.tax / 2;
      }
    }

    cgst = Number(cgst.toFixed(2));
    sgst = Number(sgst.toFixed(2));
    igst = Number(igst.toFixed(2));

    const grand = Number(
      Math.max(0, subtotal - discount + cgst + sgst + igst).toFixed(2)
    );

    const iid = id();

    await env.DB.prepare(
      "UPDATE counters SET value=value+1 WHERE key='invoice'"
    ).run();

    const c = await env.DB.prepare(
      "SELECT value FROM counters WHERE key='invoice'"
    ).first();

    const invoiceNo =
      `DRS-${new Date().getFullYear()}-${String(c.value).padStart(5, "0")}`;

    await env.DB.prepare(
      "INSERT INTO invoices(id,invoice_no,customer_name,customer_phone,place_of_supply,supply_type,subtotal,discount,cgst,sgst,igst,grand_total,payment_mode,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'paid',?)"
    ).bind(
      iid,
      invoiceNo,
      b.customer_name,
      b.customer_phone || "",
      b.place_of_supply || "Rajasthan",
      b.supply_type === "inter" ? "inter" : "intra",
      subtotal,
      discount,
      cgst,
      sgst,
      igst,
      grand,
      b.payment_mode || "Cash",
      now()
    ).run();

    const stmts = [];

    for (const x of checked) {
      const m = x.m;
      const tc = b.supply_type === "inter" ? 0 : x.tax / 2;
      const ti = b.supply_type === "inter" ? x.tax : 0;

      stmts.push(
        env.DB.prepare(
          "INSERT INTO invoice_items(id,invoice_id,medicine_id,medicine_name,batch_no,hsn,quantity,rate,gst_rate,taxable,cgst,sgst,igst,line_total) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
        ).bind(
          id(),
          iid,
          m.id,
          m.name,
          m.batch_no,
          m.hsn,
          x.q,
          m.selling_price,
          m.gst_rate,
          x.taxable,
          tc,
          tc,
          ti,
          x.taxable + x.tax
        )
      );
    }

    // Existing D1 invoice_items trigger deducts stock.
    await env.DB.batch(stmts);

    await audit(env, u, "invoice.create", "invoice", iid, {
      invoiceNo,
      grand
    });

    return json({
      ok: true,
      id: iid,
      invoice_no: invoiceNo,
      subtotal,
      discount,
      cgst,
      sgst,
      igst,
      grand_total: grand
    }, 201);
  }

  if (p === "/api/invoices" && method === "GET") {
    const r = await env.DB.prepare(
      "SELECT * FROM invoices ORDER BY created_at DESC LIMIT 300"
    ).all();

    return json({ items: r.results });
  }

  if (p.startsWith("/api/invoices/") && method === "GET") {
    const iid = p.split("/").pop();

    const inv = await env.DB.prepare(
      "SELECT * FROM invoices WHERE id=?"
    ).bind(iid).first();

    if (!inv) return json({ error: "Not found" }, 404);

    const items = await env.DB.prepare(
      "SELECT * FROM invoice_items WHERE invoice_id=?"
    ).bind(iid).all();

    return json({
      invoice: inv,
      items: items.results
    });
  }

  if (p === "/api/prescriptions" && method === "GET") {
    const r = await env.DB.prepare(
      "SELECT id,customer_name,phone,original_name,status,admin_note,created_at FROM prescriptions ORDER BY created_at DESC LIMIT 300"
    ).all();

    return json({ items: r.results });
  }

  if (p.startsWith("/api/prescriptions/") && method === "PATCH") {
    const pid = p.split("/").pop();
    const b = await body(req);

    if (!["new", "reviewing", "contacted", "completed", "rejected"].includes(b.status)) {
      return json({ error: "Invalid status" }, 400);
    }

    await env.DB.prepare(
      "UPDATE prescriptions SET status=?,admin_note=?,updated_at=? WHERE id=?"
    ).bind(
      b.status,
      b.admin_note || "",
      now(),
      pid
    ).run();

    await audit(env, u, "prescription.update", "prescription", pid, b);

    return json({ ok: true });
  }

  if (p === "/api/reports" && method === "GET") {
    const from = url.searchParams.get("from") || "2000-01-01";
    const to = url.searchParams.get("to") || "2999-12-31";

    const r = await env.DB.prepare(
      "SELECT date(created_at) day,COUNT(*) bills,SUM(subtotal) subtotal,SUM(cgst+sgst+igst) tax,SUM(grand_total) total FROM invoices WHERE date(created_at) BETWEEN ? AND ? AND status='paid' GROUP BY date(created_at) ORDER BY day DESC"
    ).bind(from, to).all();

    return json({ items: r.results });
  }

  if (p === "/api/settings" && method === "GET") {
    const r = await env.DB.prepare(
      "SELECT key,value FROM settings"
    ).all();

    return json({
      settings: Object.fromEntries(
        r.results.map(x => [x.key, x.value])
      )
    });
  }

  if (p === "/api/settings" && method === "PUT") {
    const b = await body(req);

    for (const [k, v] of Object.entries(b)) {
      if (!/^[a-z_]{2,40}$/.test(k)) continue;

      await env.DB.prepare(
        "INSERT INTO settings(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at"
      ).bind(k, String(v), now()).run();
    }

    await audit(env, u, "settings.update", "settings", null, b);

    return json({ ok: true });
  }

  if (p === "/api/audit" && method === "GET") {
    const r = await env.DB.prepare(
      "SELECT action,entity,entity_id,details,created_at FROM audit_log ORDER BY created_at DESC LIMIT 200"
    ).all();

    return json({ items: r.results });
  }

  return json({ error: "Not found" }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);

    if (url.pathname.startsWith("/api/")) {
      try {
        return await handle(req, env);
      } catch (e) {
        return json({
          error: "Server error",
          detail: env.ENVIRONMENT === "development"
            ? String(e?.stack || e)
            : "Check Worker logs."
        }, 500);
      }
    }

    if (req.method === "GET" && url.pathname === "/admin") {
      return env.ASSETS.fetch(
        new Request(new URL("/admin/index.html", url), req)
      );
    }

    return env.ASSETS.fetch(req);
  }
};
