# UAT Checklist — Phase 00 Foundation

**Status:** UAT PENDING (Not Yet Approved)

| ID | Scenario | Expected Result | QA / Stakeholder Sign-off |
| :--- | :--- | :--- | :--- |
| UAT-001 | Admin login with valid credentials | Redirects to `/dashboard`, sets HttpOnly cookie, records SecurityLog | PENDING |
| UAT-002 | Invalid login 5 times | Account locked cleanly for 15 minutes | PENDING |
| UAT-003 | Role Management permission toggle | Permissions persist and restrict target user immediately | PENDING |
| UAT-004 | Company & Branch CRUD | Create, edit, optimistic lock conflict handling, deactivate work end-to-end | PENDING |
| UAT-005 | Product CRUD (Bottled & 20L Jug) | THB Decimal prices, UOM, Category, Brand persist in MySQL 8.4 | PENDING |
| UAT-006 | Customer CRUD & Branch Scope | `SALES_BRANCH_B` user only sees/edits `BR-CNX` customers | PENDING |
| UAT-007 | Audit History Inspection | Modal displays before/after field changes with Thai BE timestamps | PENDING |
| UAT-008 | Responsive & Dark/Light Mode | Usable on Desktop, Laptop, Tablet, Mobile without overflow | PENDING |
