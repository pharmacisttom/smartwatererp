# Project Charter — SmartWater ERP v1.0

**Status:** DRAFT — Pending Stakeholder Approval  
**Project Code:** `SMARTWATER`  
**Version:** `1.0.0`  
**Release Candidate:** `SMARTWATER-FOUNDATION-RC01`

## 1. Purpose & Business Vision

SmartWater ERP is an integrated Enterprise Resource Planning system engineered specifically for **bottled and sealed-container drinking water manufacturers and distributors in Thailand** (น้ำบริโภคในภาชนะบรรจุที่ปิดสนิท). It unifies production, Thai FDA/GMP quality control, sales, Thai tax billing, warehouse & returnable container tracking, fleet/delivery logistics, double-entry accounting, HR, and customer/driver portals in a commercial-ready Modular Monolith.

## 2. Scope (18 Business Modules + 5 Industry Features)

- **Core Phases (00–09):** Foundation, Master Data & Inventory, Production & GMP Quality, Sales & CRM, Fleet & Driver Delivery, Billing & Double-Entry Finance, HR & Document Control, Customer Portal & External Adapters, BI & Optimization, Production Readiness.
- **Drinking Water Specializations:** Returnable 20L Container & Deposit Reconciliation, OEM Private-Label Manufacturing, Two-Way Lot Traceability, Batch Quarantine & Recall Blocking, Read-only IoT/PLC Smart Factory Adapters.

## 3. Success Criteria & Governance

- Zero negative stock or unapproved batch release into sales/delivery.
- Strict enforcement of RBAC, Branch Scope, CSRF, Argon2id, and immutable Audit/Security logs.
- Regulatory rules (Thai FDA Notification No. 462 B.E. 2568, GMP 420, Revenue Department VAT/e-Tax) stored as versioned, effective-dated Master Data and gated by formal QA/Accountant sign-off before Production Go-Live.
