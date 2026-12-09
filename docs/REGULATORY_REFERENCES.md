# Regulatory References — SmartWater ERP v1.0

**Status:** DRAFT — Reference Index (Verified 2026-12-09)

## 1. Thai Food and Drug Administration (อย. / Food Division)
- **Portal:** https://food.fda.moph.go.th/
- **Drinking Water Law Hub:** https://food.fda.moph.go.th/food-law/f2-drinking-water/
- **MOPH Notification No. 462 B.E. 2568** (*น้ำบริโภคในภาชนะบรรจุที่ปิดสนิท*): Published in Royal Gazette on 11 December 2025 (B.E. 2568), effective **12 December 2025 (B.E. 2568)**. Updates definitions, physical/pH requirements, chemical/heavy-metal/disinfectant-residue limits, microbiological safety (*Coliform*, *E. coli*), labeling, and alignment with GMP 420.
- **Related Concurrent Notifications:** No. 463 (Ice), No. 464 (Natural Mineral Water), No. 465 (Beverages in Sealed Containers).
- **Engineering Policy:** SmartWater ERP MUST store all microbiological and chemical tolerance limits in versioned, effective-dated `qc_specifications` Master Data approved by QA — never hardcoded constants.

## 2. Thai Revenue Department (กรมสรรพากร)
- **Portal:** https://www.rd.go.th/
- **e-Tax Portal:** https://etax.rd.go.th/
- **Tax Point (จุดความรับผิดในการเสียภาษีมูลค่าเพิ่ม):**
  - **Goods Sale (Section 78):** Tax Point occurs upon delivery of goods, OR earlier upon issuance of a Tax Invoice or receipt of advance payment.
  - **Services (Section 78/1):** Tax Point occurs upon receipt of payment, OR earlier upon issuance of a Tax Invoice.
  - **Full Tax Invoice (Section 86/4) vs. Abbreviated Tax Invoice:** Enforced via Master Data & document templates.
- **Engineering Policy:** Tax rates are stored in `tax_rates` with `effectiveFrom` / `effectiveTo`. e-Tax integration is designed behind an adapter and MUST NOT be represented as legally certified prior to formal verification.
