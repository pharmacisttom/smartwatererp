# Role Permission Matrix — Phase 00 Foundation

**Status:** DRAFT — Phase 00 Baseline

## Data Scope Levels
- `ALL_COMPANIES`: Full visibility across companies and branches.
- `COMPANY`: Visibility across all branches of the user's company.
- `ASSIGNED_BRANCHES`: Restricted strictly to branches mapped in `user_branch_scopes`.
- `OWN_ONLY`: Restricted to records owned by/assigned to the user (e.g., Driver/Customer portals).

## Phase 00 Seeded Roles

| Role Code | Data Scope | Dashboard | Company / Branch | Role / Audit | Product | Customer |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SYSTEM_ADMIN` | `ALL_COMPANIES` | Read | Read / Create / Update / Deactivate | Read / Manage / Audit | Read / Create / Update / Deactivate | Read / Create / Update / Deactivate |
| `BRANCH_MANAGER` | `ASSIGNED_BRANCHES` | Read | Read (Assigned Branch) | Read Only | Read / Create / Update | Read / Create / Update / Deactivate (Assigned Branch Only) |
| `QA_VIEWER` | `COMPANY` | Read | Read Only | Read Audit Only | Read Only | Read Only |
| `SALES_BRANCH_B` | `ASSIGNED_BRANCHES` (`BR-CNX`) | Read | Read (`BR-CNX`) | None | Read Only | Read / Create / Update (`BR-CNX` Only) |
