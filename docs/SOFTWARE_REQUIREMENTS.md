# Software Requirements Specification (SRS) — SmartWater ERP v1.0

**Status:** DRAFT — Phase 00 Baseline

## 1. Functional Requirements (Summary by Phase)

- **FR-00 (Phase 00):** Secure Auth (Argon2id + HttpOnly Session + CSRF + Brute-force Lockout), Granular RBAC (Module/Page/Action/DataScope), Append-Only Audit & Security Logs, Organization Master (Company/Branch/Factory/Department), Product & Customer Master CRUD, Live DB Dashboard, System Health Check.
- **FR-01 (Phase 01):** Full UOM Conversions, Raw Material/Packaging/Returnable Warehouses, Stock Ledger (FIFO/FEFO), Stock Receive/Issue/Transfer/Count, Barcode/QR.
- **FR-02 (Phase 02):** BOM, MRP, Production Orders, Batches, RO/UV/Ozone Monitoring, MOPH 462 & GMP 420 Checklists, QA Release, Two-way Traceability, Product Recall.
- **FR-03..08 (Phases 03–08):** Sales/CRM, Fleet & Offline Driver PWA, Double-Entry Accounting & Thai Tax Documents, HR/Payroll & Document Control, Customer Portal & Adapters, BI Dashboards.

## 2. Non-Functional Requirements

- **Security:** OWASP ASVS aligned, Argon2id, HttpOnly cookies, CSRF tokens, rate limiting, Helmet CSP headers, parameterized ORM queries, strict Zod/class-validator DTO validation.
- **Accessibility & UX:** WCAG 2.2 AA compliance, Light/Dark modes, responsive across `1920x1080`, `1366x768`, `768x1024`, `390x844`.
- **Reliability:** DB transactions for multi-table writes, optimistic locking (`version`), idempotent BullMQ background jobs.
