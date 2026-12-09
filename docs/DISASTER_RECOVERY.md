# Disaster Recovery Plan — SmartWater ERP v1.0

**Status:** DRAFT — Target Architecture Reference

- **Target RPO:** <= 15 minutes (via MySQL binary logs + Redis AOF persistence).
- **Target RTO:** <= 2 hours on fresh Ubuntu VPS via Docker images + encrypted off-site backups.
- **Recovery Verification:** Validate `/api/v1/health`, checksum counts across `companies`, `products`, `customers`, `audit_logs`, and run read-only smoke checks prior to re-enabling Nginx traffic.
