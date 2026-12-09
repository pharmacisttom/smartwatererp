---
trigger: always_on
description: Mandatory cybersecurity, auth, RBAC, CSRF, and secret management rules for SmartWater ERP.
---

# Security & Access Control Rules

- **No Secrets in Code or Git:** Never hardcode credentials, tokens, or session secrets. Never commit `.env`, `.env.*` (except `.env.example`), or DB dumps.
- **Auth & Session:** Use Argon2id for password hashing. Store only SHA-256 hashes of session tokens in MySQL. Cookies must be `HttpOnly`, `SameSite=Lax` (or `Strict`), and `Secure` when `COOKIE_SECURE=true`.
- **CSRF:** Every mutating API route (`POST`, `PUT`, `PATCH`, `DELETE`) except `/api/v1/auth/login` must verify `X-CSRF-Token`.
- **Authorization & Data Scope:** Every protected endpoint must enforce `@UseGuards(SessionAuthGuard, PermissionsGuard)` and `@RequirePermissions(...)`. Branch-scoped roles (`ASSIGNED_BRANCHES`) must never read or mutate records outside their assigned branches (`403 Forbidden` + `SecurityLog`).
- **Append-Only Logs:** Application services must never update or delete `audit_logs` or `security_logs`.
- **Log Redaction:** Never log passwords, cookies, CSRF tokens, or raw session tokens.
