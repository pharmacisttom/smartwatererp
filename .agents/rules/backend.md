---
trigger: model_decision
description: Apply when building or editing NestJS controllers, services, DTOs, guards, or Swagger specs.
---

# Backend API Rules

- **API Versioning:** All REST endpoints live under `/api/v1/...` and expose OpenAPI metadata at `/api/docs`.
- **Validation:** Validate all request payloads via global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`) and/or shared Zod schemas.
- **Transactions & Audit:** Wrap multi-step writes and audit trail inserts inside `prisma.$transaction`. Every create, update, deactivate, and permission change must record an `AuditLog` entry with before/after diff.
- **Error Handling:** Return consistent JSON errors with `statusCode`, `code`, `message`, `requestId`, and `timestamp`. Map Prisma `P2002` to `409 Conflict` and optimistic lock mismatch to `409 Conflict`.
