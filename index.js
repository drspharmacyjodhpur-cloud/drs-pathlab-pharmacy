
const json = (data, status=200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": "https://drspathlab.com",
    "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "access-control-allow-headers": "Content-Type, Authorization",
    "vary": "Origin"
  }
});

const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();
const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const hex = b => [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");

async function sha(s) {
  return hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));
}

async function derive(password,salt) {
  const key = await crypto.subtle.importKey(
    "raw",enc.encode(password),"PBKDF2",false,["deriveBits"]
  );
  return b64(await crypto.subtle.deriveBits({
    name:"PBKDF2",
    salt:enc.encode(salt),
    iterations:100000,
    hash:"SHA-256"
  },key,256));
}

function cookie(token) {
  return `drs_session=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`;
}

async function currentUser(req,env) {
  const token=(req.headers.get("Cookie")||"")
    .split(";").map(x=>x.trim())
    .find(x=>x.startsWith("drs_session="))?.slice(12);

  if(!token)return null;

  return await env.DB.prepare(`
    SELECT users.id,users.username,users.role
    FROM sessions JOIN users ON users.id=sessions.user_id
    WHERE token_hash=? AND expires_at>?
  `).bind(await sha(token),now()).first();
}

async function audit(env,u,action,entity=null,entityId=null,details=null) {
  await env.DB.prepare(`
    INSERT INTO audit_log
    (id,user_id,action,entity,entity_id,details,created_at)
    VALUES(?,?,?,?,?,?,?)
  `).bind(
    id(),u?.id||null,action,entity,entityId,
    details?JSON.stringify(details):null,now()
  ).run();
}

async function body(req) {
  try{return await req.json()}catch{return {}}
}

function num(v) {
  const n=Number(v);
  return Number.isFinite(n)?n:0;
}

function validDate(v) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v||"")) &&
    Number.isFinite(Date.parse(v+"T00:00:00Z"));
}

function clean(v) {
  return String(v??"").trim();
}

