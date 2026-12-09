# API Specification — SmartWater ERP v1.0

**Status:** DRAFT — Phase 00 Baseline  
**Base Path:** `/api/v1`  
**Swagger / OpenAPI UI:** `/api/docs`

## 1. Conventions

- **Authentication:** `HttpOnly` cookie `sw_session` (backed by SHA-256 token hash in `sessions`).
- **CSRF:** Mutating methods (`POST`, `PUT`, `PATCH`, `DELETE`) except `/api/v1/auth/login` require `X-CSRF-Token` header matching the active session CSRF token.
- **Standard Error Payload:** `{ statusCode, code, message, details?, requestId, timestamp, path }`
- **Optimistic Locking:** `PATCH` endpoints require `version` matching DB row; stale updates return `409 Conflict`.

## 2. Phase 00 Endpoint Catalog

| Method | Path | Permission Required | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Live MySQL 8.4 + Redis probe & version info |
| `POST` | `/api/v1/auth/login` | Public (Rate Limited) | Authenticate, set session + CSRF cookies |
| `POST` | `/api/v1/auth/logout` | Authenticated | Revoke session & clear cookies |
| `GET` | `/api/v1/auth/me` | Authenticated | Current user, roles, permissions, branches, CSRF token |
| `GET` | `/api/v1/dashboard/summary` | `dashboard.read` | Live DB KPIs & charts (branch-scoped) |
| `GET/POST/PATCH` | `/api/v1/roles` | `role.*` | Role CRUD + permission matrix (`PUT /roles/:id/permissions`) |
| `GET` | `/api/v1/permissions` | `role.read` | List all system permissions |
| `GET/POST/PATCH` | `/api/v1/companies` | `company.*` | Company CRUD + deactivate |
| `GET/POST/PATCH` | `/api/v1/branches` | `branch.*` | Branch CRUD + deactivate (branch-scoped) |
| `GET/POST/PATCH` | `/api/v1/products` | `product.*` | Product CRUD + `/lookups` + deactivate |
| `GET/POST/PATCH` | `/api/v1/customers` | `customer.*` | Customer CRUD + deactivate (strict branch scope) |
| `GET/POST/PATCH` | `/api/v1/factories` | `factory.*` | Factory CRUD + deactivate (branch-scoped) |
| `GET/POST/PATCH` | `/api/v1/departments` | `department.*` | Department CRUD + deactivate |
| `GET/POST/PATCH` | `/api/v1/units`, `/unit-conversions` | `uom.*` | Units of Measure & Conversion factors |
| `GET/POST/PATCH` | `/api/v1/suppliers` | `supplier.*` | Supplier CRUD + deactivate |
| `GET/POST/PATCH` | `/api/v1/warehouses` | `warehouse.*` | Warehouse CRUD + deactivate (branch-scoped) |
| `GET` | `/api/v1/inventory/balances`, `/lots`, `/ledger`, `/barcode/:code` | `inventory.read` | Stock Balances, Lots, Append-only Ledger & Barcode lookup |
| `POST` | `/api/v1/inventory/receive`, `/issue`, `/transfer` | `inventory.*` | Transactional Stock movements with Idempotency Key & QC/negative-stock gates |
| `GET/POST` | `/api/v1/inventory/counts`, `/counts/:id/post` | `inventory.count` | Physical Stock Count & atomic variance posting |
| `GET` | `/api/v1/audit-logs` | `audit.read` | Paginated immutable audit trail |
| `GET` | `/api/v1/security-logs` | `audit.read` | Paginated security event log |
