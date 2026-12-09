# Data Dictionary — Phase 00 Foundation

**Status:** DRAFT — Phase 00 Baseline  
**Engine:** MySQL 8.4 LTS (`InnoDB`, `utf8mb4_unicode_ci`)  
**Timestamp Standard:** All `DATETIME(3)` columns store UTC.

| Table | Purpose | Key Constraints & Precision |
| :--- | :--- | :--- |
| `companies` | Legal entity / tenant company master | `code` UNIQUE, `taxId` (13 digits), `version` optimistic lock |
| `branches` | Operating & tax branches (`00000` HQ, regional) | UNIQUE(`companyId`, `code`), `isHeadOffice`, `version` |
| `factories` | Water bottling plants | UNIQUE(`companyId`, `code`), optional `fdaLicenseNo`, `version` |
| `departments` | Organizational departments | UNIQUE(`companyId`, `code`), `version` |
| `users` | Backoffice/plant/driver/portal users | `email` UNIQUE, `passwordHash` (Argon2id), `failedLoginAttempts`, `lockedUntil` |
| `user_branch_scopes` | Allowed branches for `ASSIGNED_BRANCHES` roles | UNIQUE(`userId`, `branchId`) |
| `roles` | Named RBAC roles with `dataScope` | `code` UNIQUE, `dataScope` enum (`ALL_COMPANIES`, `COMPANY`, `ASSIGNED_BRANCHES`, `OWN_ONLY`) |
| `permissions` | Granular `module.page.action` permissions | `code` UNIQUE |
| `role_permissions` | Many-to-many role-to-permission grants | UNIQUE(`roleId`, `permissionId`) |
| `user_roles` | Many-to-many user-to-role assignments | UNIQUE(`userId`, `roleId`) |
| `sessions` | Active authenticated sessions | `tokenHash` UNIQUE (SHA-256), `csrfToken`, `expiresAt`, `revokedAt` |
| `audit_logs` | Append-only business entity change log | Indexed `(entityType, entityId)`, `(createdAt)`, stores JSON before/after diffs |
| `security_logs` | Append-only auth & access-denial events | Indexed `(eventType, createdAt)` |
| `units_of_measure` | Bottle, Pack, Case, 20L Jug, Pallet | `code` UNIQUE |
| `product_categories` | Bottled, 20L Returnable, OEM, Packaging | `code` UNIQUE |
| `brands` | House & OEM private-label brands | `code` UNIQUE, `isOemBrand` |
| `products` | Drinking water & container SKU master | `sku` UNIQUE, `barcode` UNIQUE, `standardPrice` & `standardCost` `DECIMAL(14,2)` |
| `customers` | B2C, Corporate, Distributor, OEM customers | UNIQUE(`companyId`, `code`), `branchId` FK, `creditLimit` `DECIMAL(14,2)`, `version` |
| `tax_rates` | Effective-dated VAT rates (never hardcoded) | `code` UNIQUE, `ratePercent` `DECIMAL(6,4)`, `effectiveFrom`, `effectiveTo` |
| `system_configs` | Configurable system parameters | `configKey` UNIQUE, JSON/string value |
| `unit_conversions` | UOM conversion multipliers | UNIQUE(`fromUnitId`, `toUnitId`), `factor` `DECIMAL(14,4)` |
| `suppliers` | Raw material, packaging & equipment vendors | UNIQUE(`companyId`, `code`), `supplierType`, `version` |
| `warehouses` | Multi-type warehouses per branch | UNIQUE(`companyId`, `code`), `branchId` FK, `warehouseType`, `version` |
| `stock_lots` | Production/receiving lots with QC & expiry | UNIQUE(`companyId`, `productId`, `lotNumber`), `barcode` UNIQUE, `qcStatus` |
| `stock_balances` | Current balance per warehouse/product/lot | UNIQUE(`warehouseId`, `productId`, `lotId`), `qtyOnHand`/`qtyReserved` `DECIMAL(14,4)` |
| `stock_movements` | Append-only stock ledger | `movementNo` UNIQUE, `idempotencyKey` UNIQUE, `DECIMAL(14,4)` quantities |
| `stock_counts` | Physical inventory count headers | `countNo` UNIQUE, `status` (`DRAFT`, `POSTED`, `CANCELLED`), `version` |
| `stock_count_lines` | Physical count lines & variances | UNIQUE(`stockCountId`, `productId`, `lotId`), `DECIMAL(14,4)` |
