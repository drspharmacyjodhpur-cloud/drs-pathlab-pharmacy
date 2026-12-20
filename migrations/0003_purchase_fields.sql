-- DRS Pharmacy: Purchase and medicine batch fields

ALTER TABLE medicines
ADD COLUMN pack TEXT NOT NULL DEFAULT '';

ALTER TABLE medicines
ADD COLUMN mrp REAL NOT NULL DEFAULT 0;

ALTER TABLE purchase_items
ADD COLUMN free_quantity REAL NOT NULL DEFAULT 0;

ALTER TABLE purchase_items
ADD COLUMN pack TEXT NOT NULL DEFAULT '';
