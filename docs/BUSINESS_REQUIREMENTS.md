# Business Requirements — SmartWater ERP v1.0

**Status:** DRAFT — Pending Business & QA Verification

## 1. Target Operating Model

- **Multi-Company / Multi-Branch / Multi-Factory:** Supports holding companies, regional distribution branches, and bottling plants with isolated branch-level data access.
- **Multi-Unit & Multi-Brand:** Products measured in Bottle, Pack, Case, 20L Returnable Jug, and Pallet; supports house brands and OEM customer private-label SKUs.
- **Thai-First Localization:** Default Thai language (`th`), `Asia/Bangkok` timezone display with Buddhist Era (`พ.ศ.`), `THB` currency with `DECIMAL(14,2)` precision.

## 2. Core Business Rules

1. **Food Safety Gate:** No finished goods lot may be sold or dispatched unless its Production Batch passes QA Release (`RELEASED`) and is neither `QUARANTINED`, `REJECTED`, `RECALLED`, nor expired.
2. **Container vs. Deposit Separation:** Physical movement of returnable 20L jugs (with customer, on truck, awaiting wash, ready, damaged, lost) is tracked independently from cash deposit liability, while supporting cross-reconciliation.
3. **Double-Entry & Reversal Only:** Confirmed accounting journals, stock movements, and production records cannot be deleted or overwritten; corrections require reversal transactions.
4. **Branch Isolation:** Branch-scoped personnel (`ASSIGNED_BRANCHES`) can view and operate only on records within their assigned branches.
5. **Maker–Checker:** Approvers cannot approve their own submitted records in controlled workflows (QA Batch Release, Credit Approval, Procurement Approval, Document Approval).
