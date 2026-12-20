-- DRS Pharmacy: Supplier purchase invoice totals

ALTER TABLE purchases
ADD COLUMN discount REAL NOT NULL DEFAULT 0;

ALTER TABLE purchases
ADD COLUMN gross_total REAL NOT NULL DEFAULT 0;

ALTER TABLE purchases
ADD COLUMN gst_total REAL NOT NULL DEFAULT 0;

ALTER TABLE purchases
ADD COLUMN taxable_total REAL NOT NULL DEFAULT 0;
