PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
 salt TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'admin', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS medicines (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, generic_name TEXT, manufacturer TEXT,
 batch_no TEXT NOT NULL, expiry TEXT NOT NULL, hsn TEXT, gst_rate REAL NOT NULL DEFAULT 0,
 purchase_price REAL NOT NULL DEFAULT 0, selling_price REAL NOT NULL DEFAULT 0,
 quantity REAL NOT NULL DEFAULT 0, reorder_level REAL NOT NULL DEFAULT 0,
 barcode TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_medicines_name ON medicines(name);
CREATE INDEX IF NOT EXISTS idx_medicines_expiry ON medicines(expiry);
CREATE TABLE IF NOT EXISTS suppliers (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT, gstin TEXT, address TEXT,
 created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS purchases (
 id TEXT PRIMARY KEY, supplier_id TEXT, invoice_no TEXT, purchase_date TEXT NOT NULL,
 total REAL NOT NULL, notes TEXT, created_at TEXT NOT NULL,
 FOREIGN KEY(supplier_id) REFERENCES suppliers(id)
);
CREATE TABLE IF NOT EXISTS purchase_items (
 id TEXT PRIMARY KEY, purchase_id TEXT NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
 medicine_id TEXT NOT NULL REFERENCES medicines(id), quantity REAL NOT NULL,
 purchase_price REAL NOT NULL, gst_rate REAL NOT NULL DEFAULT 0, line_total REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS customers (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT, address TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS invoices (
 id TEXT PRIMARY KEY, invoice_no TEXT UNIQUE NOT NULL, customer_id TEXT,
 customer_name TEXT NOT NULL, customer_phone TEXT, place_of_supply TEXT NOT NULL DEFAULT 'Rajasthan',
 supply_type TEXT NOT NULL DEFAULT 'intra', subtotal REAL NOT NULL, discount REAL NOT NULL DEFAULT 0,
 cgst REAL NOT NULL DEFAULT 0, sgst REAL NOT NULL DEFAULT 0, igst REAL NOT NULL DEFAULT 0,
 grand_total REAL NOT NULL, payment_mode TEXT NOT NULL DEFAULT 'Cash',
 status TEXT NOT NULL DEFAULT 'paid', created_at TEXT NOT NULL,
 FOREIGN KEY(customer_id) REFERENCES customers(id)
);
CREATE TABLE IF NOT EXISTS invoice_items (
 id TEXT PRIMARY KEY, invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
 medicine_id TEXT NOT NULL REFERENCES medicines(id), medicine_name TEXT NOT NULL,
 batch_no TEXT NOT NULL, hsn TEXT, quantity REAL NOT NULL, rate REAL NOT NULL,
 gst_rate REAL NOT NULL, taxable REAL NOT NULL, cgst REAL NOT NULL, sgst REAL NOT NULL,
 igst REAL NOT NULL, line_total REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS prescriptions (
 id TEXT PRIMARY KEY, customer_name TEXT NOT NULL, phone TEXT NOT NULL,
 file_key TEXT NOT NULL, original_name TEXT, mime_type TEXT, status TEXT NOT NULL DEFAULT 'new',
 admin_note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_log (
 id TEXT PRIMARY KEY, user_id TEXT, action TEXT NOT NULL, entity TEXT, entity_id TEXT,
 details TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
 key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS counters (
 key TEXT PRIMARY KEY, value INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO counters(key,value) VALUES ('invoice',0);
