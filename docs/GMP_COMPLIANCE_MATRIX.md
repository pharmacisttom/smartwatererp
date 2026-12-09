# GMP & Regulatory Compliance Matrix

**Status:** DRAFT — `PENDING QA VERIFICATION` (Lab limits must NOT be hardcoded; enter verified values from official gazette appendices during Phase 02 QA onboarding)

| Compliance ID | Regulation / Standard | Official Reference | Effective Date | System Module & Control | Verification Owner | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CMP-001 | MOPH Notification No. 462 B.E. 2568 (Drinking Water in Sealed Containers) | Royal Gazette (11 Dec 2025) / Thai FDA (`food.fda.moph.go.th/food-law/f2-drinking-water/`) | 12 Dec 2025 (2568) | Module 02: Versioned `QC Specification` (Physical, pH, Chemical/Heavy Metals, Microbiological *Coliform* / *E. coli*), ISO/IEC 17025 lab attachments | QA Manager | PENDING QA VERIFICATION |
| CMP-002 | MOPH Notification No. 420 B.E. 2563 (Food Production Processes / GMP 420) | Thai FDA (`food.fda.moph.go.th`) | Active | Module 02 & 09: Sanitation, Cleaning Schedule, Pest Control, Personnel Hygiene, Calibration, SOP Control | QA / Production Lead | PENDING QA VERIFICATION |
| CMP-003 | Thai Revenue Code Sections 78, 78/1, 86/4 (VAT Tax Point & Tax Invoice) | Thai Revenue Department (`rd.go.th`) | Active | Module 04 & 16: Effective-dated `tax_rates`, branch code `00000`, sequential numbering, Tax Point trigger | Chief Accountant | PENDING ACCOUNTANT SIGN-OFF |
| CMP-004 | e-Tax Invoice & e-Receipt Adapter Readiness | Thai Revenue Department (`etax.rd.go.th`) | Optional Adapter | Module 04 (Phase 07): Integration adapter interface only; **NOT certified** until formal e-Tax validation | Chief Accountant / IT | NOT CERTIFIED |
| CMP-005 | Personal Data Protection Act B.E. 2562 (PDPA) | Thailand PDPA | Active | Module 10 & 18: Data minimization, Argon2id, encrypted backups, PII log redaction, HR salary/health isolation | DPO / Security Lead | IN PROGRESS (Phase 00) |
