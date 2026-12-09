---
trigger: model_decision
description: Apply when designing or modifying monorepo structure, module boundaries, or shared packages.
---

# Modular Monolith Architecture Rules

- Maintain strict separation between `apps/*` and `packages/*`.
- Shared contracts (`@smartwater/types`), Zod validators (`@smartwater/validation`), formatters (`@smartwater/utils`), UI primitives (`@smartwater/ui`), and Prisma client (`@smartwater/database`) live in `packages/`.
- Domain business rules belong in NestJS services inside `apps/api`, never duplicated in `apps/web`.
- Background/scheduled jobs run idempotently in `apps/worker` via BullMQ + Redis.
