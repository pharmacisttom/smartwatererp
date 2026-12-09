# Inventory & Returnable Container Workflow (Phase 01 / 04 Target)

**Status:** DRAFT — Pending Warehouse Sign-off

## Warehouse & Ledger Rules
- Separate warehouses for Raw Materials, Packaging, Finished Goods, Spare Parts, Returnable Containers (20L jugs), and Vehicle Stock.
- **No Negative Stock:** Standard stock issue and transfer transactions fail atomically in a DB transaction if available unreserved stock is insufficient.
- **Immutability:** Confirmed `StockMovement` entries are append-only; errors require reversal/adjustment entries with reason codes and approval.
- **Returnable Jugs:** Tracks physical jug states (At Customer, On Vehicle, Awaiting Wash, Ready, Damaged, Lost) independently from Cash Deposit liability, with reconciliation reports.
