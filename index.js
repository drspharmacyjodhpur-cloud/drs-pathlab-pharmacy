
const json = (data, status = 200, origin = "*") => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    "vary": "Origin"
  }
});

const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();
const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");

const SITE = "https://drspathlab.com";

async function sha(s) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}

async function derive(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]
  );

  return b64(await crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt: enc.encode(salt),
    iterations: 100000,
    hash: "SHA-256"
  }, key, 256));
}

function cookie(token) {
  return `drs_session=${token}; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=43200`;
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

function clean(v) {
  return String(v ?? "").trim();
}

function validDate(v) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) &&
    Number.isFinite(Date.parse(v + "T00:00:00Z"));
}

function isBaby(m) {
  return String(m.category || "").toUpperCase() === "BABY_CARE" ||
    String(m.product_type || "").toUpperCase() === "BABY_CARE";
}

async function audit(env, u, action, entity = null, entityId = null, details = null) {
  await env.DB.prepare(`
    INSERT INTO audit_log
    (id,user_id,action,entity,entity_id,details,created_at)
    VALUES(?,?,?,?,?,?,?)
  `).bind(
    id(), u?.id || null, action, entity, entityId,
    details ? JSON.stringify(details) : null, now()
  ).run();
}

async function currentUser(req, env) {
  const token = (req.headers.get("Cookie") || "")
    .split(";")
    .map(x => x.trim())
    .find(x => x.startsWith("drs_session="))
    ?.slice(12);

  if (!token) return null;

  return await env.DB.prepare(`
    SELECT users.id,users.username,users.role
    FROM sessions
    JOIN users ON users.id=sessions.user_id
    WHERE token_hash=? AND expires_at>?
  `).bind(await sha(token), now()).first();
}

function customerCookie(token) {
  return `drs_customer_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`;
}

async function currentCustomer(req, env) {
  const token = (req.headers.get("Cookie") || "")
    .split(";")
    .map(x => x.trim())
    .find(x => x.startsWith("drs_customer_session="))
    ?.slice("drs_customer_session=".length);

  if (!token) return null;

  return await env.DB.prepare(`
    SELECT c.id, c.name, c.phone, c.email, c.address
    FROM customer_sessions s
    JOIN customers c ON c.id=s.customer_id
    WHERE s.token_hash=? AND s.expires_at>?
  `).bind(await sha(token), now()).first();
}

async function createCustomerSession(customerId, env) {
  const token = b64(crypto.getRandomValues(new Uint8Array(32)));
  const expiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  await env.DB.prepare(`
    INSERT INTO customer_sessions(token_hash,customer_id,expires_at,created_at)
    VALUES(?,?,?,?)
  `).bind(await sha(token), customerId, expiry, now()).run();

  return token;
}

