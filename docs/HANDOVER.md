# Engineering Handover — SmartWater ERP v1.0

**Status:** DRAFT — Phase 00 In Progress

## Key Developer Notes
1. **Database Port:** Local Docker MySQL 8.4 LTS listens on `127.0.0.1:3307` to avoid colliding with XAMPP MariaDB on `3306`.
2. **Test Isolation:** Always keep `TEST_DATABASE_URL` pointing to `smartwater_test`. Integration suites clean and seed `smartwater_test` only.
3. **Demo Credentials:** Seeded `[DEMO]` accounts in `packages/database/prisma/seed.ts` are strictly for local Development/Test and must never be reused in Staging/Production.
4. **Next Phase:** Proceed to Phase 01 (Master Data Extensions & Inventory / FIFO-FEFO Stock Ledger) only after Phase 00 live DB migrations, integration tests, and Playwright E2E gates pass.
