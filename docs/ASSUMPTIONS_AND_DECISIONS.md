# Assumptions and Architecture Decision Records (ADRs)

**Status:** DRAFT — Active Engineering Log

## Key Assumptions

1. Initial deployment targets a single Linux Ubuntu VPS using Docker Compose + Nginx TLS reverse proxy, while keeping domain modules decoupled for future service extraction.
2. Local host Windows development runs XAMPP MariaDB on port `3306`; therefore local Docker MySQL 8.4 LTS is isolated on port `3307`.
3. Specific Thai FDA lab thresholds (MOPH Notification No. 462 B.E. 2568) and payroll/tax legal sign-offs require formal QA and Accounting review before Production Go-Live.

---

## Architecture Decision Records

### ADR-001: Modular Monolith with pnpm Workspaces & Turborepo
- **Decision:** Structure `smartwater-erp` as a pnpm + Turborepo monorepo (`apps/*` + `packages/*`) with a NestJS Modular Monolith backend.
- **Rationale:** Minimizes distributed transaction complexity across Production, Inventory, QA, and Accounting while preserving strict domain module boundaries and shared TypeScript/Zod contracts.

### ADR-002: MySQL 8.4 LTS + Prisma ORM 6.19.3 (Port 3307 locally)
- **Decision:** Pin `prisma@6.19.3` and `@prisma/client@6.19.3` against `mysql:8.4` (`InnoDB`, `utf8mb4_unicode_ci`) instead of `prisma@8.0.0-rc.42` release candidate.
- **Rationale:** Prisma 6.19.3 is production-stable with MySQL 8.4 LTS, supports native `Decimal` mapping, transactions, and clean NestJS CommonJS integration without RC instability. Host port `3307` avoids collision with existing MariaDB on `3306`.

### ADR-003: NestJS 11.2.12 + TypeScript 5.9.3
- **Decision:** Pin `@nestjs/*@11.x` and `typescript@5.9.3` rather than TypeScript 7.0.2 or NestJS 12 ESM transitions.
- **Rationale:** Ensures 100% compatibility with `@nestjs/swagger@11.4.8`, `class-validator`, decorator metadata, and Jest `ts-jest`.

### ADR-004: Opaque HttpOnly Session + CSRF Token + Argon2id + Branch Scope
- **Decision:** Authenticate via Argon2id password verification issuing opaque cryptographically random tokens stored as SHA-256 hashes in MySQL (`sessions`), delivered via `HttpOnly`, `SameSite=Lax` cookies, paired with `X-CSRF-Token` validation and `BranchScopeService`.
- **Rationale:** Supports instant session revocation, protects against XSS token theft, prevents CSRF, and enforces strict server-side branch isolation.

### ADR-005: Next.js 15.5.29 App Router + Tailwind CSS v4 + TanStack Query/Table v8
- **Decision:** Use Next.js 15.5.29 LTS, React 19.3.1, Tailwind CSS 4.3.5, TanStack Query v5, TanStack Table v8, Recharts 3, Lucide Icons, Simple Icons, and SweetAlert2.
- **Rationale:** Provides mature App Router SSR/CSR ergonomics, strict TypeScript table/form ergonomics, and WCAG 2.2 AA accessibility.