async function handle(req, env, origin) {
  const url = new URL(req.url);
  const p = url.pathname;
  const method = req.method;

  /* HEALTH */

  if (p === "/api/health") {
    return json({
      ok: true,
      service: "DRS Pharmacy API",
      time: now(),
      mode: "production"
    }, 200, origin);
  }

  /* PUBLIC MEDICINES + BABY CARE */

  if (p === "/api/public/medicines" && method === "GET") {
    const search = clean(url.searchParams.get("q"));
    const q = "%" + search + "%";

    const medicineResult = await env.DB.prepare(`
      SELECT
        id,name,generic_name,manufacturer,batch_no,expiry,
        quantity,selling_price,pack,mrp,image_url,
        category,subcategory,drug_schedule,
        requires_prescription,
        CASE WHEN quantity>0 THEN 'In Stock'
             ELSE 'Out of Stock' END AS stock_status,
        'MEDICINE' AS product_type
      FROM medicines
      WHERE UPPER(COALESCE(category,'MEDICINE')) != 'BABY_CARE'
        AND (
          ?=''
          OR name LIKE ?
          OR generic_name LIKE ?
          OR manufacturer LIKE ?
          OR batch_no LIKE ?
        )
      ORDER BY category,name,batch_no
      LIMIT 1000
    `).bind(search, q, q, q, q).all();

    const babyResult = await env.DB.prepare(`
      SELECT
        id,name,generic_name,manufacturer,batch_no,expiry,
        quantity,selling_price,pack,mrp,image_url,
        category,subcategory,drug_schedule,
        requires_prescription,
        CASE WHEN quantity>0 THEN 'In Stock'
             ELSE 'Out of Stock' END AS stock_status,
        'BABY_CARE' AS product_type
      FROM medicines
      WHERE UPPER(COALESCE(category,''))='BABY_CARE'
        AND (
          ?=''
          OR name LIKE ?
          OR manufacturer LIKE ?
          OR subcategory LIKE ?
        )
      ORDER BY subcategory,name
      LIMIT 1000
    `).bind(search, q, q, q).all();

    const medicines = medicineResult.results;
    const babyCare = babyResult.results;

    const allItems = [...medicines, ...babyCare];

    return json({
      ok: true,
      total: allItems.length,
      medicine_total: medicines.length,
      babycare_total: babyCare.length,
      medicines: allItems,
      items: allItems,
      babyCare
    }, 200, origin);
  }

  /* DRS CONSULT - PUBLIC DOCTOR DIRECTORY */

  if (p === "/api/public/doctors" && method === "GET") {
    const specialty = clean(url.searchParams.get("specialty"));

    const result = await env.DB.prepare(`
      SELECT id,full_name,qualification,specialty,
      experience_years,bio,profile_image_url,
      chat_fee,video_fee,chat_enabled,video_enabled
      FROM doctors
      WHERE status='approved'
      AND (?='' OR specialty LIKE ?)
      ORDER BY full_name
      LIMIT 200
    `).bind(specialty, "%" + specialty + "%").all();

    return json({
      ok:true,
      items:result.results
    },200,origin);
  }
  
/* DRS CONSULT - CUSTOMER BOOKING API */

if (p === "/api/customer/consultation-bookings" && method === "POST") {

  const customer = await currentCustomer(req, env);

  if (!customer) {
    return json({error:"Customer login required"},401,origin);
  }

  const b = await body(req);

  const doctorId = clean(b.doctor_id);
  const mode = clean(b.consultation_mode).toLowerCase();
  const appointmentAt = clean(b.appointment_at);

  if (!doctorId || !["chat","video"].includes(mode) || !appointmentAt) {
    return json({error:"Doctor, consultation mode and appointment are required"},400,origin);
  }

  const appointmentTime = Date.parse(appointmentAt);

  if (!Number.isFinite(appointmentTime) || appointmentTime <= Date.now()) {
    return json({error:"Please select a valid future appointment"},400,origin);
  }

  const doctor = await env.DB.prepare(`
    SELECT id,full_name,chat_fee,video_fee,chat_enabled,video_enabled
    FROM doctors
    WHERE id=? AND status='approved'
    LIMIT 1
  `).bind(doctorId).first();

  if (!doctor) {
    return json({error:"Doctor not found or not approved"},404,origin);
  }

  if (mode === "chat" && !Number(doctor.chat_enabled)) {
    return json({error:"Chat consultation is unavailable"},400,origin);
  }

  if (mode === "video" && !Number(doctor.video_enabled)) {
    return json({error:"Video consultation is unavailable"},400,origin);
  }

  const fee = mode === "chat"
    ? Number(doctor.chat_fee)
    : Number(doctor.video_fee);

  if (!Number.isFinite(fee) || fee < 0) {
    return json({error:"Invalid consultation fee"},400,origin);
  }

  const bookingId = id();

  try {

    await env.DB.prepare(`
      INSERT INTO consultation_bookings (
        id,doctor_id,customer_id,
        patient_name,patient_phone,
        consultation_mode,appointment_at,
        consultation_fee,payment_status,
        booking_status,created_at,updated_at
      )
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    `).bind(
      bookingId,
      doctor.id,
      customer.id,
      customer.name,
      customer.phone,
      mode,
      new Date(appointmentTime).toISOString(),
      fee,
      "pending",
      "pending",
      now(),
      now()
    ).run();

    return json({
      ok:true,
      message:"Booking created. Payment is pending.",
      booking:{
        id:bookingId,
        doctor_name:doctor.full_name,
        consultation_mode:mode,
        consultation_fee:fee,
        payment_status:"pending",
        booking_status:"pending"
      }
    },201,origin);

  } catch(error) {

    return json({
      error:"Unable to create consultation booking"
    },500,origin);

  }
}


  /* DRS CONSULT - DOCTOR REGISTRATION */

  if (p === "/api/doctors/register" && method === "POST") {
    const b = await body(req);

    const name = clean(b.full_name);
    const qualification = clean(b.qualification);
    const specialty = clean(b.specialty);
    const registration = clean(b.registration_number);
    const council = clean(b.registration_council);

    if (!name || !qualification || !specialty ||
        !registration || !council) {
      return json({error:"Required details missing"},400,origin);
    }

    const doctorId = id();

    try {
      await env.DB.prepare(`
        INSERT INTO doctors (
          id,full_name,qualification,specialty,
          registration_number,registration_council,
          experience_years,bio,chat_fee,video_fee,
          chat_enabled,video_enabled,status,created_at,updated_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      `).bind(
        doctorId,name,qualification,specialty,
        registration,council,
        Math.max(0,Math.min(60,Math.floor(num(b.experience_years)))),
        clean(b.bio),
        Math.max(0,num(b.chat_fee)),
        Math.max(0,num(b.video_fee)),
        b.chat_enabled === false ? 0 : 1,
        b.video_enabled === false ? 0 : 1,
        "pending",now(),now()
      ).run();

      return json({
        ok:true,
        id:doctorId,
        status:"pending"
      },201,origin);

    } catch (e) {
      return json({error:"Registration number may already exist"},409,origin);
    }
  }

  /* PUBLIC ACTIVE OFFERS */

  if (p === "/api/public/offers" && method === "GET") {
    const r = await env.DB.prepare(`
      SELECT id,title,description,offer_type,discount_value,
      min_order_value,banner_image,link_url,starts_at,ends_at
      FROM offers
      WHERE is_active=1
      AND (starts_at IS NULL OR starts_at='' OR datetime(starts_at)<=datetime('now'))
      AND (ends_at IS NULL OR ends_at='' OR datetime(ends_at)>=datetime('now'))
      ORDER BY created_at DESC
    `).all();

    return json({
      ok:true,
      items:r.results
    },200,origin);
  }

  /* PRESCRIPTION UPLOAD */

  if (p === "/api/prescriptions" && method === "POST") {
    return json({
      error: "Prescription upload requires private encrypted storage."
    }, 503, origin);
  }

  if (p === "/api/prescription-status" && method === "GET") {
    const phone = url.searchParams.get("phone") || "";

    if (!/^[0-9+\-\s]{8,16}$/.test(phone)) {
      return json({ error: "Valid phone required" }, 400, origin);
    }

    const rows = await env.DB.prepare(`
      SELECT id,status,created_at,updated_at
      FROM prescriptions
      WHERE phone=?
      ORDER BY created_at DESC
      LIMIT 20
    `).bind(phone).all();

    return json({ items: rows.results }, 200, origin);
  }

  /* ADMIN SETUP */

  if (p === "/api/auth/setup" && method === "POST") {
    if (!env.BOOTSTRAP_SECRET) {
      return json({ error: "BOOTSTRAP_SECRET not configured" }, 503, origin);
    }

    const b = await body(req);
    const secret = String(b.secret || "");
    const username = clean(b.username);
    const password = String(b.password || "");

    if (await sha(secret) !== await sha(env.BOOTSTRAP_SECRET)) {
      return json({ error: "Setup secret incorrect" }, 403, origin);
    }

    const count = await env.DB.prepare(
      "SELECT COUNT(*) n FROM users"
    ).first();

    if (count.n > 0) {
      return json({ error: "Admin already initialized" }, 409, origin);
    }

    if (!/^[a-zA-Z0-9_.-]{4,40}$/.test(username) || password.length < 12) {
      return json({ error: "Invalid username or password" }, 400, origin);
    }

    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await derive(password, salt);

    await env.DB.prepare(`
      INSERT INTO users(id,username,password_hash,salt,role,created_at)
      VALUES(?,?,?,?,'admin',?)
    `).bind(id(), username, hash, salt, now()).run();

    return json({
      ok: true,
      message: "Admin created. Remove BOOTSTRAP_SECRET after setup."
    }, 201, origin);
  }

  /* ADMIN LOGIN */

  if (p === "/api/auth/login" && method === "POST") {
    const b = await body(req);

    const u = await env.DB.prepare(
      "SELECT * FROM users WHERE username=?"
    ).bind(String(b.username || "")).first();

    if (!u || await derive(String(b.password || ""), u.salt) !== u.password_hash) {
      return json({ error: "Invalid login" }, 401, origin);
    }

    const token = b64(crypto.getRandomValues(new Uint8Array(32)));
    const expiry = new Date(Date.now() + 12 * 3600e3).toISOString();

    await env.DB.prepare(`
      INSERT INTO sessions(token_hash,user_id,expires_at,created_at)
      VALUES(?,?,?,?)
    `).bind(await sha(token), u.id, expiry, now()).run();

    return new Response(JSON.stringify({
      ok: true,
      user: { username: u.username, role: u.role }
    }), {
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
        "access-control-allow-origin": origin,
        "access-control-allow-credentials": "true",
        "vary": "Origin",
        "set-cookie": cookie(token)
      }
    });
  }

  /* LOGOUT */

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

    return new Response(JSON.stringify({ ok: true }), {
      headers: {
        "content-type": "application/json",
        "access-control-allow-origin": origin,
        "access-control-allow-credentials": "true",
        "vary": "Origin",
        "set-cookie": "drs_session=; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=0"
      }
    });
  }

  /* CUSTOMER SIGNUP */

  if (p === "/api/customer/signup" && method === "POST") {
    const b = await body(req);
    const name = clean(b.name);
    const phone = clean(b.phone).replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    const email = clean(b.email).toLowerCase();
    const password = String(b.password || "");

    if (!name || !/^[6-9]\d{9}$/.test(phone) ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        password.length < 8) {
      return json({
        error: "Name, valid mobile, email and password (minimum 8 characters) required"
      }, 400, origin);
    }

    const existing = await env.DB.prepare(`
      SELECT id FROM customers
      WHERE phone=? OR lower(email)=?
      LIMIT 1
    `).bind(phone, email).first();

    if (existing) {
      return json({
        error: "This mobile number or email is already registered"
      }, 409, origin);
    }

    const customerId = id();
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const passwordHash = await derive(password, salt);

    await env.DB.prepare(`
      INSERT INTO customers
      (id,name,phone,email,password_hash,password_salt,address,created_at)
      VALUES(?,?,?,?,?,?,?,?)
    `).bind(
      customerId, name, phone, email,
      passwordHash, salt, clean(b.address), now()
    ).run();

    const token = await createCustomerSession(customerId, env);

    return new Response(JSON.stringify({
      ok: true,
      message: "Customer account created",
      customer: { id: customerId, name, phone, email }
    }), {
      status: 201,
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
        "access-control-allow-origin": origin,
        "access-control-allow-credentials": "true",
        "set-cookie": customerCookie(token),
        "vary": "Origin"
      }
    });
  }

  /* CUSTOMER LOGIN: MOBILE + PASSWORD */

  if (p === "/api/customer/login" && method === "POST") {
    const b = await body(req);
    const phone = clean(b.phone).replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    const password = String(b.password || "");

    if (!/^[6-9]\d{9}$/.test(phone) || !password) {
      return json({ error: "Valid mobile number and password required" }, 400, origin);
    }

    const customer = await env.DB.prepare(`
      SELECT id,name,phone,email,password_hash,password_salt
      FROM customers WHERE phone=? LIMIT 1
    `).bind(phone).first();

    if (!customer || !customer.password_hash || !customer.password_salt ||
        await derive(password, customer.password_salt) !== customer.password_hash) {
      return json({ error: "Invalid mobile number or password" }, 401, origin);
    }

    const token = await createCustomerSession(customer.id, env);

    return new Response(JSON.stringify({
      ok: true,
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        email: customer.email
      }
    }), {
      status: 200,
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
        "access-control-allow-origin": origin,
        "access-control-allow-credentials": "true",
        "set-cookie": customerCookie(token),
        "vary": "Origin"
      }
    });
  }

  /* CUSTOMER FORGOT PASSWORD: SEND OTP TO REGISTERED EMAIL */

  if (p === "/api/customer/forgot-password" && method === "POST") {
    const b = await body(req);
    const email = clean(b.email).toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: "Enter a valid email address" }, 400, origin);
    }

    const genericMessage = "If this email is registered, a password reset OTP will be sent.";

    const customer = await env.DB.prepare(`
      SELECT id,email FROM customers WHERE lower(email)=? LIMIT 1
    `).bind(email).first();

    if (!customer) {
      return json({ ok: true, message: genericMessage }, 200, origin);
    }

    if (!env.RESEND_API_KEY || !env.MAIL_FROM) {
      return json({
        error: "Email service is not configured yet. Please configure RESEND_API_KEY and MAIL_FROM."
      }, 503, origin);
    }

    const otp = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000)
      .padStart(6, "0");

    const otpId = id();
    const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    await env.DB.prepare(`
      UPDATE password_reset_otps
      SET used_at=?
      WHERE email=? AND used_at IS NULL
    `).bind(now(), email).run();

    await env.DB.prepare(`
      INSERT INTO password_reset_otps
      (id,email,otp_hash,expires_at,attempts,used_at,created_at)
      VALUES(?,?,?,?,0,NULL,?)
    `).bind(
      otpId, email, await sha(email + ":" + otp), expires, now()
    ).run();

    const mailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [email],
        subject: "DRS Customer Password Reset OTP",
        html: `
          <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto">
            <h2>DRS Customer Account</h2>
            <p>Your password reset OTP is:</p>
            <h1 style="letter-spacing:8px">${otp}</h1>
            <p>This OTP expires in 10 minutes.</p>
            <p>If you did not request this, please ignore this email.</p>
          </div>
        `
      })
    });

    if (!mailResponse.ok) {
      await env.DB.prepare(
        "DELETE FROM password_reset_otps WHERE id=?"
      ).bind(otpId).run();

      console.error("DRS reset email failed:", await mailResponse.text());
      return json({ error: "Email could not be sent. Please try again later." }, 502, origin);
    }

    return json({ ok: true, message: genericMessage }, 200, origin);
  }

  /* CUSTOMER RESET PASSWORD: VERIFY EMAIL OTP */

  if (p === "/api/customer/reset-password" && method === "POST") {
    const b = await body(req);
    const email = clean(b.email).toLowerCase();
    const otp = clean(b.otp);
    const password = String(b.password || "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !/^\d{6}$/.test(otp) || password.length < 8) {
      return json({
        error: "Valid email, 6-digit OTP and password (minimum 8 characters) required"
      }, 400, origin);
    }

    const record = await env.DB.prepare(`
      SELECT * FROM password_reset_otps
      WHERE email=? AND used_at IS NULL AND expires_at>?
      ORDER BY created_at DESC LIMIT 1
    `).bind(email, now()).first();

    if (!record || record.attempts >= 5) {
      return json({ error: "OTP invalid or expired. Request a new OTP." }, 400, origin);
    }

    const submittedHash = await sha(email + ":" + otp);

    if (submittedHash !== record.otp_hash) {
      await env.DB.prepare(`
        UPDATE password_reset_otps
        SET attempts=attempts+1 WHERE id=?
      `).bind(record.id).run();

      return json({ error: "Incorrect OTP" }, 400, origin);
    }

    const customer = await env.DB.prepare(
      "SELECT id FROM customers WHERE lower(email)=? LIMIT 1"
    ).bind(email).first();

    if (!customer) {
      return json({ error: "Account not found" }, 404, origin);
    }

    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const passwordHash = await derive(password, salt);

    await env.DB.batch([
      env.DB.prepare(`
        UPDATE customers
        SET password_hash=?,password_salt=?
        WHERE id=?
      `).bind(passwordHash, salt, customer.id),

      env.DB.prepare(`
        UPDATE password_reset_otps SET used_at=? WHERE id=?
      `).bind(now(), record.id),

      env.DB.prepare(`
        DELETE FROM customer_sessions WHERE customer_id=?
      `).bind(customer.id)
    ]);

    return json({
      ok: true,
      message: "Password reset successful. Please log in with your new password."
    }, 200, origin);
  }

  /* CUSTOMER ACCOUNT DETAILS */

  if (p === "/api/customer/me" && method === "GET") {
    const customer = await currentCustomer(req, env);

    if (!customer) {
      return json({ error: "Customer login required" }, 401, origin);
    }

    return json({ ok: true, customer }, 200, origin);
  }
  

  /* CUSTOMER MY DOCTOR - PRIVATE CONSULTATION HISTORY */

  if (p === "/api/customer/my-doctor" && method === "GET") {
    const customer = await currentCustomer(req, env);

    if (!customer) {
      return json({
        error: "Customer login required"
      }, 401, origin);
    }

    const result = await env.DB.prepare(`
      SELECT
        cb.id AS booking_id,
        cb.doctor_id,
        cb.consultation_mode,
        cb.appointment_at,
        cb.consultation_fee,
        cb.payment_status,
        cb.booking_status,
        cb.created_at,
        d.full_name,
        d.qualification,
        d.specialty,
        d.experience_years,
        d.profile_image_url
      FROM consultation_bookings cb
      INNER JOIN doctors d
        ON d.id = cb.doctor_id
      WHERE cb.customer_id = ?
      ORDER BY cb.created_at DESC
      LIMIT 100
    `).bind(customer.id).all();

    return json({
      ok: true,
      total: result.results.length,
      items: result.results
    }, 200, origin);
  }

  /* CUSTOMER LOGOUT */

  if (p === "/api/customer/logout" && method === "POST") {
    const token = (req.headers.get("Cookie") || "")
      .split(";")
      .map(x => x.trim())
      .find(x => x.startsWith("drs_customer_session="))
      ?.slice("drs_customer_session=".length);

    if (token) {
      await env.DB.prepare(`
        DELETE FROM customer_sessions WHERE token_hash=?
      `).bind(await sha(token)).run();
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
        "access-control-allow-origin": origin,
        "access-control-allow-credentials": "true",
        "set-cookie": "drs_customer_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0",
        "vary": "Origin"
      }
    });
  }

  /* AUTHENTICATION */

  const u = await currentUser(req, env);

  if (!u) {
    return json({ error: "Login required" }, 401, origin);
  }
  
  /* DRS CONSULT - ADMIN DOCTOR MANAGEMENT */

  if (p === "/api/admin/doctors" && method === "GET") {
    if (u.role !== "admin") {
      return json({error:"Admin access required"},403,origin);
    }

    const result = await env.DB.prepare(`
      SELECT *
      FROM doctors
      ORDER BY created_at DESC
      LIMIT 500
    `).all();

    return json({
      ok:true,
      items:result.results
    },200,origin);
  }

  if (p.startsWith("/api/admin/doctors/") && method === "PATCH") {
    if (u.role !== "admin") {
      return json({error:"Admin access required"},403,origin);
    }

    const doctorId = decodeURIComponent(p.split("/").pop());
    const b = await body(req);
    const status = clean(b.status);

    if (!["approved","rejected","inactive","pending"].includes(status)) {
      return json({error:"Invalid doctor status"},400,origin);
    }

    const result = await env.DB.prepare(`
      UPDATE doctors
      SET status=?,updated_at=?
      WHERE id=?
    `).bind(status,now(),doctorId).run();

    if (!result.meta.changes) {
      return json({error:"Doctor not found"},404,origin);
    }

    await audit(env,u,"doctor.status.update","doctor",doctorId,{status});

    return json({
      ok:true,
      doctor_id:doctorId,
      status
    },200,origin);
  }


  /* ADMIN OFFERS MANAGEMENT */

  if (p === "/api/offers" && method === "GET") {
    const r = await env.DB.prepare(`
      SELECT * FROM offers ORDER BY created_at DESC
    `).all();

    return json({ok:true,items:r.results},200,origin);
  }

  if (p === "/api/offers" && method === "POST") {
    const b = await body(req);
    const title = clean(b.title);
    const type = clean(b.offer_type || "GENERAL").toUpperCase();
    const discount = num(b.discount_value);
    const minimum = num(b.min_order_value);

    if (!title) return json({error:"Offer title required"},400,origin);

    if (!["GENERAL","PERCENTAGE","FLAT","BANNER"].includes(type))
      return json({error:"Invalid offer type"},400,origin);

    if (discount < 0 || minimum < 0 ||
        (type === "PERCENTAGE" && discount > 100))
      return json({error:"Invalid discount"},400,origin);

    const oid = id();

    await env.DB.prepare(`
      INSERT INTO offers(
        id,title,description,offer_type,discount_value,
        min_order_value,banner_image,link_url,
        starts_at,ends_at,is_active,created_at,updated_at
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).bind(
      oid,title,clean(b.description),type,discount,minimum,
      clean(b.banner_image),clean(b.link_url),
      clean(b.starts_at)||null,clean(b.ends_at)||null,
      b.is_active===0?0:1,now(),now()
    ).run();

    await audit(env,u,"offer.create","offer",oid,{title,type});
    return json({ok:true,id:oid},201,origin);
  }

  if (p.startsWith("/api/offers/") && method === "PATCH") {
    const oid = decodeURIComponent(p.split("/").pop());
    const b = await body(req);

    const allowed = [
      "title","description","offer_type","discount_value",
      "min_order_value","banner_image","link_url",
      "starts_at","ends_at","is_active"
    ];

    const numeric = ["discount_value","min_order_value","is_active"];
    const sets = [];
    const vals = [];

    for (const f of allowed) {
      if (b[f] === undefined) continue;

      if (f === "title" && !clean(b[f]))
        return json({error:"Title required"},400,origin);

      if (f === "offer_type" &&
          !["GENERAL","PERCENTAGE","FLAT","BANNER"].includes(
            String(b[f]).toUpperCase()
          ))
        return json({error:"Invalid offer type"},400,origin);

      if (numeric.includes(f)) {
        const value = num(b[f]);

        if (value < 0 || (f === "is_active" && ![0,1].includes(value)))
          return json({error:"Invalid value"},400,origin);

        if (f === "discount_value" && value > 100 &&
            String(b.offer_type || "").toUpperCase() === "PERCENTAGE")
          return json({error:"Invalid percentage"},400,origin);

        vals.push(value);
      } else if (f === "offer_type") {
        vals.push(String(b[f]).toUpperCase());
      } else {
        vals.push(clean(b[f]) || null);
      }

      sets.push(`${f}=?`);
    }

    if (!sets.length)
      return json({error:"No changes provided"},400,origin);

    sets.push("updated_at=?");
    vals.push(now(),oid);

    const result = await env.DB.prepare(
      `UPDATE offers SET ${sets.join(",")} WHERE id=?`
    ).bind(...vals).run();

    if (!result.meta?.changes)
      return json({error:"Offer not found"},404,origin);

    await audit(env,u,"offer.update","offer",oid,b);
    return json({ok:true},200,origin);
  }

  if (p.startsWith("/api/offers/") && method === "DELETE") {
    const oid = decodeURIComponent(p.split("/").pop());

    const result = await env.DB.prepare(
      "DELETE FROM offers WHERE id=?"
    ).bind(oid).run();

    if (!result.meta?.changes)
      return json({error:"Offer not found"},404,origin);

    await audit(env,u,"offer.delete","offer",oid);
    return json({ok:true},200,origin);
  }

  if (p === "/api/me") {
    return json({ user: u }, 200, origin);
  }

  /* DASHBOARD */

  if (p === "/api/dashboard" && method === "GET") {
    const [sales, rx, low, exp] = await Promise.all([
      env.DB.prepare(`
        SELECT COALESCE(SUM(grand_total),0) total,COUNT(*) bills
        FROM invoices
        WHERE date(created_at)=date('now','localtime')
        AND status='paid'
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
      rx: rx.n,
      low: low.n,
      exp: exp.n
    }, 200, origin);
  }

  /* MEDICINES - ADMIN LIST */

  if (p === "/api/medicines" && method === "GET") {
    const search = clean(url.searchParams.get("q"));
    const q = "%" + search + "%";

    const r = await env.DB.prepare(`
      SELECT *
      FROM medicines
      WHERE (
        ?=''
        OR name LIKE ?
        OR generic_name LIKE ?
        OR manufacturer LIKE ?
        OR batch_no LIKE ?
        OR barcode LIKE ?
      )
      ORDER BY name,batch_no
      LIMIT 1000
    `).bind(search, q, q, q, q, q).all();

    return json({
      ok: true,
      total: r.results.length,
      items: r.results
    }, 200, origin);
  }

  /* ADD MEDICINE OR BABY CARE */

  if (p === "/api/medicines" && method === "POST") {
    const b = await body(req);

    const name = clean(b.name);
    const batch = clean(b.batch_no);
    const expiry = String(b.expiry || "");

    if (!name || !batch || !validDate(expiry)) {
      return json({
        error: "Name, batch number and valid expiry required"
      }, 400, origin);
    }

    const category = clean(b.category || "MEDICINE").toUpperCase();
    const subcategory = clean(b.subcategory).toUpperCase();
    const schedule = clean(b.drug_schedule).toUpperCase();
    const prescription = num(b.requires_prescription);

    if (!["MEDICINE", "BABY_CARE"].includes(category)) {
      return json({ error: "Invalid product category" }, 400, origin);
    }

    if (![0, 1].includes(prescription)) {
      return json({ error: "Invalid prescription setting" }, 400, origin);
    }

    const mid = id();

    await env.DB.prepare(`
      INSERT INTO medicines(
        id,name,generic_name,manufacturer,batch_no,expiry,
        hsn,gst_rate,purchase_price,selling_price,quantity,
        reorder_level,barcode,created_at,updated_at,
        category,subcategory,drug_schedule,requires_prescription,
        pack,mrp
      )
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).bind(
      mid, name, clean(b.generic_name), clean(b.manufacturer),
      batch, expiry, clean(b.hsn), num(b.gst_rate),
      num(b.purchase_price), num(b.selling_price), num(b.quantity),
      num(b.reorder_level), clean(b.barcode), now(), now(),
      category, subcategory, schedule, prescription,
      clean(b.pack), num(b.mrp)
    ).run();

    await audit(env, u, "medicine.create", "medicine", mid, {
      name, category, subcategory, drug_schedule: schedule
    });

    return json({ ok: true, id: mid }, 201, origin);
  }

  /* EDIT MEDICINE OR BABY CARE */

  if (p.startsWith("/api/medicines/") && method === "PATCH") {
    const mid = decodeURIComponent(p.split("/").pop());
    const b = await body(req);

    const fields = [
      "name", "generic_name", "manufacturer", "batch_no", "expiry",
      "hsn", "gst_rate", "purchase_price", "selling_price",
      "quantity", "reorder_level", "barcode", "pack", "mrp",
      "category", "subcategory", "drug_schedule",
      "requires_prescription"
    ];

    const numeric = [
      "gst_rate", "purchase_price", "selling_price",
      "quantity", "reorder_level", "mrp",
      "requires_prescription"
    ];

    const sets = [];
    const vals = [];

    for (const f of fields) {
      if (b[f] === undefined) continue;

      if (f === "category" &&
          !["MEDICINE", "BABY_CARE"].includes(String(b[f]).toUpperCase())) {
        return json({ error: "Invalid category" }, 400, origin);
      }

      if (f === "requires_prescription" &&
          ![0, 1].includes(Number(b[f]))) {
        return json({ error: "Invalid prescription setting" }, 400, origin);
      }

      sets.push(`${f}=?`);

      vals.push(
        numeric.includes(f)
          ? num(b[f])
          : ["category", "subcategory", "drug_schedule"].includes(f)
            ? String(b[f]).toUpperCase()
            : clean(b[f])
      );
    }

    if (!sets.length) {
      return json({ error: "No changes provided" }, 400, origin);
    }

    sets.push("updated_at=?");
    vals.push(now(), mid);

    const result = await env.DB.prepare(
      `UPDATE medicines SET ${sets.join(",")} WHERE id=?`
    ).bind(...vals).run();

    if (!result.meta?.changes) {
      return json({ error: "Medicine not found" }, 404, origin);
    }

    await audit(env, u, "medicine.update", "medicine", mid, b);

    return json({ ok: true, message: "Product updated successfully" }, 200, origin);
  }

  /* SUPPLIERS */

  if (p === "/api/suppliers" && method === "GET") {
    const r = await env.DB.prepare(
      "SELECT * FROM suppliers ORDER BY name"
    ).all();

    return json({ items: r.results }, 200, origin);
  }

  if (p === "/api/suppliers" && method === "POST") {
    const b = await body(req);

    if (!clean(b.name)) {
      return json({ error: "Supplier name required" }, 400, origin);
    }

    const sid = id();

    await env.DB.prepare(`
      INSERT INTO suppliers(id,name,phone,gstin,address,created_at)
      VALUES(?,?,?,?,?,?)
    `).bind(
      sid, clean(b.name), clean(b.phone),
      clean(b.gstin), clean(b.address), now()
    ).run();

    await audit(env, u, "supplier.create", "supplier", sid);

    return json({ ok: true, id: sid }, 201, origin);
  }
  /* DRS DISTRIBUTOR INVOICE OCR SCAN */

if (p === "/api/purchases/scan-invoice" && method === "POST") {
  if (u.role !== "admin") {
    return json({error:"Admin access required"},403,origin);
  }

  if (!env.AI || !env.PURCHASE_BUCKET) {
    return json({error:"AI or private storage unavailable"},503,origin);
  }

  const form = await req.formData();
  const file = form.get("file");

  if (!file || typeof file.arrayBuffer !== "function") {
    return json({error:"Invoice file required"},400,origin);
  }

  const allowed = [
    "application/pdf",
    "image/jpeg",
    "image/png"
  ];

  if (!allowed.includes(file.type)) {
    return json({error:"Only PDF, JPG and PNG files allowed"},400,origin);
  }

  if (file.size <= 0 || file.size > 4 * 1024 * 1024) {
    return json({error:"Maximum scan file size is 4 MB"},400,origin);
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());

    // Verify actual file signature
    const isPDF =
      bytes[0] === 0x25 && bytes[1] === 0x50 &&
      bytes[2] === 0x44 && bytes[3] === 0x46;

    const isJPG =
      bytes[0] === 0xFF && bytes[1] === 0xD8 &&
      bytes[2] === 0xFF;

    const isPNG =
      bytes[0] === 0x89 && bytes[1] === 0x50 &&
      bytes[2] === 0x4E && bytes[3] === 0x47;

    if (
      (file.type === "application/pdf" && !isPDF) ||
      (file.type === "image/jpeg" && !isJPG) ||
      (file.type === "image/png" && !isPNG)
    ) {
      return json({error:"Invalid file format"},400,origin);
    }

    let binary = "";
    const chunkSize = 0x8000;

    for (let i=0; i<bytes.length; i+=chunkSize) {
      binary += String.fromCharCode(
        ...bytes.subarray(i,i+chunkSize)
      );
    }

    const base64 = btoa(binary);

    const draftKey =
      "purchase-invoices/drafts/" + crypto.randomUUID();

    await env.PURCHASE_BUCKET.put(
      draftKey,
      bytes,
      {
        httpMetadata:{contentType:file.type}
      }
    );

    const media = file.type === "application/pdf"
      ? {
          documents:[{
            content_type:"application/pdf",
            base64
          }]
        }
      : {
          images:[{
            content_type:file.type,
            base64
          }]
        };

    const result = await env.AI.run(
      "@cf/cloudflare/clairic",
      {
        model:"clairic",
        state:"Read this Indian pharmaceutical distributor purchase invoice. Extract only information visibly present. Do not guess missing values. For every product row include medicine name, batch, expiry, quantity, free quantity, rate, GST and HSN in one text entry.",
        ...media,
        reference_date:now().slice(0,10),
        fields:{
          invoice_number:{
            type:"text",
            instructions:"Supplier invoice number"
          },
          invoice_date:{
            type:"date",
            instructions:"Invoice issue date"
          },
          supplier_name:{
            type:"text",
            instructions:"Distributor or supplier legal name"
          },
          supplier_gstin:{
            type:"text",
            instructions:"Supplier GSTIN"
          },
          invoice_total:{
            type:"number",
            decimals:2,
            instructions:"Final payable invoice total"
          },
          subtotal:{
            type:"number",
            decimals:2,
            instructions:"Taxable subtotal before GST"
          },
          gst_total:{
            type:"number",
            decimals:2,
            instructions:"Total GST amount"
          },
          item_rows:{
            type:"list",
            items:"text",
            instructions:"Each medicine/product line separately. Include product name, batch number, expiry, quantity, free quantity, purchase rate, GST percentage and HSN. Preserve the printed values."
          }
        }
      }
    );

    return json({
      ok:true,
      draft_key:draftKey,
      file_name:String(file.name||"invoice").slice(0,180),
      file_type:file.type,
      file_size:file.size,
      answers:result.answers||{},
      usage:result.usage||null,
      review_required:true
    },200,origin);

  } catch(e) {
    console.error("DRS invoice OCR failed:",e);
    return json({
      error:"Invoice scan failed. Please enter invoice details manually."
    },500,origin);
  }
}

/* END DRS DISTRIBUTOR INVOICE OCR SCAN */
/* DRS PRIVATE R2 INVOICE UPLOAD */

if (p.startsWith("/api/purchases/") &&
    p.endsWith("/upload-invoice") &&
    method === "POST") {
  if (u.role !== "admin") {
    return json({error:"Admin access required"},403,origin);
  }
  if (!env.PURCHASE_BUCKET) {
    return json({error:"Private storage unavailable"},503,origin);
  }

  const purchaseId = decodeURIComponent(
    p.split("/")[3] || ""
  );

  if (!purchaseId) {
    return json({error:"Purchase ID required"},400,origin);
  }

  const purchase = await env.DB.prepare(
    "SELECT id,invoice_file_key FROM purchases WHERE id=?"
  ).bind(purchaseId).first();

  if (!purchase) {
    return json({error:"Purchase not found"},404,origin);
  }

  const form = await req.formData();
  const file = form.get("file");

  if (!file || typeof file.arrayBuffer !== "function") {
    return json({error:"Invoice file required"},400,origin);
  }

  const allowed = [
    "application/pdf",
    "image/jpeg",
    "image/png"
  ];

  if (!allowed.includes(file.type)) {
    return json({error:"Only PDF, JPG and PNG files allowed"},400,origin);
  }

  if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
    return json({error:"Maximum file size is 5 MB"},400,origin);
  }

  const key = "purchase-invoices/" +
    purchaseId + "/" + crypto.randomUUID();

  try {
    await env.PURCHASE_BUCKET.put(key,file.stream(),{
      httpMetadata:{contentType:file.type}
    });

    await env.DB.prepare(`
      UPDATE purchases
      SET invoice_file_key=?,
          invoice_file_name=?,
          invoice_file_type=?,
          invoice_file_size=?,
          invoice_file_uploaded_at=?
      WHERE id=?
    `).bind(
      key,
      String(file.name || "invoice").slice(0,180),
      file.type,
      file.size,
      now(),
      purchaseId
    ).run();

    if (purchase.invoice_file_key) {
      await env.PURCHASE_BUCKET.delete(
        purchase.invoice_file_key
      );
    }

    return json({
      ok:true,
      message:"Invoice uploaded securely"
    },200,origin);

  } catch(e) {
    await env.PURCHASE_BUCKET.delete(key);
    console.error("R2 invoice upload failed:",e);
    return json({error:"Invoice upload failed"},500,origin);
  }
}

/* END DRS PRIVATE R2 INVOICE UPLOAD */

  /* DRS PRIVATE R2 INVOICE VIEW / DOWNLOAD */

if (
  p.startsWith("/api/purchases/") &&
  p.endsWith("/invoice") &&
  method === "GET"
) {
  if (u.role !== "admin") {
    return json({error:"Admin access required"},403,origin);
  }

  if (!env.PURCHASE_BUCKET) {
    return json({error:"Private storage unavailable"},503,origin);
  }

  const purchaseId = decodeURIComponent(
    p.split("/")[3] || ""
  );

  const purchase = await env.DB.prepare(`
    SELECT invoice_file_key, invoice_file_name,
           invoice_file_type
    FROM purchases
    WHERE id=?
  `).bind(purchaseId).first();

  if (!purchase || !purchase.invoice_file_key) {
    return json({error:"Invoice file not found"},404,origin);
  }

  const object = await env.PURCHASE_BUCKET.get(
    purchase.invoice_file_key
  );

  if (!object) {
    return json({error:"Stored invoice not found"},404,origin);
  }

  const safeName = String(
    purchase.invoice_file_name || "invoice"
  ).replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,150);

  return new Response(object.body,{
    status:200,
    headers:{
      "Content-Type":purchase.invoice_file_type || "application/octet-stream",
      "Content-Disposition":`inline; filename="${safeName}"`,
      "Content-Length":String(object.size),
      "Cache-Control":"private, no-store",
      "X-Content-Type-Options":"nosniff",
      "Access-Control-Allow-Origin":origin,
      "Access-Control-Allow-Credentials":"true",
      "Vary":"Origin"
    }
  });
}

/* END DRS PRIVATE R2 INVOICE VIEW / DOWNLOAD */
    /* PURCHASES */

  if (p === "/api/purchases" && method === "POST") {
    const b = await body(req);

    if (!Array.isArray(b.items) || !b.items.length) {
      return json({ error: "Purchase items required" }, 400, origin);
    }

    if (b.items.length > 300) {
      return json({ error: "Maximum 300 items allowed" }, 400, origin);
    }

    const purchaseDate = b.purchase_date || now().slice(0, 10);

    if (!validDate(purchaseDate)) {
      return json({ error: "Invalid purchase date" }, 400, origin);
    }

    if (b.supplier_id) {
      const supplier = await env.DB.prepare(
        "SELECT id FROM suppliers WHERE id=?"
      ).bind(b.supplier_id).first();

      if (!supplier) {
        return json({ error: "Invalid supplier" }, 400, origin);
      }
    }
    // Validate uploaded invoice draft before saving purchase.
    const invoiceDraftKey = clean(b.invoice_draft_key);
    const invoiceFileName = clean(b.invoice_file_name).slice(0, 180);

    let invoiceDraftObject = null;

    if (invoiceDraftKey) {
      if (
        !invoiceDraftKey.startsWith("purchase-invoices/drafts/") ||
        invoiceDraftKey.includes("..")
      ) {
        return json({ error: "Invalid invoice draft" }, 400, origin);
      }

      invoiceDraftObject = await env.PURCHASE_BUCKET.get(invoiceDraftKey);

      if (!invoiceDraftObject) {
        return json({
          error: "Uploaded invoice draft not found. Please scan the invoice again."
        }, 400, origin);
      }
    }
    const checked = [];
    let total = 0;

    for (const x of b.items) {
      const qty = num(x.quantity);
      const freeQty = num(x.free_quantity);
      const price = num(x.purchase_price);
      const gst = num(x.gst_rate);

      if (
        qty <= 0 ||
        freeQty < 0 ||
        price < 0 ||
        gst < 0 ||
        gst > 100
      ) {
        return json({ error: "Invalid purchase item quantity, price or GST" }, 400, origin);
      }

      let medicineId = clean(x.medicine_id);

      if (medicineId) {
        const med = await env.DB.prepare(
          "SELECT id FROM medicines WHERE id=?"
        ).bind(medicineId).first();

        if (!med) {
          return json({ error: "Selected medicine not found" }, 400, origin);
        }
      } else {
        const name = clean(x.name);
        const batch = clean(x.batch_no);
        const expiry = clean(x.expiry);

        if (!name || !batch || !validDate(expiry)) {
          return json({
            error: "New medicine requires name, batch number and valid expiry"
          }, 400, origin);
        }

        medicineId = id();
      }

      const lineTotal = Number(
        (qty * price * (1 + gst / 100)).toFixed(2)
      );

      total += lineTotal;

      checked.push({
        source: x,
        medicineId,
        qty,
        freeQty,
        price,
        gst,
        lineTotal
      });
    }

    total = Number(total.toFixed(2));

    const pid = id();
    const createdAt = now();
    const stmts = [];

        // Purchase header with optional invoice attachment.
    const invoiceFinalKey = invoiceDraftObject
      ? "purchase-invoices/" + pid + "/" + crypto.randomUUID()
      : null;

    const invoiceFileType = invoiceDraftObject
      ? (invoiceDraftObject.httpMetadata?.contentType || "application/octet-stream")
      : null;

    const invoiceFileSize = invoiceDraftObject
      ? invoiceDraftObject.size
      : null;

    stmts.push(env.DB.prepare(`
      INSERT INTO purchases(
        id,
        supplier_id,
        invoice_no,
        purchase_date,
        total,
        notes,
        created_at,
        invoice_file_key,
        invoice_file_name,
        invoice_file_type,
        invoice_file_size,
        invoice_file_uploaded_at
      )
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
    `).bind(
      pid,
      b.supplier_id || null,
      clean(b.invoice_no),
      purchaseDate,
      total,
      clean(b.notes),
      createdAt,
      invoiceFinalKey,
      invoiceDraftObject ? (invoiceFileName || "purchase-invoice") : null,
      invoiceFileType,
      invoiceFileSize,
      invoiceDraftObject ? createdAt : null
    ));
    for (const item of checked) {
      const x = item.source;

      // Create medicine/batch if medicine_id was not supplied.
      if (!clean(x.medicine_id)) {
        const category = clean(x.category || "MEDICINE").toUpperCase();

        if (!["MEDICINE", "BABY_CARE"].includes(category)) {
          return json({ error: "Invalid product category" }, 400, origin);
        }

        const prescription = num(x.requires_prescription || 0);

        if (![0, 1].includes(prescription)) {
          return json({ error: "Invalid prescription setting" }, 400, origin);
        }

        stmts.push(env.DB.prepare(`
          INSERT INTO medicines(
            id,name,generic_name,manufacturer,batch_no,expiry,
            hsn,gst_rate,purchase_price,selling_price,quantity,
            reorder_level,barcode,created_at,updated_at,
            category,subcategory,drug_schedule,requires_prescription,
            pack,mrp
          )
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        `).bind(
          item.medicineId,
          clean(x.name),
          clean(x.generic_name),
          clean(x.manufacturer),
          clean(x.batch_no),
          clean(x.expiry),
          clean(x.hsn),
          item.gst,
          item.price,
          num(x.selling_price),
          0,
          num(x.reorder_level),
          clean(x.barcode),
          createdAt,
          createdAt,
          category,
          clean(x.subcategory).toUpperCase(),
          clean(x.drug_schedule).toUpperCase(),
          prescription,
          clean(x.pack),
          num(x.mrp)
        ));
      }

          // Move original invoice from draft to permanent private R2 storage.
    try {
      if (invoiceDraftObject && invoiceFinalKey) {
        await env.PURCHASE_BUCKET.put(
          invoiceFinalKey,
          invoiceDraftObject.body,
          {
            httpMetadata: {
              contentType: invoiceFileType
            }
          }
        );
      }

      // Save purchase, items and stock updates together.
      await env.DB.batch(stmts);

    } catch (e) {
      // Remove final invoice if purchase database save fails.
      if (invoiceFinalKey) {
        try {
          await env.PURCHASE_BUCKET.delete(invoiceFinalKey);
        } catch (_) {}
      }

      throw e;
    }

    // Delete temporary draft only after successful purchase save.
    if (invoiceDraftKey && invoiceDraftObject) {
      try {
        await env.PURCHASE_BUCKET.delete(invoiceDraftKey);
      } catch (e) {
        console.error("Invoice draft cleanup failed:", e);
      }
    }
        INSERT INTO purchase_items(
          id,purchase_id,medicine_id,quantity,
          purchase_price,gst_rate,line_total,free_quantity,pack
        )
        VALUES(?,?,?,?,?,?,?,?,?)
      `).bind(
        id(),
        pid,
        item.medicineId,
        item.qty,
        item.price,
        item.gst,
        item.lineTotal,
        item.freeQty,
        clean(x.pack)
      ));

      // Add paid + free units to batch stock.
      stmts.push(env.DB.prepare(`
        UPDATE medicines
        SET quantity=quantity+?,
            purchase_price=?,
            gst_rate=?,
            updated_at=?
        WHERE id=?
      `).bind(
        item.qty + item.freeQty,
        item.price,
        item.gst,
        createdAt,
        item.medicineId
      ));
    }

    // Save purchase, items and stock updates together.
    await env.DB.batch(stmts);

    await audit(env, u, "purchase.create", "purchase", pid, {
      total,
      item_count: checked.length
    });

    return json({
      ok: true,
      id: pid,
      total,
      item_count: checked.length
    }, 201, origin);
  }
