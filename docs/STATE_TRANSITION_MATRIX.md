# State Transition Matrix — SmartWater ERP v1.0

**Status:** DRAFT — Phase 00 Architecture Reference (Implemented in Phases 02–05)

## 1. Production Batch State Machine (Phase 02)

| From State | To State | Authorized Actor | Guard Condition | Side Effects |
| :--- | :--- | :--- | :--- | :--- |
| `DRAFT` | `PLANNED` | Production Planner | Valid BOM & Line assigned | Reserves planned capacity |
| `PLANNED` | `IN_PROGRESS` | Production Supervisor | Pre-run sanitation & RO/UV pass | Assigns Lot No & consumes raw material |
| `IN_PROGRESS` | `QC_PENDING` | Production Operator | Output quantity > 0 recorded | Locks batch editing; notifies QA |
| `QC_PENDING` | `RELEASED` | QA Inspector (**Maker ≠ Checker**) | All MOPH 462 / GMP checks PASS | Moves Finished Goods to Sellable stock |
| `QC_PENDING` | `QUARANTINED` | QA Inspector | Any critical check FAIL / OOS | Blocks sales & dispatch; opens NCR |
| `RELEASED` | `RECALLED` | QA Manager / Admin | Recall initiated | Blocks all shipments & notifies customers |
| `RELEASED` | `CLOSED` | Production / QA | Zero remaining open stock/issues | Archives batch |

## 2. Sales Order State Machine (Phase 03)

| From State | To State | Authorized Actor | Guard Condition | Side Effects |
| :--- | :--- | :--- | :--- | :--- |
| `DRAFT` | `CONFIRMED` | Sales Staff / Manager | Credit limit & price valid | Locks pricing snapshot |
| `CONFIRMED` | `RESERVED` | Warehouse / System | `RELEASED` FEFO stock available | Creates Stock Reservation |
| `RESERVED` | `PARTIALLY_DELIVERED` | Delivery / Driver | Partial POD confirmed | Deducts delivered stock & triggers billing |
| `RESERVED` / `PARTIALLY_DELIVERED` | `DELIVERED` | Delivery / Driver | Full POD confirmed | Completes delivery & container ledger |
| `DELIVERED` | `CLOSED` | Billing / System | Invoiced & settled | Marks order closed |
