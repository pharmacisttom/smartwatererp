# Backup and Restore Procedures — SmartWater ERP v1.0

**Status:** DRAFT — Development Scripts Included

## Development Backup / Restore
- Backup `smartwater_dev`: `pwsh -File scripts/backup-dev-db.ps1` (aborts if target contains `prod`).
- Restore into `smartwater_test`: `pwsh -File scripts/restore-dev-db.ps1 -BackupFile <path> -DatabaseName smartwater_test`.

## Production Policy (Phase 09 Target)
- Daily full `--single-transaction` MySQL 8.4 dump + binary logs encrypted with GPG/AES-256 before off-site S3 upload.
- Monthly automated restore verification drill into an isolated staging environment before Phase 09 Go-Live approval.
