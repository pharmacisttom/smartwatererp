# Sales & Billing Workflow (Phase 03 / 05 Target)

**Status:** DRAFT — Pending Sales & Finance Sign-off

## Order-to-Cash Lifecycle
1. **Pricing & Credit Check:** Resolves Contract Pricing, Price Lists, Promotions, and Customer Credit Limit before confirming Sales Orders.
2. **Lot Allocation Gate:** Reserves only `RELEASED`, non-expired, non-recalled Finished Goods lots (FEFO/FIFO).
3. **Thai Tax Document Flow:** Sales Order → Delivery Note → Invoice / Billing Note → Tax Invoice / Abbreviated Tax Invoice (where eligible) → Receipt / Credit Note / Debit Note.
4. **VAT & Tax Point:** Effective-dated VAT rates from `tax_rates` Master Data; Tax Point recorded per Thai Revenue Code Sections 78 / 78/1.
