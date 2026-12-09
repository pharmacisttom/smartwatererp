# PDPA Policy — SmartWater ERP v1.0

**Status:** DRAFT — Pending DPO Review

## Principles (Thailand Personal Data Protection Act B.E. 2562)
1. **Data Minimization:** Collect only necessary personal fields (`fullName`, business contact phone/email, delivery address).
2. **Development & Testing Isolation:** Never import real customer or employee PII into `smartwater_dev` or `smartwater_test`. Synthetic test records are prefixed `[DEMO]`.
3. **Sensitive Data Segregation:** HR payroll and employee health/GMP hygiene medical records (Phase 06) will use dedicated permissions separated from general administrative roles.
4. **Access & Retention:** Audit trails track access/mutations; encrypted backups apply to staging/production environments.
