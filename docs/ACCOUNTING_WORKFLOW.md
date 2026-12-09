# Accounting & Finance Workflow (Phase 05 Target)

**Status:** DRAFT — Pending Chief Accountant Sign-off

## Double-Entry & Period Controls
- Every financial event posts balanced General Ledger journal lines (`SUM(debit) == SUM(credit)` enforced inside DB transaction).
- **Immutability:** Posted journal entries cannot be edited or deleted directly; corrections use reversal journals.
- **Period Lock:** Accounting periods cannot close if unbalanced entries exist, and locked periods reject new postings.
- **Compliance Disclaimer:** The accounting module will NOT be marked legally ready for statutory tax filing until reviewed and approved by the customer's licensed accountant / auditor.
