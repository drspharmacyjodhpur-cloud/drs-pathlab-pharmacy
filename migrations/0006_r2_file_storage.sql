
-- DRS R2 PRIVATE FILE STORAGE
-- Migration 0006

ALTER TABLE purchases
ADD COLUMN invoice_file_key TEXT;

ALTER TABLE purchases
ADD COLUMN invoice_file_name TEXT;

ALTER TABLE purchases
ADD COLUMN invoice_file_type TEXT;

ALTER TABLE purchases
ADD COLUMN invoice_file_size INTEGER;

ALTER TABLE purchases
ADD COLUMN invoice_file_uploaded_at TEXT;

ALTER TABLE prescriptions
ADD COLUMN file_size INTEGER;
