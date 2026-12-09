# Test Plan — SmartWater ERP v1.0

**Status:** DRAFT — Phase 00 Test Strategy

## 1. Test Pyramid
1. **Unit Tests (Vitest / Jest):** Shared formatters (`@smartwater/utils`), Zod schemas (`@smartwater/validation`), Auth/RBAC/CSRF/BranchScope service logic (`@smartwater/api`).
2. **Integration & Security Tests (Jest + Supertest against `smartwater_test` MySQL 8.4 + Redis):**
   - `401 Unauthorized` without valid session cookie
   - `403 Forbidden` when role lacks permission (writes `SecurityLog`)
   - `403 Forbidden` + list isolation when `ASSIGNED_BRANCHES` user accesses another branch's customer
   - `403 Forbidden` when `X-CSRF-Token` is missing or mismatched on mutations
   - Account lockout after 5 consecutive failed logins
   - Optimistic lock `409 Conflict` on stale `version`
   - Duplicate unique code `409 Conflict`
   - `AuditLog` persistence on create/update/deactivate/permission changes
3. **E2E, Responsive & Accessibility Tests (Playwright + `@axe-core/playwright`):**
   - Login, Dashboard KPIs, full CRUD persistence across page reload, Role permission matrix, RBAC UI enforcement
   - 4 viewports (`1920x1080`, `1366x768`, `768x1024`, `390x844`) with zero horizontal overflow & screenshots saved in `tests/e2e/evidence/`
   - WCAG 2.2 AA scan across core routes.
