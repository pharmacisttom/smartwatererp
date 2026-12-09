# Release Checklist — SmartWater ERP v1.0

**Release Candidate:** `SMARTWATER-FOUNDATION-RC01`  
**Production Release Status:** `NO-GO`

- [ ] `pnpm typecheck` passes with 0 errors
- [ ] `pnpm build` passes with 0 errors
- [ ] `pnpm test:unit` passes 100%
- [ ] `pnpm test:integration` passes 100% on `smartwater_test`
- [ ] `pnpm test:e2e` passes across all 4 viewports + WCAG 2.2 AA check
- [ ] No `.env` or secret files committed to Git
- [ ] Formal QA & Stakeholder UAT Approval (NOT YET OBTAINED)
