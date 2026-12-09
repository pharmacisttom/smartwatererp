# Security Policy — SmartWater ERP v1.0

**Status:** DRAFT — Phase 00 Security Baseline

## 1. Authentication & Session Controls
- **Password Hashing:** Argon2id (`argon2` native binding), minimum 8+ character strong password policy for admin/office accounts.
- **Session Storage:** Opaque 32-byte random token; only its SHA-256 hash is stored in MySQL `sessions`. Raw tokens are never stored or logged.
- **Cookies:** `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when `COOKIE_SECURE=true` (HTTPS).
- **Brute-Force Protection:** Rate-limited `/api/v1/auth/login` + per-account lockout (`failedLoginAttempts >= 5` locks account for 15 minutes and logs `SecurityLog`).
- **Google SSO / MFA:** Prepared as policy-gated adapters (Phase 00 disables Google SSO button explicitly pending enterprise Auth Policy approval).

## 2. CSRF, Authorization & Data Isolation
- Every state-changing endpoint (`POST`, `PUT`, `PATCH`, `DELETE`) except `/api/v1/auth/login` validates `X-CSRF-Token` against the active session's CSRF secret.
- Every protected route requires `@UseGuards(SessionAuthGuard, PermissionsGuard)` + `@RequirePermissions(...)`.
- `ASSIGNED_BRANCHES` roles cannot query or mutate records outside their assigned `user_branch_scopes`; violations return `403 Forbidden` and write a `SecurityLog` entry.

## 3. Audit & Security Logging
- `audit_logs` and `security_logs` are strictly **append-only** from application services.
- Structured logs redact `password`, `cookie`, `x-csrf-token`, and session tokens.
