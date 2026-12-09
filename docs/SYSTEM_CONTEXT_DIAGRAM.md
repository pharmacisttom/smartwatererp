# System Context Diagram — SmartWater ERP v1.0

**Status:** DRAFT — Phase 00 Baseline

```mermaid
flowchart LR
    EXEC["Owner / Executive"] -->|"BI & Approvals"| ERP["SmartWater ERP Platform"]
    OFFICE["Backoffice / Accounting / Sales"] -->|"ERP Web App"| ERP
    PROD["Production & QA / GMP Staff"] -->|"Batch & Lab QC"| ERP
    DRIVER["Delivery Driver"] -->|"Offline-Capable PWA (Phase 04)"| ERP
    CUST["B2B / B2C / OEM Customers"] -->|"Customer Portal (Phase 07)"| ERP

    ERP -->|"Read-only Telemetry Adapter (Phase 07)"| IOT["RO / UV / Ozone / PLC Sensors"]
    ERP -->|"Future e-Tax Adapter (Phase 07)"| RD["Thai Revenue Dept e-Tax"]
    ERP -->|"Future LINE OA Adapter (Phase 07)"| LINE["LINE Messaging API"]
    ERP -->|"Future Payment / Bank Export"| BANK["Payment & Accounting Systems"]
```
