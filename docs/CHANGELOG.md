# Changelog — SmartWater ERP v1.0

## [1.1.0-phase01] — Phase 01 Master Data & Inventory (2026-12-09)
### Added
- Incremental MySQL 8.4 migration (`20261209010000_phase_01_master_inventory`) adding `unit_conversions`, `suppliers`, `warehouses`, `stock_lots`, `stock_balances`, `stock_movements`, `stock_counts`, `stock_count_lines`.
- NestJS API Modules: `OrganizationModule` (Factories/Departments), `UomModule` (Units/Conversions), `SuppliersModule`, `WarehousesModule`, and `InventoryModule` (Receive, Issue with QC/Expiry/Negative-Stock gates, Transfer, Barcode Lookup, Ledger, Stock Counts).
- Next.js Admin Pages: `/master/organization`, `/master/units`, `/procurement/suppliers`, `/inventory/warehouses`, `/inventory/stock`, `/inventory/ledger`, `/inventory/counts`, plus updated Sidebar navigation.
- Unit tests (`inventory.service.spec.ts` + expanded `validation.spec.ts`), integration suite (`phase01.integration.spec.ts`), and Playwright E2E spec (`tests/e2e/phase01.spec.ts`).

## [1.0.0-rc01] — Phase 00 Foundation (2026-12-09)
### Added
- Monorepo workspace (`apps/web`, `apps/api`, `apps/worker`, `apps/customer-portal`, `apps/driver-portal`, `packages/*`).
- Infrastructure templates (`infrastructure/docker/docker-compose.yml` MySQL 8.4 on `3307` + Redis 7 on `6379`, Dockerfiles, Nginx TLS template, dev/test backup/restore PowerShell scripts, GitHub Actions CI).
- Standard documentation suite (36 documents in `docs/`), `AGENTS.md`, and 8 `.agents/rules/*.md` workspace rules.
- Shared packages: `@smartwater/config`, `@smartwater/types`, `@smartwater/utils`, `@smartwater/validation`, `@smartwater/ui`, `@smartwater/database` (Prisma schema with 20 MySQL 8.4 models + `[DEMO]` seed logic).
- NestJS 11 REST API (`/api/v1`, Swagger `/api/docs`): Argon2id Auth, SHA-256 HttpOnly Session, CSRF Guard, Brute-force Lockout, Granular RBAC & BranchScope isolation, Append-only Audit/Security Logs, Company/Branch/Product/Customer CRUD, Live Dashboard & Health endpoints, plus BullMQ Worker.
- Next.js 15 App Router Admin UI: Thai-first `AppShell` (collapsible/searchable 7-group Sidebar, Light/Dark, TH/EN), TanStack Table `DataTable`, `AuditHistoryModal`, SweetAlert2 confirmations, Login, Dashboard (Recharts), Companies, Branches, Products, Customers, Roles & Permission Matrix, Audit & Security Logs, and Upcoming Module roadmap view.
- Unit tests (12/12 passing), Integration test suite (`phase00.integration.spec.ts`), and Playwright E2E + WCAG 2.2 AA suite (`tests/e2e/phase00.spec.ts`).
- Ubuntu 24.04 LTS VPS Deployment Kit: initial Prisma MySQL 8.4 migration (`20261209000000_init_phase_00_foundation`), `.dockerignore`, hardened `node:22-bookworm-slim` Dockerfiles, `docker-compose.vps.yml`, `.env.staging.example`, `.env.production.example`, Nginx ACME bootstrap & HTTPS configs, and `scripts/vps/*.sh` automation scripts.
