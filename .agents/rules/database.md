---
trigger: always_on
description: Database safety, MySQL 8.4 LTS, Prisma schema, and financial precision rules.
---

# Database & Data Integrity Rules

- **Target Engine:** MySQL 8.4 LTS (`InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`). Local Docker binds host port `3307`.
- **Zero Production Access:** Never run migrations, seeds, or destructive commands against any `prod` database or URL.
- **Financial Precision:** Use `@db.Decimal(14, 2)` or `@db.Decimal(14, 4)` for all currency, cost, price, tax, and quantity fields. Never use `Float`.
- **Timestamps:** Store UTC in MySQL (`created_at`, `updated_at`). Convert to `Asia/Bangkok` and Thai Buddhist Era only in UI/export formatters.
- **Concurrency & Immutability:** Include `version Int @default(1)` for optimistic locking on master/order entities. Confirmed financial, stock, and production records must never be deleted — use reversal entries or `isActive = false` deactivation.
- **Seed Safety:** `prisma/seed.ts` must abort if `NODE_ENV === 'production'` or `DATABASE_URL` contains `prod`, and must label synthetic data `[DEMO]`.
