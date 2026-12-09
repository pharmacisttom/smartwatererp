# AGENTS.md — SmartWater ERP v1.0 Engineering Standards

This file defines mandatory operating standards for Antigravity and all AI coding agents working inside `smartwater-erp`.

## 1. Prime Directives

1. Follow **TEST-first Development** and verify every change against real tests.
2. **NEVER** connect to Production servers or run migrations on Production.
3. **NEVER** use real customer or employee PII in Development/Testing; clearly label synthetic data `[DEMO]`.
4. **NEVER** commit secrets, `.env` files, API keys, tokens, or database dumps to Git.
5. **NEVER** hardcode business parameters (tax rates, pricing, credit terms, quality tolerances) that belong in Master Data.
6. **NEVER** ship non-functional UI buttons without explicit disabled/status indicators.
7. **NEVER** build Frontend-only CRUD; every module must persist to MySQL 8.4 via NestJS API + Prisma.
8. Enforce Authentication, RBAC Authorization, Data Scope, CSRF, and Zod/DTO Validation on every API endpoint.
9. **NEVER** delete confirmed accounting, stock, or production transactions — use reversal/correction entries only.
10. **NEVER** claim tests pass without executing them after the final edit and observing the output.
11. **NEVER** mark any feature or Phase `APPROVED` without explicit stakeholder/QA sign-off.

## 2. Architecture & Monorepo Layout

Modular Monolith managed with `pnpm` Workspaces and `Turborepo`:

- `apps/web` — Backoffice Admin & ERP Web App (Next.js App Router, React 19, TypeScript Strict, Tailwind CSS v4)
- `apps/api` — Backend REST API (NestJS 11, `/api/v1`, Swagger `/api/docs`, Prisma ORM)
- `apps/worker` — Background & Scheduled Jobs (BullMQ + Redis)
- `apps/customer-portal` — Customer Portal (Phase 07)
- `apps/driver-portal` — Mobile-first Driver PWA (Phase 04)
- `packages/database` — Prisma Schema (`smartwater_dev` / `smartwater_test`), migrations, seed
- `packages/types` — Shared TypeScript contracts
- `packages/validation` — Shared Zod schemas
- `packages/utils` — Shared Thai BE date/THB formatting & safe CSV utilities
- `packages/ui` — Shared UI components & design tokens
- `packages/config` — Shared `tsconfig` & constants

## 3. Coding Conventions

- **TypeScript Strict Mode** (`"strict": true`) everywhere; no `any` in domain/API code without justification.
- **Financial & Quantitative Precision:** Always use `Prisma.Decimal` / MySQL `DECIMAL(14, 2)` or `DECIMAL(14, 4)` — NEVER `Float`.
- **Time & Calendar:** Store all timestamps in **UTC** in MySQL; convert to `Asia/Bangkok` and format Thai Buddhist Era (`พ.ศ.`) strictly in the presentation layer.
- **Language:** Thai primary UI (`Noto Sans Thai`), English secondary (`Inter`), no Emoji icons (use `lucide-react` and `simple-icons`).

## 4. Security & Database Safety

- Passwords hashed with **Argon2id**.
- Session tokens stored as **SHA-256 hashes** in DB (`sessions` table) and transmitted via `HttpOnly`, `SameSite=Lax` cookies.
- State-changing endpoints (`POST`, `PUT`, `PATCH`, `DELETE`) require valid `X-CSRF-Token` matching session CSRF secret.
- Optimistic locking (`version` field) required on master & transactional updates; return `409 Conflict` on stale writes.
- Audit log (`audit_logs`) and Security log (`security_logs`) are **append-only** from application code.
- Local Docker MySQL 8.4 LTS listens on port `3307` (avoiding host MariaDB on `3306`).

## 5. Testing Commands

```powershell
pnpm typecheck
pnpm build
pnpm test:unit
pnpm test:integration
pnpm test:e2e
```

## 6. Definition of Done

A feature is done only when: schema + migration pass on dev & test, API + validation + RBAC + branch scope + audit logs work end-to-end, frontend connects to real API, responsive layouts (1920x1080, 1366x768, 768x1024, 390x844) and WCAG 2.2 AA checks pass, unit/integration/Playwright tests pass after the final edit, docs are updated, and no secrets exist in Git.
