---
trigger: model_decision
description: Apply when implementing Thai FDA drinking water quality, GMP 420, Revenue Department tax, or PDPA features.
---

# Regulatory & GMP Compliance Rules

- **Drinking Water Law:** Reference Thai FDA / MOPH Notification No. 462 B.E. 2568 (effective 12 Dec 2025) and GMP 420 (`food.fda.moph.go.th`). Never invent microbiological or chemical limit values — store configurable QC Specifications marked `PENDING QA VERIFICATION` until verified by QA against the official gazette appendix.
- **Tax & Accounting:** Reference Thai Revenue Department Tax Point rules (Sections 78, 78/1, 86/4) and e-Tax (`etax.rd.go.th`). Store tax rates as effective-dated Master Data, never hardcoded. Never claim legal certification prior to formal accounting/e-Tax audit.
- **PDPA:** Apply data minimization, mask sensitive PII in logs, and isolate HR/health data from general permissions.
