# System Architecture — SmartWater ERP v1.0

**Status:** DRAFT — Phase 00 Baseline

## 1. Modular Monolith Topology

```mermaid
flowchart TB
    subgraph Clients["Client Applications"]
        WEB["Backoffice Web (apps/web)\nNext.js 15 + Tailwind v4"]
        CP["Customer Portal (apps/customer-portal)\nPhase 07"]
        DP["Driver PWA (apps/driver-portal)\nPhase 04"]
    end

    subgraph Edge["Edge / Reverse Proxy"]
        NGINX["Nginx TLS + Security Headers\n(infrastructure/nginx)"]
    end

    subgraph Backend["Backend Services"]
        API["NestJS 11 REST API (apps/api)\n/api/v1 + /api/docs"]
        WORKER["BullMQ Worker (apps/worker)\nIdempotent Jobs"]
    end

    subgraph Shared["Shared Workspace Packages"]
        TYPES["@smartwater/types"]
        VAL["@smartwater/validation (Zod)"]
        UTILS["@smartwater/utils (Thai BE/THB)"]
        UI["@smartwater/ui"]
        DBPKG["@smartwater/database (Prisma 6)"]
    end

    subgraph Data["Data & Cache Infrastructure"]
        MYSQL[("MySQL 8.4 LTS\nInnoDB / utf8mb4 / UTC")]
        REDIS[("Redis 7\nBullMQ & Cache")]
    end

    WEB --> NGINX
    CP --> NGINX
    DP --> NGINX
    NGINX --> API
    API --> DBPKG
    WORKER --> DBPKG
    API --> REDIS
    WORKER --> REDIS
    DBPKG --> MYSQL
    WEB --> TYPES
    WEB --> VAL
    WEB --> UTILS
    WEB --> UI
    API --> TYPES
    API --> VAL
    API --> UTILS
```

## 2. Backend Module Boundaries (`apps/api`)

- **Core Infrastructure:** `PrismaModule`, `RedisModule`, `HealthModule`, `AuditModule`
- **Identity & Access:** `AuthModule`, `RbacModule` (`SessionAuthGuard`, `PermissionsGuard`, `CsrfGuard`, `BranchScopeService`)
- **Phase 00 Vertical Slice:** `CompaniesModule`, `BranchesModule`, `ProductsModule`, `CustomersModule`, `DashboardModule`
- **Phases 01–08 (Planned):** Inventory, Production, Quality/GMP, Sales, Billing/Tax, Fleet/Delivery, Accounting, HR, Documents, BI.
