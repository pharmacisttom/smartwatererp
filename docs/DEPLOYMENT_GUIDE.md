# Deployment Guide — SmartWater ERP v1.0

**Status:** DRAFT — Local Dev & Future Ubuntu VPS Template  
**Production Release Status:** `NO-GO`

## 1. Local Development Setup
1. Ensure Docker Desktop is running (MySQL `8.4` on port `3307`, Redis `7` on `6379`).
2. Configure `.env` from `.env.example` (never commit `.env`).
3. Run `pnpm install`, `pnpm db:generate`, `pnpm db:migrate:dev`, `pnpm db:migrate:test`, `pnpm db:seed`, `pnpm dev`.

## 2. Target Ubuntu VPS Deployment (Reference Only — Do Not Auto-Deploy)
- Provision Ubuntu 24.04 LTS with Docker Engine, UFW firewall (80/443 only), and Let's Encrypt TLS certificates.
- Use `infrastructure/docker/Dockerfile.api`, `Dockerfile.web`, `Dockerfile.worker`, and `infrastructure/nginx/smartwater.conf`.
- Store secrets via secure secret manager or restricted root-owned `.env` (`chmod 600`), set `COOKIE_SECURE=true`, and enforce automated encrypted off-site MySQL backups.
