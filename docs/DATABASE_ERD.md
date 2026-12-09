# Database Entity Relationship Diagram (ERD) — Phase 00

**Status:** DRAFT — Phase 00 Baseline (`smartwater_dev` / `smartwater_test`)

```mermaid
erDiagram
    companies ||--o{ branches : "has"
    companies ||--o{ factories : "owns"
    companies ||--o{ departments : "organizes"
    companies ||--o{ users : "employs"
    companies ||--o{ products : "catalogs"
    companies ||--o{ customers : "serves"
    companies ||--o{ tax_rates : "configures"
    branches ||--o{ factories : "hosts"
    branches ||--o{ user_branch_scopes : "scopes"
    branches ||--o{ customers : "assigned_to"
    users ||--o{ user_branch_scopes : "assigned"
    users ||--o{ user_roles : "holds"
    users ||--o{ sessions : "authenticates"
    users ||--o{ audit_logs : "actors"
    users ||--o{ security_logs : "events"
    roles ||--o{ user_roles : "granted"
    roles ||--o{ role_permissions : "includes"
    permissions ||--o{ role_permissions : "defines"
    product_categories ||--o{ products : "classifies"
    brands ||--o{ products : "brands"
    units_of_measure ||--o{ products : "measures"
```