async function handle(req,env) {
  const url=new URL(req.url);
  const p=url.pathname;
  const method=req.method;

  if(p==="/api/health") {
    return json({ok:true,service:"DRS Pharmacy API",time:now(),mode:"test"});
  }

  // PUBLIC MEDICINE + BABY CARE CATALOGUE
  if(p==="/api/public/medicines"&&method==="GET") {
    const search=clean(url.searchParams.get("q"));
    const q="%"+search+"%";

    // MEDICINES FROM MEDICINES TABLE
    const medicineResult=await env.DB.prepare(`
      SELECT
        id,name,generic_name,manufacturer,batch_no,expiry,
        quantity,selling_price,pack,mrp,image_url,
        category,subcategory,drug_schedule,
        requires_prescription,
        CASE WHEN quantity>0 THEN 'In Stock'
             ELSE 'Out of Stock' END AS stock_status,
        'MEDICINE' AS product_type
      FROM medicines
      WHERE (
        ?=''
        OR name LIKE ?
        OR generic_name LIKE ?
        OR manufacturer LIKE ?
        OR batch_no LIKE ?
      )
      ORDER BY category ASC,name ASC,batch_no ASC
      LIMIT 1000
    `).bind(search,q,q,q,q).all();

    // BABY CARE PRODUCTS FROM MEDICINES TABLE
const babyResult = await env.DB.prepare(`
  SELECT
    id,
    name AS product_name,
    manufacturer AS brand,
    subcategory AS category,
    pack AS pack_size,
    mrp,
    selling_price,
    quantity AS stock_quantity,
    '' AS source_url,
    image_url,
    1 AS is_active
  FROM medicines
  WHERE UPPER(COALESCE(category,'')) = 'BABY_CARE'
    AND (
      ? = ''
      OR name LIKE ?
      OR manufacturer LIKE ?
      OR subcategory LIKE ?
    )
  ORDER BY subcategory ASC, name ASC
  LIMIT 1000
`).bind(search,q,q,q).all();

    // CONVERT BABY CARE ROWS TO WEBSITE PRODUCT FORMAT
    const babyCare=babyResult.results.map(x=>({
      id:x.id,
      name:x.product_name,
      product_name:x.product_name,
      generic_name:"",
      manufacturer:x.brand,
      brand:x.brand,
      batch_no:"",
      expiry:"",
      quantity:num(x.stock_quantity),
      stock_quantity:num(x.stock_quantity),
      selling_price:x.selling_price===null?0:num(x.selling_price),
      mrp:x.mrp===null?null:num(x.mrp),
      pack:x.pack_size||"",
      pack_size:x.pack_size||"",
      category:"BABY_CARE",
      subcategory:String(x.category||"OTHER").toUpperCase(),
      drug_schedule:"",
      requires_prescription:0,
      source_url:x.source_url||"",
      image_url:x.image_url||"",
      product_type:"BABY_CARE",
      stock_status:num(x.stock_quantity)>0?"In Stock":"Out of Stock"
    }));

    const medicines=medicineResult.results;
    const allItems=[...medicines,...babyCare];

    return json({
      ok:true,
      total:allItems.length,
      medicine_total:medicines.length,
      babycare_total:babyCare.length,
      medicines:allItems,
      items:allItems,
      babyCare:babyCare
    });
  }

  // PRESCRIPTION UPLOAD - DISABLED UNTIL PRIVATE STORAGE IS CONFIGURED
  if(p==="/api/prescriptions"&&method==="POST") {
    return json({
      error:"Prescription file upload is disabled until private encrypted file storage is configured and tested."
    },503);
  }

  if(p==="/api/prescription-status"&&method==="GET") {
    const phone=url.searchParams.get("phone")||"";
    if(!/^[0-9+\-\s]{8,16}$/.test(phone))
      return json({error:"Valid phone required"},400);

    const rows=await env.DB.prepare(`
      SELECT id,status,created_at,updated_at
      FROM prescriptions WHERE phone=?
      ORDER BY created_at DESC LIMIT 20
    `).bind(phone).all();

    return json({items:rows.results});
  }

  // FIRST ADMIN SETUP
  if(p==="/api/auth/setup"&&method==="POST") {
    if(!env.BOOTSTRAP_SECRET)
      return json({error:"Set BOOTSTRAP_SECRET in Worker secrets first."},503);

    const b=await body(req);
    const secret=String(b.secret||"");
    const username=clean(b.username);
    const password=String(b.password||"");

    if(await sha(secret)!==await sha(env.BOOTSTRAP_SECRET))
      return json({error:"Setup secret incorrect"},403);

    const count=await env.DB.prepare("SELECT COUNT(*) n FROM users").first();
    if(count.n>0)return json({error:"Admin already initialized"},409);

    if(!/^[a-zA-Z0-9_.-]{4,40}$/.test(username)||password.length<12)
      return json({error:"Username 4-40 chars; password minimum 12 chars."},400);

    const salt=b64(crypto.getRandomValues(new Uint8Array(16)));
    const hash=await derive(password,salt);

    await env.DB.prepare(`
      INSERT INTO users(id,username,password_hash,salt,role,created_at)
      VALUES(?,?,?,?,'admin',?)
    `).bind(id(),username,hash,salt,now()).run();

    return json({
      ok:true,
      message:"Admin created. Remove BOOTSTRAP_SECRET from Worker after setup."
    },201);
  }

  // ADMIN LOGIN
  if(p==="/api/auth/login"&&method==="POST") {
    const b=await body(req);

    const u=await env.DB.prepare(
      "SELECT * FROM users WHERE username=?"
    ).bind(String(b.username||"")).first();

    if(!u||await derive(String(b.password||""),u.salt)!==u.password_hash)
      return json({error:"Invalid login"},401);

    const token=b64(crypto.getRandomValues(new Uint8Array(32)));
    const expiry=new Date(Date.now()+12*3600e3).toISOString();

    await env.DB.prepare(`
      INSERT INTO sessions(token_hash,user_id,expires_at,created_at)
      VALUES(?,?,?,?)
    `).bind(await sha(token),u.id,expiry,now()).run();

    return new Response(JSON.stringify({
      ok:true,user:{username:u.username,role:u.role}
    }),{
      headers:{
        "content-type":"application/json",
        "set-cookie":cookie(token),
        "cache-control":"no-store"
      }
    });
  }

  // LOGOUT
  if(p==="/api/auth/logout"&&method==="POST") {
    const token=(req.headers.get("Cookie")||"")
      .split(";").map(x=>x.trim())
      .find(x=>x.startsWith("drs_session="))?.slice(12);

    if(token) {
      await env.DB.prepare(
        "DELETE FROM sessions WHERE token_hash=?"
      ).bind(await sha(token)).run();
    }

    return new Response(JSON.stringify({ok:true}),{
      headers:{
        "content-type":"application/json",
        "set-cookie":"drs_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"
      }
    });
  }

  // ALL REMAINING ROUTES REQUIRE ADMIN LOGIN
  const u=await currentUser(req,env);
  if(!u)return json({error:"Login required"},401);

  if(p==="/api/me")return json({user:u});

  // DASHBOARD
  if(p==="/api/dashboard"&&method==="GET") {
    const [sales,rx,low,exp]=await Promise.all([
      env.DB.prepare(`
        SELECT COALESCE(SUM(grand_total),0) total,COUNT(*) bills
        FROM invoices
        WHERE date(created_at)=date('now','localtime') AND status='paid'
      `).first(),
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
      rx:rx.n,
      low:low.n,
      exp:exp.n
    });
  }

  // BULK STOCK IMPORT
  if(p==="/api/stock/import"&&method==="POST") {
    const b=await body(req);

    if(!Array.isArray(b.items)||!b.items.length)
      return json({error:"Stock items required"},400);

    if(b.items.length>300)
      return json({error:"Maximum 300 items per import"},400);

    let added=0,updated=0;

    for(const x of b.items) {
      const name=clean(x.name);
      const batch=clean(x.batch_no);
      const expiry=String(x.expiry||"");
      const qty=num(x.quantity);

      if(!name||!batch||!validDate(expiry)||qty<=0)
        return json({error:"Invalid medicine, batch, expiry or quantity"},400);

      const existing=await env.DB.prepare(
        "SELECT id FROM medicines WHERE name=? AND batch_no=? LIMIT 1"
      ).bind(name,batch).first();

      if(existing) {
        await env.DB.prepare(`
          UPDATE medicines
          SET quantity=quantity+?,purchase_price=?,selling_price=?,updated_at=?
          WHERE id=?
        `).bind(qty,num(x.purchase_price),num(x.selling_price),now(),existing.id).run();
        updated++;
      } else {
        await env.DB.prepare(`
          INSERT INTO medicines
          (id,name,generic_name,manufacturer,batch_no,expiry,hsn,gst_rate,
           purchase_price,selling_price,quantity,reorder_level,barcode,
           created_at,updated_at,category,subcategory,drug_schedule,requires_prescription)
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        `).bind(
          id(),name,x.generic_name||"",x.manufacturer||"",batch,expiry,
          x.hsn||"",num(x.gst_rate),num(x.purchase_price),
          num(x.selling_price),qty,num(x.reorder_level),x.barcode||"",
          now(),now(),x.category||"MEDICINE",x.subcategory||"",
          x.drug_schedule||"",num(x.requires_prescription)
        ).run();
        added++;
      }
    }

    await audit(env,u,"stock.bulk_import","medicine",null,{added,updated});
    return json({ok:true,added,updated});
  }

  // MEDICINES - ADMIN LIST
  if(p==="/api/medicines"&&method==="GET") {
    const search=clean(url.searchParams.get("q"));
    const q="%"+search+"%";

    const r=await env.DB.prepare(`
      SELECT * FROM medicines
      WHERE (
        ?=''
        OR name LIKE ?
        OR generic_name LIKE ?
        OR manufacturer LIKE ?
        OR batch_no LIKE ?
        OR barcode LIKE ?
      )
      ORDER BY name ASC,batch_no ASC
      LIMIT 1000
    `).bind(search,q,q,q,q,q).all();

    return json({ok:true,total:r.results.length,items:r.results});
  }

  // CREATE MEDICINE OR BABY CARE PRODUCT IN MEDICINES TABLE
  if(p==="/api/medicines"&&method==="POST") {
    const b=await body(req);

    const name=clean(b.name);
    const batch=clean(b.batch_no);
    const expiry=String(b.expiry||"");

    if(!name||!batch||!validDate(expiry))
      return json({error:"Product name, batch and valid expiry required"},400);

    const category=clean(b.category||"MEDICINE").toUpperCase();
    const subcategory=clean(b.subcategory).toUpperCase();
    const schedule=clean(b.drug_schedule).toUpperCase();
    const prescription=num(b.requires_prescription);

    if(![0,1].includes(prescription))
      return json({error:"requires_prescription must be 0 or 1"},400);

    if(!["MEDICINE","BABY_CARE"].includes(category))
      return json({error:"Category must be MEDICINE or BABY_CARE"},400);

    const mid=id();

    await env.DB.prepare(`
      INSERT INTO medicines(
        id,name,generic_name,manufacturer,batch_no,expiry,
        hsn,gst_rate,purchase_price,selling_price,quantity,
        reorder_level,barcode,created_at,updated_at,
        category,subcategory,drug_schedule,requires_prescription
      )
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).bind(
      mid,name,clean(b.generic_name),clean(b.manufacturer),
      batch,expiry,clean(b.hsn),num(b.gst_rate),
      num(b.purchase_price),num(b.selling_price),num(b.quantity),
      num(b.reorder_level),clean(b.barcode),now(),now(),
      category,subcategory,schedule,prescription
    ).run();

    await audit(env,u,"medicine.create","medicine",mid,{
      name,category,subcategory,drug_schedule:schedule
    });

    return json({ok:true,id:mid},201);
  }

  // UPDATE MEDICINE OR BABY CARE PRODUCT
  if(p.startsWith("/api/medicines/")&&method==="PATCH") {
    const mid=p.split("/").pop();
    const b=await body(req);

    const fields=[
      "name","generic_name","manufacturer","batch_no","expiry",
      "hsn","gst_rate","purchase_price","selling_price",
      "quantity","reorder_level","barcode","pack","mrp",
      "pack_quantity","units_per_pack",
      "category","subcategory","drug_schedule","requires_prescription"
    ];

    const numeric=[
      "gst_rate","purchase_price","selling_price","quantity",
      "reorder_level","mrp","pack_quantity","units_per_pack",
      "requires_prescription"
    ];

    const sets=[],vals=[];

    for(const f of fields) {
      if(b[f]!==undefined) {
        if(f==="requires_prescription"&&![0,1].includes(Number(b[f])))
          return json({error:"Invalid prescription setting"},400);

        if(f==="category"&&!["MEDICINE","BABY_CARE"].includes(String(b[f]).toUpperCase()))
          return json({error:"Invalid category"},400);

        sets.push(`${f}=?`);
        vals.push(numeric.includes(f)?num(b[f]):b[f]);
      }
    }

    if(!sets.length)return json({error:"No changes"},400);

    sets.push("updated_at=?");
    vals.push(now(),mid);

    await env.DB.prepare(
      `UPDATE medicines SET ${sets.join(",")} WHERE id=?`
    ).bind(...vals).run();

    await audit(env,u,"medicine.update","medicine",mid,b);
    return json({ok:true});
  }

  // SUPPLIERS
  if(p==="/api/suppliers"&&method==="GET") {
    const r=await env.DB.prepare(
      "SELECT * FROM suppliers ORDER BY name"
    ).all();
    return json({items:r.results});
  }

  if(p==="/api/suppliers"&&method==="POST") {
    const b=await body(req);
    if(!clean(b.name))return json({error:"Supplier name required"},400);

    const sid=id();

    await env.DB.prepare(`
      INSERT INTO suppliers(id,name,phone,gstin,address,created_at)
      VALUES(?,?,?,?,?,?)
    `).bind(
      sid,clean(b.name),clean(b.phone),clean(b.gstin),
      clean(b.address),now()
    ).run();

    await audit(env,u,"supplier.create","supplier",sid);
    return json({ok:true,id:sid},201);
  }

  // PURCHASE ENTRY
  if(p==="/api/purchases"&&method==="POST") {
    const b=await body(req);

    if(!Array.isArray(b.items)||!b.items.length)
      return json({error:"Purchase items required"},400);

    if(b.items.length>300)
      return json({error:"Maximum 300 items per purchase"},400);

    const purchaseDate=String(
      b.purchase_date||new Date().toISOString().slice(0,10)
    );

    if(!validDate(purchaseDate))
      return json({error:"Valid purchase date required"},400);

    if(b.supplier_id) {
      const supplier=await env.DB.prepare(
        "SELECT id FROM suppliers WHERE id=?"
      ).bind(b.supplier_id).first();

      if(!supplier)return json({error:"Selected supplier not found"},400);
    }

    const checked=[];
    const seen=new Set();
    let grossTotal=0;

    for(const x of b.items) {
      let medicine=null;
      let isNew=false;

      if(x.medicine_id) {
        medicine=await env.DB.prepare(
          "SELECT * FROM medicines WHERE id=?"
        ).bind(x.medicine_id).first();

        if(!medicine)
          return json({error:"Selected medicine not found"},400);
      } else {
        const name=clean(x.name);
        const batch=clean(x.batch_no);
        const expiry=String(x.expiry||"");

        if(!name||!batch||!validDate(expiry))
          return json({error:"New batch requires name, batch and valid expiry"},400);

        medicine=await env.DB.prepare(`
          SELECT * FROM medicines
          WHERE lower(name)=lower(?) AND batch_no=? AND expiry=?
          LIMIT 1
        `).bind(name,batch,expiry).first();

        isNew=!medicine;
      }

      const quantity=num(x.quantity);
      const freeQuantity=num(x.free_quantity);
      const purchasePrice=num(x.purchase_price);
      const sellingPrice=x.selling_price!==undefined
        ?num(x.selling_price):num(medicine?.selling_price);
      const gstRate=x.gst_rate!==undefined
        ?num(x.gst_rate):num(medicine?.gst_rate);
      const reorderLevel=x.reorder_level!==undefined
        ?num(x.reorder_level):num(medicine?.reorder_level);
      const pack=clean(x.pack||medicine?.pack);

      if(quantity<=0||freeQuantity<0||purchasePrice<0||
         sellingPrice<0||gstRate<0||gstRate>100||reorderLevel<0)
        return json({error:"Invalid quantity, price or GST"},400);

      const medicineId=medicine?.id||id();

      if(seen.has(medicineId))
        return json({error:"Duplicate medicine in purchase. Combine quantities."},400);
      seen.add(medicineId);

      const taxable=Number((quantity*purchasePrice).toFixed(2));
      grossTotal+=taxable;

      checked.push({
        medicineId,isNew,medicine,
        name:clean(x.name||medicine?.name),
        generic:clean(x.generic_name||medicine?.generic_name),
        manufacturer:clean(x.manufacturer||medicine?.manufacturer),
        batch:clean(x.batch_no||medicine?.batch_no),
        expiry:String(x.expiry||medicine?.expiry||""),
        hsn:clean(x.hsn||medicine?.hsn),
        quantity,freeQuantity,purchasePrice,
        sellingPrice,gstRate,reorderLevel,pack,taxable,
        category:clean(x.category||medicine?.category||"MEDICINE"),
        subcategory:clean(x.subcategory||medicine?.subcategory||""),
        drug_schedule:clean(x.drug_schedule||medicine?.drug_schedule||""),
        requires_prescription:num(x.requires_prescription||medicine?.requires_prescription)
      });
    }

    grossTotal=Number(grossTotal.toFixed(2));

    const discount=num(b.discount);
    if(discount<0||discount>grossTotal)
      return json({error:"Invalid purchase discount amount"},400);

    const factor=grossTotal>0?(grossTotal-discount)/grossTotal:1;
    let taxableTotal=0,gstTotal=0;

    for(const x of checked) {
      x.finalTaxable=Number((x.taxable*factor).toFixed(2));
      x.finalGst=Number((x.finalTaxable*x.gstRate/100).toFixed(2));
      x.lineTotal=Number((x.finalTaxable+x.finalGst).toFixed(2));
      taxableTotal+=x.finalTaxable;
      gstTotal+=x.finalGst;
    }

    taxableTotal=Number(taxableTotal.toFixed(2));
    gstTotal=Number(gstTotal.toFixed(2));
    const total=Number((taxableTotal+gstTotal).toFixed(2));
    const purchaseId=id();
    const createdAt=now();
    const statements=[];

    statements.push(env.DB.prepare(`
      INSERT INTO purchases(
        id,supplier_id,invoice_no,purchase_date,total,notes,created_at,
        discount,gross_total,gst_total,taxable_total
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?)
    `).bind(
      purchaseId,b.supplier_id||null,
      clean(b.invoice_no),purchaseDate,total,
      clean(b.notes),createdAt,discount,grossTotal,
      gstTotal,taxableTotal
    ));

    for(const x of checked) {
      if(x.isNew) {
        statements.push(env.DB.prepare(`
          INSERT INTO medicines(
            id,name,generic_name,manufacturer,batch_no,expiry,hsn,
            gst_rate,purchase_price,selling_price,quantity,reorder_level,
            barcode,created_at,updated_at,pack,mrp,
            category,subcategory,drug_schedule,requires_prescription
          )
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        `).bind(
          x.medicineId,x.name,x.generic,x.manufacturer,x.batch,
          x.expiry,x.hsn,x.gstRate,x.purchasePrice,x.sellingPrice,
          x.quantity+x.freeQuantity,x.reorderLevel,"",
          createdAt,createdAt,x.pack,num(x.mrp),
          x.category.toUpperCase(),
          x.subcategory.toUpperCase(),
          x.drug_schedule.toUpperCase(),
          x.requires_prescription
        ));
      } else {
        statements.push(env.DB.prepare(`
          UPDATE medicines
          SET purchase_price=?,selling_price=?,gst_rate=?,
              quantity=quantity+?,reorder_level=?,updated_at=?,pack=?
          WHERE id=?
        `).bind(
          x.purchasePrice,x.sellingPrice,x.gstRate,
          x.quantity+x.freeQuantity,x.reorderLevel,
          createdAt,x.pack,x.medicineId
        ));
      }

      statements.push(env.DB.prepare(`
        INSERT INTO purchase_items(
          id,purchase_id,medicine_id,quantity,free_quantity,
          pack,purchase_price,gst_rate,line_total
        ) VALUES(?,?,?,?,?,?,?,?,?)
      `).bind(
        id(),purchaseId,x.medicineId,x.quantity,x.freeQuantity,
        x.pack,x.purchasePrice,x.gstRate,x.lineTotal
      ));
    }

    await env.DB.batch(statements);

    await audit(env,u,"purchase.create","purchase",purchaseId,{
      invoiceNo:clean(b.invoice_no),
      grossTotal,discount,taxableTotal,gstTotal,total,
      items:checked.length,
      stockUpdated:true
    });

    return json({
      ok:true,id:purchaseId,
      gross_total:grossTotal,
      discount,
      taxable_total:taxableTotal,
      gst_total:gstTotal,
      total,
      items:checked.length,
      stock_updated:true,
      stock_updated_count:checked.length
    },201);
  }

  // INVOICES - CREATE
  if(p==="/api/invoices"&&method==="POST") {
    const b=await body(req);

    if(!Array.isArray(b.items)||!b.items.length||!b.customer_name)
      return json({error:"Customer and invoice items required"},400);

    const checked=[];
    let subtotal=0,cgst=0,sgst=0,igst=0;

    for(const x of b.items) {
      const m=await env.DB.prepare(
        "SELECT * FROM medicines WHERE id=?"
      ).bind(x.medicine_id).first();

      const q=num(x.quantity);

      if(!m||q<=0||m.quantity<q)
        return json({error:`Insufficient stock or medicine missing: ${m?.name||"item"}`},409);

      if(m.expiry<now().slice(0,10))
        return json({error:`Expired batch cannot be billed: ${m.name}`},409);

      const taxable=q*num(m.selling_price);
      const tax=taxable*num(m.gst_rate)/100;
      subtotal+=taxable;

      if(b.supply_type==="inter")igst+=tax;
      else {
        cgst+=tax/2;
        sgst+=tax/2;
      }

      checked.push({m,q,taxable,tax});
    }

    const discount=Math.min(subtotal,Math.max(0,num(b.discount)));
    const factor=subtotal>0?(subtotal-discount)/subtotal:1;

    cgst=0;sgst=0;igst=0;

    for(const x of checked) {
      x.taxable=Number((x.taxable*factor).toFixed(2));
      x.tax=Number((x.taxable*num(x.m.gst_rate)/100).toFixed(2));

      if(b.supply_type==="inter")igst+=x.tax;
      else {
        cgst+=x.tax/2;
        sgst+=x.tax/2;
      }
    }

    cgst=Number(cgst.toFixed(2));
    sgst=Number(sgst.toFixed(2));
    igst=Number(igst.toFixed(2));

    const grand=Number(
      Math.max(0,subtotal-discount+cgst+sgst+igst).toFixed(2)
    );

    const iid=id();

    await env.DB.prepare(
      "UPDATE counters SET value=value+1 WHERE key='invoice'"
    ).run();

    const c=await env.DB.prepare(
      "SELECT value FROM counters WHERE key='invoice'"
    ).first();

    const invoiceNo=`DRS-${new Date().getFullYear()}-${String(c.value).padStart(5,"0")}`;

    await env.DB.prepare(`
      INSERT INTO invoices(
        id,invoice_no,customer_name,customer_phone,place_of_supply,
        supply_type,subtotal,discount,cgst,sgst,igst,grand_total,
        payment_mode,status,created_at
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'paid',?)
    `).bind(
      iid,invoiceNo,b.customer_name,b.customer_phone||"",
      b.place_of_supply||"Rajasthan",
      b.supply_type==="inter"?"inter":"intra",
      subtotal,discount,cgst,sgst,igst,grand,
      b.payment_mode||"Cash",now()
    ).run();

    const stmts=[];

    for(const x of checked) {
      const m=x.m;
      const tc=b.supply_type==="inter"?0:x.tax/2;
      const ti=b.supply_type==="inter"?x.tax:0;

      stmts.push(env.DB.prepare(`
        INSERT INTO invoice_items(
          id,invoice_id,medicine_id,medicine_name,batch_no,hsn,
          quantity,rate,gst_rate,taxable,cgst,sgst,igst,line_total
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      `).bind(
        id(),iid,m.id,m.name,m.batch_no,m.hsn,x.q,
        m.selling_price,m.gst_rate,x.taxable,tc,tc,ti,
        x.taxable+x.tax
      ));

      stmts.push(env.DB.prepare(
        "UPDATE medicines SET quantity=quantity-?,updated_at=? WHERE id=?"
      ).bind(x.q,now(),m.id));
    }

    await env.DB.batch(stmts);
    await audit(env,u,"invoice.create","invoice",iid,{invoiceNo,grand});

    return json({
      ok:true,id:iid,invoice_no:invoiceNo,
      subtotal,discount,cgst,sgst,igst,grand_total:grand
    },201);
  }

  // INVOICES - LIST
  if(p==="/api/invoices"&&method==="GET") {
    const r=await env.DB.prepare(
      "SELECT * FROM invoices ORDER BY created_at DESC LIMIT 300"
    ).all();
    return json({items:r.results});
  }

  // INVOICE DETAIL
  if(p.startsWith("/api/invoices/")&&method==="GET") {
    const iid=p.split("/").pop();
    const inv=await env.DB.prepare(
      "SELECT * FROM invoices WHERE id=?"
    ).bind(iid).first();

    if(!inv)return json({error:"Not found"},404);

    const items=await env.DB.prepare(
      "SELECT * FROM invoice_items WHERE invoice_id=?"
    ).bind(iid).all();

    return json({invoice:inv,items:items.results});
  }

  // PRESCRIPTIONS - ADMIN LIST
  if(p==="/api/prescriptions"&&method==="GET") {
    const r=await env.DB.prepare(`
      SELECT id,customer_name,phone,original_name,status,
      admin_note,created_at
      FROM prescriptions ORDER BY created_at DESC LIMIT 300
    `).all();

    return json({items:r.results});
  }

  // PRESCRIPTION STATUS UPDATE
  if(p.startsWith("/api/prescriptions/")&&method==="PATCH") {
    const pid=p.split("/").pop();
    const b=await body(req);

    if(!["new","reviewing","contacted","completed","rejected"].includes(b.status))
      return json({error:"Invalid status"},400);

    await env.DB.prepare(`
      UPDATE prescriptions
      SET status=?,admin_note=?,updated_at=? WHERE id=?
    `).bind(b.status,b.admin_note||"",now(),pid).run();

    await audit(env,u,"prescription.update","prescription",pid,b);
    return json({ok:true});
  }

  // REPORTS
  if(p==="/api/reports"&&method==="GET") {
    const from=url.searchParams.get("from")||"2000-01-01";
    const to=url.searchParams.get("to")||"2999-12-31";

    const r=await env.DB.prepare(`
      SELECT date(created_at) day,COUNT(*) bills,
      SUM(subtotal) subtotal,
      SUM(cgst+sgst+igst) tax,
      SUM(grand_total) total
      FROM invoices
      WHERE date(created_at) BETWEEN ? AND ? AND status='paid'
      GROUP BY date(created_at) ORDER BY day DESC
    `).bind(from,to).all();

    return json({items:r.results});
  }

  // SETTINGS
  if(p==="/api/settings"&&method==="GET") {
    const r=await env.DB.prepare(
      "SELECT key,value FROM settings"
    ).all();

    return json({
      settings:Object.fromEntries(r.results.map(x=>[x.key,x.value]))
    });
  }

  if(p==="/api/settings"&&method==="PUT") {
    const b=await body(req);

    for(const [k,v] of Object.entries(b)) {
      if(!/^[a-z_]{2,40}$/.test(k))continue;

      await env.DB.prepare(`
        INSERT INTO settings(key,value,updated_at)
        VALUES(?,?,?)
        ON CONFLICT(key) DO UPDATE SET
        value=excluded.value,updated_at=excluded.updated_at
      `).bind(k,String(v),now()).run();
    }

    await audit(env,u,"settings.update","settings",null,b);
    return json({ok:true});
  }

  // AUDIT LOG
  if(p==="/api/audit"&&method==="GET") {
    const r=await env.DB.prepare(`
      SELECT action,entity,entity_id,details,created_at
      FROM audit_log ORDER BY created_at DESC LIMIT 200
    `).all();

    return json({items:r.results});
  }

  return json({error:"Not found"},404);
}

export default {
  async fetch(req,env) {
    const url=new URL(req.url);
        if(req.method==="OPTIONS" && url.pathname.startsWith("/api/")) {
      return new Response(null,{
        status:204,
        headers:{
          "access-control-allow-origin":"https://drspathlab.com",
          "access-control-allow-methods":"GET, POST, PUT, PATCH, DELETE, OPTIONS",
          "access-control-allow-headers":"Content-Type, Authorization",
          "access-control-max-age":"86400",
          "vary":"Origin"
        }
      });
    }

    if(url.pathname.startsWith("/api/")) {
      try {
        return await handle(req,env);
      } catch(e) {
        const errorName=e instanceof Error?e.name:"Error";
        const errorMessage=e instanceof Error?e.message:String(e);

        console.error("DRS API ERROR",{
          path:url.pathname,
          method:req.method,
          name:errorName,
          message:errorMessage
        });

        return json({
          error:"Server error",
          detail:env.ENVIRONMENT==="development"
            ?`${errorName}: ${errorMessage}`
            :"Check Worker logs."
        },500);
      }
    }

    if(req.method==="GET"&&url.pathname==="/admin") {
      return env.ASSETS.fetch(
        new Request(new URL("/admin/index.html",url),req)
      );
    }

    return env.ASSETS.fetch(req);
  }
};
