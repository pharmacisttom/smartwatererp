# Data Flow Diagram — SmartWater ERP v1.0

**Status:** DRAFT — Phase 00 Baseline

## 1. Authenticated Mutation & Audit Flow

```mermaid
sequenceDiagram
    actor User as Backoffice User
    participant Web as Next.js Web (apps/web)
    participant API as NestJS API (apps/api)
    participant Guard as Auth + CSRF + RBAC + BranchScope
    participant DB as MySQL 8.4 LTS

    User->>Web: Submit Login Credentials
    Web->>API: POST /api/v1/auth/login
    API->>DB: Verify Argon2id hash & lockout counter
    API->>DB: Store SHA-256 session token + record SecurityLog
    API-->>Web: Set HttpOnly sw_session + sw_csrf cookies

    User->>Web: Create / Update Record (e.g. Customer)
    Web->>API: PATCH /api/v1/customers/:id (with X-CSRF-Token)
    API->>Guard: Validate Session, CSRF, Permission, BranchScope
    alt Unauthorized or Cross-Branch
        Guard->>DB: Append SecurityLog (ACCESS_DENIED)
        Guard-->>Web: 403 Forbidden
    else Authorized
        API->>DB: Transaction: Optimistic version check + Update + Append AuditLog
        API-->>Web: 200 OK (Updated Entity + incremented version)
    end
```
