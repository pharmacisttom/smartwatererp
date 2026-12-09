# Requirement Traceability Matrix (RTM)

**Status:** DRAFT — Phase 00 Baseline

| Req ID | Module / Capability | Phase | Design / Schema Target | API / UI / Test Evidence | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| RTM-001 | Authentication (Argon2id + HttpOnly Session + Lockout) | Phase 00 | `users`, `sessions`, `security_logs` | `/api/v1/auth/*`, `/login` | IN PROGRESS |
| RTM-002 | CSRF Protection | Phase 00 | `CsrfGuard`, `sessions.csrfToken` | `X-CSRF-Token` validation + integration test | IN PROGRESS |
| RTM-003 | Granular RBAC & Branch Data Scope | Phase 00 | `roles`, `permissions`, `role_permissions`, `user_roles`, `user_branch_scopes` | `/api/v1/roles/*`, `/admin/roles` | IN PROGRESS |
| RTM-004 | Immutable Audit & Security Logs | Phase 00 | `audit_logs`, `security_logs` | `/api/v1/audit-logs`, `AuditHistoryModal` | IN PROGRESS |
| RTM-005 | Organization Master (Company / Branch / Factory / Dept) | Phase 00 | `companies`, `branches`, `factories`, `departments` | `/api/v1/companies`, `/api/v1/branches` | IN PROGRESS |
| RTM-006 | Product Master (Bottled & 20L Returnable) | Phase 00 | `products`, `product_categories`, `brands`, `units_of_measure` | `/api/v1/products`, `/master/products` | IN PROGRESS |
| RTM-007 | Customer Master (Branch-scoped) | Phase 00 | `customers` | `/api/v1/customers`, `/sales/customers` | IN PROGRESS |
| RTM-008 | Live Dashboard & Health Check | Phase 00 | Real SQL aggregations + MySQL/Redis probe | `/api/v1/dashboard/summary`, `/api/v1/health` | IN PROGRESS |
| RTM-009 | Inventory & Stock Ledger (FIFO/FEFO) | Phase 01 | Planned | Planned | NOT STARTED |
| RTM-010 | Production, GMP 420 & FDA 462 QC Release | Phase 02 | Planned | Planned | NOT STARTED |
| RTM-011 | Sales, Tax Billing & Double-Entry Finance | Phase 03/05 | Planned | Planned | NOT STARTED |
| RTM-012 | Fleet, Offline Driver PWA & Returnable Containers | Phase 04 | Planned | Planned | NOT STARTED |