/* PURCHASE HISTORY */

if (p === "/api/purchases" && method === "GET") {
  const result = await env.DB.prepare(`
    SELECT
      p.id,
      p.invoice_no,
      p.purchase_date,
      p.total,
      p.notes,
p.invoice_file_name,
p.invoice_file_size,
p.invoice_file_uploaded_at,
p.created_at,
      p.discount,
      p.gross_total,
      p.gst_total,
      p.taxable_total,
      s.name AS supplier_name,
      s.phone AS supplier_phone,
      s.gstin AS supplier_gstin,
      COUNT(pi.id) AS item_count
    FROM purchases p
    LEFT JOIN suppliers s ON s.id = p.supplier_id
    LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
    GROUP BY p.id
    ORDER BY p.purchase_date DESC, p.created_at DESC
    LIMIT 500
  `).all();

  return json({
    ok: true,
    total: result.results.length,
    items: result.results
  }, 200, origin);
}

/* PURCHASE INVOICE DETAILS */

if (p.startsWith("/api/purchases/") && method === "GET") {
  const purchaseId = decodeURIComponent(
    p.slice("/api/purchases/".length)
  );

  if (!purchaseId || purchaseId.includes("/")) {
    return json({ error: "Invalid purchase ID" }, 400, origin);
  }

  const purchase = await env.DB.prepare(`
    SELECT
      p.id,
      p.invoice_no,
      p.purchase_date,
      p.total,
      p.notes,
      p.invoice_file_name,
p.invoice_file_size,
p.invoice_file_uploaded_at,
      p.created_at,
      p.discount,
      p.gross_total,
      p.gst_total,
      p.taxable_total,
      s.name AS supplier_name,
      s.phone AS supplier_phone,
      s.gstin AS supplier_gstin,
      s.address AS supplier_address
    FROM purchases p
    LEFT JOIN suppliers s ON s.id = p.supplier_id
    WHERE p.id = ?
    LIMIT 1
  `).bind(purchaseId).first();

  if (!purchase) {
    return json({ error: "Purchase invoice not found" }, 404, origin);
  }

  const result = await env.DB.prepare(`
    SELECT
      pi.id,
      pi.medicine_id,
      m.name AS medicine_name,
      m.batch_no,
      m.expiry,
      m.hsn,
      pi.quantity,
      pi.free_quantity,
      pi.purchase_price,
      pi.gst_rate,
      pi.line_total,
      pi.pack
    FROM purchase_items pi
    LEFT JOIN medicines m ON m.id = pi.medicine_id
    WHERE pi.purchase_id = ?
    ORDER BY pi.rowid ASC
  `).bind(purchaseId).all();

  return json({
    ok: true,
    purchase,
    items: result.results
  }, 200, origin);
}

