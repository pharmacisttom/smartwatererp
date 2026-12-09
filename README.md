# SmartWater ERP v1.0

**Integrated Drinking Water Manufacturing & Distribution Management System**  
ระบบบริหารจัดการโรงงานผลิตและจำหน่ายน้ำบริโภคในภาชนะบรรจุที่ปิดสนิทครบวงจร

- **Project Code:** `SMARTWATER`
- **Version:** `1.0.0`
- **Release Candidate:** `SMARTWATER-FOUNDATION-RC01`
- **Target Environment:** Local Development / Test Only (`PRODUCTION RELEASE STATUS: NO-GO`)
- **Default Timezone:** `Asia/Bangkok` (DB stores UTC; UI supports Thai Buddhist Era พ.ศ.)
- **Default Currency:** `THB`
- **Languages:** Thai (Default), English (Secondary)

## Architecture Overview

Modular Monolith organized with `pnpm` Workspaces and `Turborepo`:

- `apps/web` — Backoffice Admin & ERP Web Application (Next.js App Router, React 19, Tailwind CSS v4, TanStack Query & Table)
- `apps/api` — Backend REST API & OpenAPI/Swagger (NestJS 11, Prisma ORM, Argon2id, RBAC, CSRF, Audit Log)
- `apps/worker` — Background & Scheduled Jobs (BullMQ + Redis)
- `apps/customer-portal` — Customer Self-Service Portal (Phase 07 Scaffold)
- `apps/driver-portal` — Mobile-first Delivery Driver PWA (Phase 04 Scaffold)
- `packages/database` — Prisma Schema, Migrations, Seed & Database Client (MySQL 8.4 LTS)
- `packages/types` — Shared TypeScript Domain Types
- `packages/validation` — Shared Zod Validation Schemas
- `packages/utils` — Shared Formatting (Thai BE dates, THB currency, CSV escaping)
- `packages/ui` — Shared UI Primitives & Design Tokens
- `packages/config` — Shared TypeScript & Platform Configuration
- `infrastructure/` — Docker Compose, Dockerfiles, Nginx Reverse Proxy Templates
- `docs/` — Standard Architecture, Regulatory, Security, and Workflow Documentation

## Local Development Quick Start

> **Important:** If XAMPP/MariaDB is running on port `3306`, Docker MySQL 8.4 LTS uses host port `3307` (`127.0.0.1:3307`).

1. Copy `.env.example` to `.env` (and configure `apps/api/.env`, `apps/web/.env.local`, `packages/database/.env`).
2. Start local MySQL 8.4 LTS and Redis containers:
   ```powershell
   pnpm docker:up
   ```
3. Install dependencies and generate Prisma Client:
   ```powershell
   pnpm install
   pnpm db:generate
   ```
4. Apply database migrations (Development & Test):
   ```powershell
   pnpm db:migrate:dev
   pnpm db:migrate:test
   ```
5. Seed synthetic `[DEMO]` data (Development only):
   ```powershell
   pnpm db:seed
   ```
6. Start API, Web, and Worker in development mode:
   ```powershell
   pnpm dev
   ```

## Documentation

See [`docs/PROJECT_PROGRESS.md`](./docs/PROJECT_PROGRESS.md), [`docs/TECH_STACK.md`](./docs/TECH_STACK.md), [`docs/SYSTEM_ARCHITECTURE.md`](./docs/SYSTEM_ARCHITECTURE.md), and [`AGENTS.md`](./AGENTS.md).
