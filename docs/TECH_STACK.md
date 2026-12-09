# Verified Technology Stack (`docs/TECH_STACK.md`)

**Verification Date:** 2026-12-09 (Queried live from npm registry & official compatibility notes)  
**Runtime Baseline:** Node.js `v22.17.1` LTS, pnpm `12.28.0`, Turborepo `2.11.14`, TypeScript `5.9.3` (Strict Mode)

## 1. Backend & Database (`apps/api`, `apps/worker`, `packages/database`)

| Component | Package / Image | Verified Version | Purpose |
| :--- | :--- | :--- | :--- |
| Database | `mysql:8.4` (Docker) | `8.4 LTS` | InnoDB, `utf8mb4_unicode_ci`, `caching_sha2_password` |
| ORM & Migrations | `prisma` / `@prisma/client` | `6.19.3` | Schema, migrations, Decimal & transaction safety |
| API Framework | `@nestjs/core`, `@nestjs/common` | `11.2.12` | Modular Monolith REST API (`/api/v1`) |
| OpenAPI / Docs | `@nestjs/swagger` | `11.4.8` | OpenAPI 3 specification at `/api/docs` |
| Validation | `zod` / `class-validator` | `3.24.4` / `0.15.1` | Shared & DTO strict input validation |
| Auth & Security | `argon2`, `helmet`, `@nestjs/throttler`, `cookie-parser` | `0.45.2` / `8.3.1` / `6.8.0` / `1.4.7` | Argon2id hashing, CSP headers, rate limiting, cookies |
| Cache & Queue | `redis:7-alpine`, `ioredis`, `bullmq` | `7.x` / `6.1.1` / `6.7.13` | Distributed cache, idempotent background jobs |

## 2. Frontend (`apps/web`)

| Component | Package | Verified Version | Purpose |
| :--- | :--- | :--- | :--- |
| Framework | `next`, `react`, `react-dom` | `15.5.29` / `19.3.1` | App Router, React 19 |
| Styling | `tailwindcss`, `@tailwindcss/postcss` | `4.3.5` | Design tokens, Light/Dark mode |
| Data & Tables | `@tanstack/react-query`, `@tanstack/react-table` | `5.108.7` / `8.21.3` | Server state caching, sortable/filterable CRUD tables |
| Forms | `react-hook-form`, `@hookform/resolvers` | `7.93.0` / `4.1.3` | Schema-validated forms |
| Visualization & UI | `recharts`, `lucide-react`, `simple-icons`, `sweetalert2` | `3.11.3` / `1.89.0` / `16.40.0` / `11.26.26` | BI charts, enterprise icons, confirmations |

## 3. Testing & Quality Assurance

| Component | Package | Verified Version | Purpose |
| :--- | :--- | :--- | :--- |
| API Unit/Integration | `jest`, `ts-jest`, `supertest` | `30.5.2` | Service unit tests & Supertest HTTP integration tests |
| Package Unit Tests | `vitest` | `5.1.2` | Fast unit tests for `@smartwater/utils` & `@smartwater/validation` |
| E2E & Accessibility | `@playwright/test`, `@axe-core/playwright` | `1.65.2` / `4.10.2` | Cross-viewport E2E & WCAG 2.2 AA scans |

> **Security Advisory Policy:** Avoided pre-release `prisma@8.0.0-rc.42` and `typescript@7.0.2` to guarantee deterministic builds and full NestJS decorator compatibility. Run `pnpm audit` regularly in CI.