/* END PURCHASE INVOICE DETAILS */
  
/* END PURCHASE HISTORY */
  /* CREATE INVOICE */

  if (p === "/api/invoices" && method === "POST") {
    const b = await body(req);

    if (!Array.isArray(b.items) || !b.items.length || !b.customer_name) {
      return json({ error: "Customer and invoice items required" }, 400, origin);
    }

    const checked = [];
    let subtotal = 0;
    let cgst = 0, sgst = 0, igst = 0;

    for (const x of b.items) {
      const m = await env.DB.prepare(
        "SELECT * FROM medicines WHERE id=?"
      ).bind(x.medicine_id).first();

      const q = num(x.quantity);

      if (!m || q <= 0 || m.quantity < q) {
        return json({
          error: `Insufficient stock: ${m?.name || "item"}`
        }, 409, origin);
      }

      if (m.expiry < now().slice(0, 10)) {
        return json({ error: `Expired batch: ${m.name}` }, 409, origin);
      }

      const taxable = q * num(m.selling_price);
      const tax = taxable * num(m.gst_rate) / 100;

      subtotal += taxable;

      checked.push({ m, q, taxable, tax });
    }

    const discount = Math.min(subtotal, Math.max(0, num(b.discount)));
    const factor = subtotal > 0 ? (subtotal - discount) / subtotal : 1;

    for (const x of checked) {
      x.taxable = Number((x.taxable * factor).toFixed(2));
      x.tax = Number((x.taxable * num(x.m.gst_rate) / 100).toFixed(2));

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

    await env.DB.prepare(`
      INSERT INTO invoices(
        id,invoice_no,customer_name,customer_phone,place_of_supply,
        supply_type,subtotal,discount,cgst,sgst,igst,grand_total,
        payment_mode,status,created_at
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'paid',?)
    `).bind(
      iid, invoiceNo, b.customer_name, b.customer_phone || "",
      b.place_of_supply || "Rajasthan",
      b.supply_type === "inter" ? "inter" : "intra",
      subtotal, discount, cgst, sgst, igst, grand,
      b.payment_mode || "Cash", now()
    ).run();

    const stmts = [];

    for (const x of checked) {
      const m = x.m;
      const tc = b.supply_type === "inter" ? 0 : x.tax / 2;
      const ti = b.supply_type === "inter" ? x.tax : 0;

      stmts.push(env.DB.prepare(`
        INSERT INTO invoice_items(
          id,invoice_id,medicine_id,medicine_name,batch_no,hsn,
          quantity,rate,gst_rate,taxable,cgst,sgst,igst,line_total
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      `).bind(
        id(), iid, m.id, m.name, m.batch_no, m.hsn,
        x.q, m.selling_price, m.gst_rate,
        x.taxable, tc, tc, ti, x.taxable + x.tax
      ));
    }

    // Existing D1 invoice trigger handles stock deduction.
    await env.DB.batch(stmts);

    await audit(env, u, "invoice.create", "invoice", iid, {
      invoiceNo, grand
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
    }, 201, origin);
  }

  /* INVOICE LIST */

  if (p === "/api/invoices" && method === "GET") {
    const r = await env.DB.prepare(
      "SELECT * FROM invoices ORDER BY created_at DESC LIMIT 300"
    ).all();

    return json({ items: r.results }, 200, origin);
  }

  /* INVOICE DETAIL */

  if (p.startsWith("/api/invoices/") && method === "GET") {
    const iid = p.split("/").pop();

    const inv = await env.DB.prepare(
      "SELECT * FROM invoices WHERE id=?"
    ).bind(iid).first();

    if (!inv) return json({ error: "Not found" }, 404, origin);

    const items = await env.DB.prepare(
      "SELECT * FROM invoice_items WHERE invoice_id=?"
    ).bind(iid).all();

    return json({
      invoice: inv,
      items: items.results
    }, 200, origin);
  }

  /* ADMIN PRESCRIPTIONS */

  if (p === "/api/prescriptions" && method === "GET") {
    const r = await env.DB.prepare(`
      SELECT id,customer_name,phone,original_name,status,
      admin_note,created_at
      FROM prescriptions
      ORDER BY created_at DESC
      LIMIT 300
    `).all();

    return json({ items: r.results }, 200, origin);
  }

  if (p.startsWith("/api/prescriptions/") && method === "PATCH") {
    const pid = p.split("/").pop();
    const b = await body(req);

    if (!["new", "reviewing", "contacted", "completed", "rejected"].includes(b.status)) {
      return json({ error: "Invalid status" }, 400, origin);
    }

    await env.DB.prepare(`
      UPDATE prescriptions
      SET status=?,admin_note=?,updated_at=?
      WHERE id=?
    `).bind(b.status, b.admin_note || "", now(), pid).run();

    await audit(env, u, "prescription.update", "prescription", pid, b);

    return json({ ok: true }, 200, origin);
  }

  /* REPORTS */

  if (p === "/api/reports" && method === "GET") {
    const from = url.searchParams.get("from") || "2000-01-01";
    const to = url.searchParams.get("to") || "2999-12-31";

    if (!validDate(from) || !validDate(to)) {
      return json({ error: "Invalid report dates" }, 400, origin);
    }

    const r = await env.DB.prepare(`
      SELECT date(created_at) day,COUNT(*) bills,
      SUM(subtotal) subtotal,
      SUM(cgst+sgst+igst) tax,
      SUM(grand_total) total
      FROM invoices
      WHERE date(created_at) BETWEEN ? AND ?
      AND status='paid'
      GROUP BY date(created_at)
      ORDER BY day DESC
    `).bind(from, to).all();

    return json({ items: r.results }, 200, origin);
  }

  /* SETTINGS */

  if (p === "/api/settings" && method === "GET") {
    const r = await env.DB.prepare(
      "SELECT key,value FROM settings"
    ).all();

    return json({
      settings: Object.fromEntries(r.results.map(x => [x.key, x.value]))
    }, 200, origin);
  }

  if (p === "/api/settings" && method === "PUT") {
    const b = await body(req);

    for (const [k, v] of Object.entries(b)) {
      if (!/^[a-z_]{2,40}$/.test(k)) continue;

      await env.DB.prepare(`
        INSERT INTO settings(key,value,updated_at)
        VALUES(?,?,?)
        ON CONFLICT(key) DO UPDATE SET
        value=excluded.value,
        updated_at=excluded.updated_at
      `).bind(k, String(v), now()).run();
    }

    await audit(env, u, "settings.update", "settings", null, b);

    return json({ ok: true }, 200, origin);
  }

  /* AUDIT */

  if (p === "/api/audit" && method === "GET") {
    const r = await env.DB.prepare(`
      SELECT action,entity,entity_id,details,created_at
      FROM audit_log
      ORDER BY created_at DESC
      LIMIT 200
    `).all();

    return json({ items: r.results }, 200, origin);
  }

  return json({ error: "Not found" }, 404, origin);
}

/* WORKER ENTRY */

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin") || "";

    if (url.pathname.startsWith("/api/")) {
      if (origin && origin !== SITE) {
        return new Response("Origin not allowed", { status: 403 });
      }

      if (req.method === "OPTIONS") {
        return new Response(null, {
          status: 204,
          headers: {
            "access-control-allow-origin": origin || SITE,
            "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
            "access-control-allow-headers": "Content-Type, Authorization",
            "access-control-allow-credentials": "true",
            "access-control-max-age": "86400",
            "vary": "Origin"
          }
        });
      }

      try {
        return await handle(req, env, origin || SITE);
      } catch (e) {
        console.error("DRS API ERROR", {
          path: url.pathname,
          method: req.method,
          message: e instanceof Error ? e.message : String(e)
        });

        return json({
          error: "Server error",
          detail: env.ENVIRONMENT === "development"
            ? String(e)
            : "Check Worker logs."
        }, 500, origin || SITE);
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
