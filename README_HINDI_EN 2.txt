DRS PATH LAB & PHARMACY — UNIFIED DEVELOPMENT PACKAGE
=====================================================

WHAT THIS ZIP CONTAINS
- Premium public website pages (root index.html, pharmacy, path lab, home collection, packages, contact, about)
- Admin interface at /admin
- Cloudflare Worker API source
- D1 starter schema for a NEW test database
- Hindi setup and safety instructions

IMPORTANT STATUS — DEVELOPMENT / TEST ONLY
This is a unified development package, NOT a certified production pharmacy ERP.
Do not use real patient data, live billing, or live stock until all tests and independent security/tax review are complete.

IMPLEMENTED IN THE INCLUDED STARTER
- Admin bootstrap/login/logout using PBKDF2 password hashing and HttpOnly session cookie
- Dashboard summaries
- Medicine list/create/update
- Supplier create/list
- Purchase and invoice API scaffolding with GST split and invoice history
- Reports, settings and audit-log API scaffolding
- Premium public website

KNOWN LIMITATIONS / NOT READY FOR LIVE USE
- Inventory relies on the existing D1 triggers and the current medicines table's single batch fields. It is NOT true multi-batch inventory; do not call it batch-safe.
- Purchase and invoice flows need transaction/concurrency tests, returns/void/credit-note support, and independent GST/tax validation.
- No barcode scanner workflow, controlled-drug statutory registers, or role-based staff permissions.
- Prescription file upload is deliberately disabled because private R2 storage is not configured. Do not collect prescriptions through a public file upload until private storage, rate limiting, malware scanning, consent/privacy notice and retention policy are implemented.
- Backups/restore drills and independent security review are still required.
- Print output is browser print / Save as PDF; printer paper size is configured in the device print dialog.

PROTECT EXISTING CLOUDflare RESOURCES
- Do NOT change drspathlab.com DNS/custom domain.
- Do NOT edit/delete sparkling-frost-347e, super-shadow-874d, snowy-feather-0461 or drs-pharmacy-test until this package is tested separately.
- Use a separate test Worker/project. Keep the existing D1 database untouched until schema and triggers are verified.

EXISTING DATABASE COMPATIBILITY
The Worker expects these existing table shapes: users(id, username, password_hash, salt, role, created_at), sessions(token_hash, user_id, expires_at, created_at), medicines(...), suppliers, purchases, purchase_items, customers, invoices, invoice_items, prescriptions, audit_log, settings, counters. It also expects low_stock_alert and expiry_alert views for the dashboard/alerts where used.
The current DRS database was previously described as having these tables and stock triggers. Verify the live D1 schema before deployment. Never run the included 0001_init.sql against the existing database without first checking migration history and schema. It is only for a fresh isolated test database.

STOCK TRIGGER REQUIREMENT
This package intentionally does not manually add/subtract stock in the Worker after inserting purchase_items/invoice_items, because the existing DRS database was described as having triggers that perform those movements. If those triggers are absent or different, do not deploy this package until the stock logic is reconciled and tested.

SETUP OVERVIEW (DO NOT DO THIS YET)
1. Upload this ZIP to GitHub as a source archive only; GitHub does not run a ZIP directly.
2. For Cloudflare deployment, extract the project and deploy the Worker folder with Wrangler or connect the repository through Cloudflare Workers Builds.
3. Bind D1 as DB to an isolated test Worker and replace the placeholder database_id in worker/wrangler.toml with the actual test D1 ID.
4. Configure BOOTSTRAP_SECRET as a Worker secret, create the first admin once, then remove the bootstrap secret.
5. Test only with dummy records and verify stock movements, invoice tax, login/logout, reports and audit logs.
6. Do not connect drspathlab.com until security, tax, backup/restore and full workflow tests pass.

BUSINESS DETAILS
DRS PATH LAB & PHARMACY
3/22 Sector 3 KBHB, Jodhpur, Rajasthan
9660073709

SERVICE ACCURACY
- The website must not claim DRS owns/operates in-house lab machines unless they are actually installed and commissioned.
- Sample collection is coordinated through an associated laboratory partner until the in-house lab is operational.
- Home collection is appointment-based and subject to availability.
- Prescription medicines require applicable prescription verification.
