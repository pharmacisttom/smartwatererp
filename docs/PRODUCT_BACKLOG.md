# Product Backlog — SmartWater ERP v1.0

**Status:** DRAFT — Active Backlog

## Phase 00 (Current Sprint — Foundation & Vertical Slice)
- [x] Monorepo setup (`pnpm` workspaces + `Turborepo` + strict TypeScript 5.9.3)
- [x] Docker Compose (MySQL 8.4 LTS on port 3307 + Redis 7) & CI workflow
- [x] Shared packages (`config`, `types`, `validation`, `utils`, `ui`, `database`)
- [x] NestJS API (`/api/v1`): Auth (Argon2id + HttpOnly Session + Lockout), CSRF, RBAC, Branch Scope, Audit/Security Logs, Health, Dashboard, Company/Branch/Product/Customer CRUD + BullMQ Worker
- [x] Next.js 15 Admin UI: Login, AppShell (Thai-first collapsible Sidebar + 7 menu groups), Dashboard (Recharts + live KPIs), Role/Company/Branch/Product/Customer CRUD, Audit History Modal
- [x] Build, Typecheck & Unit Tests (12/12 unit tests passing, 18/18 typecheck passing)
- [ ] Live Docker MySQL 8.4 + Redis migrations, Integration tests (`smartwater_test`), and Playwright E2E + WCAG 2.2 AA verification (BLOCKED waiting on Docker Desktop startup)

## Phase 01 — Master Data & Inventory (Implemented)
- [x] Factories & Departments CRUD (`/master/organization`)
- [x] UOM & Unit Conversions (`/master/units`)
- [x] Suppliers Master (`/procurement/suppliers`)
- [x] Multi-type Warehouses (`/inventory/warehouses`)
- [x] Stock Lots, Balances, Append-only Ledger, Barcode Lookup, Receive/Issue/Transfer, Stock Counts (`/inventory/stock`, `/inventory/ledger`, `/inventory/counts`)
- [x] Unit Tests for Negative Stock, QC Gate, Expiry Gate, Idempotency Key, and Stock Count Double-Post Prevention

## Upcoming Phases (Backlog)
- **Phase 02:** BOM, Production Batches, FDA 462 / GMP 420 QC Specifications, Batch Release, Traceability & Recall
- **Phase 03:** Quotations, Sales Orders, Price Lists, Credit Control, Subscriptions
- **Phase 04:** Fleet, Route Planning, Offline Driver PWA, Returnable 20L Container Ledger
- **Phase 05:** Thai Tax Invoices, Billing Notes, AR/AP, Double-Entry GL
- **Phase 06:** HR/Payroll, SOP Document Control, Machine Maintenance
- **Phase 07:** Customer Portal, LINE OA, e-Tax & IoT Adapters
- **Phase 08–09:** Role BI Dashboards, Security Pen-Test, UAT, Go-Live
