---
trigger: model_decision
description: Apply when writing or running unit tests, integration tests, Playwright E2E tests, or accessibility checks.
---

# Testing & QA Verification Rules

- **Test Isolation:** Integration tests run strictly against `smartwater_test`, never `smartwater_dev` or `prod`.
- **Critical Coverage:** Every phase must test unauthenticated `401`, unauthorized role `403`, cross-branch `403`, CSRF rejection `403`, optimistic lock conflict `409`, and end-to-end persistence in Playwright.
- **Evidence:** Save Playwright viewport screenshots and test artifacts under `tests/e2e/evidence/` (never containing real PII or secrets).
- **Honest Reporting:** Report only directly observed test runs after the final code edit.
