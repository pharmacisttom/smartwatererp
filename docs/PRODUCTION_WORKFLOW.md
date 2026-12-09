# Production Workflow (Phase 02 Target)

**Status:** DRAFT — Pending Production & Engineering Sign-off

```mermaid
flowchart LR
    MRP["MRP / Sales Demand"] --> PO["Production Order"]
    PO --> WATER["Raw Water & RO/UV/Ozone Check"]
    WATER --> BATCH["Production Batch (Lot Number)"]
    BATCH --> CONSUME["Material Consumption (BOM)"]
    CONSUME --> QCPEND["QC Pending Inspection"]
    QCPEND -->|"QA Pass"| REL["Released Finished Goods"]
    QCPEND -->|"QA Hold/Fail"| QUAR["Quarantined / Rejected"]
```

## Key Controls
- Multi-line, multi-size, multi-brand (house & OEM private label) support.
- Tracks raw water source, RO conductivity/pressure, UV intensity, Ozone residual, yield, waste/scrap, and production cost per bottle/jug.
- Two-way traceability links Finished Product Lot back to Raw Material Lots, Raw Water Source, Machine, Operator, and QC Results.
