# Deployment Guide — SmartWater ERP v1.0 (Ubuntu 24.04 LTS VPS)

**Status:** READY FOR STAGING / UAT VPS DEPLOYMENT  
**Production Release Status:** `NO-GO` (Staging/UAT environment only until Phase 09 sign-off)

---

## 1. Target VPS Requirements (Recommended Minimum)

- **OS:** Ubuntu 24.04 LTS (64-bit)
- **Compute:** 2 vCPU, 4 GB RAM (+ 2 GB swap recommended during Docker Next.js/API image builds), 40+ GB NVMe/SSD
- **Network & DNS:** Static IPv4 with DNS `A` record pointing your domain (e.g. `staging-erp.yourdomain.com`) to the VPS IP before running SSL setup
- **Ports Exposed Publicly:** `22/tcp` (SSH), `80/tcp` (ACME challenge + HTTP->HTTPS redirect), `443/tcp` (HTTPS Nginx). MySQL (`3306`) and Redis (`6379`) remain isolated inside Docker bridge network `smartwater_net`, and `api`/`web` bind strictly to `127.0.0.1`.

---

## 2. Included VPS Deployment Artifacts

- **Initial Prisma Migration:** `packages/database/prisma/migrations/20261209000000_init_phase_00_foundation/migration.sql` (20 MySQL 8.4 tables)
- **Dockerfiles (`node:22-bookworm-slim`, non-root `node` user, healthchecks):**
  - `infrastructure/docker/Dockerfile.api`
  - `infrastructure/docker/Dockerfile.web`
  - `infrastructure/docker/Dockerfile.worker`
- **VPS Compose Stack:** `infrastructure/docker/docker-compose.vps.yml`
- **Environment Templates (no real secrets):** `.env.staging.example`, `.env.production.example`
- **Nginx Reverse Proxy:** `infrastructure/nginx/smartwater-http-bootstrap.conf` and `infrastructure/nginx/smartwater.conf`
- **Operations Scripts (`scripts/vps/`):**
  - `01-provision-ubuntu.sh` — Install Docker Engine, Compose, Nginx, Certbot, UFW, Fail2Ban, `Asia/Bangkok` TZ, `deploy` user
  - `02-generate-secrets.sh` — Generate strong random passwords & 64-hex secrets into `.env.vps` (`chmod 600`)
  - `03-deploy-vps.sh` — Validate `.env.vps`, build containers, wait for DB/Redis health, run `prisma migrate deploy`, optional Staging `[DEMO]` seed, verify `/api/v1/health` & `/login`
  - `04-setup-ssl.sh` — Issue Let's Encrypt TLS certificate and enable hardened HTTPS Nginx config
  - `backup-mysql.sh` / `restore-mysql.sh` — Daily compressed + AES-256 encrypted backup & verified restore
  - `healthcheck-vps.sh` — Container, API, Web, and disk status check

---

## 3. Step-by-Step Staging VPS Deployment Runbook

### Step A — Provision Ubuntu 24.04 VPS (as `root`)
```bash
git clone -b feature/phase-00-foundation https://github.com/pharmacisttom/smartwatererp.git /opt/smartwater-erp
cd /opt/smartwater-erp
sudo bash scripts/vps/01-provision-ubuntu.sh
```

### Step B — Generate Secrets & Configure Domain (as `deploy`)
```bash
cd /opt/smartwater-erp
bash scripts/vps/02-generate-secrets.sh --domain staging-erp.yourdomain.com --email admin@yourdomain.com
nano .env.vps   # Double-check DOMAIN_NAME, CERTBOT_EMAIL, WEB_ORIGIN
```

### Step C — Build, Migrate MySQL 8.4 & Start Containers
```bash
cd /opt/smartwater-erp
bash scripts/vps/03-deploy-vps.sh
```

### Step D — Enable HTTPS via Nginx & Let's Encrypt (as `root`)
```bash
cd /opt/smartwater-erp
sudo bash scripts/vps/04-setup-ssl.sh
```

### Step E — Schedule Automated Encrypted Daily Backup (02:00 Asia/Bangkok)
```bash
echo '0 2 * * * root /opt/smartwater-erp/scripts/vps/backup-mysql.sh >> /var/log/smartwater-backup.log 2>&1' | sudo tee /etc/cron.d/smartwater-backup
sudo chmod 644 /etc/cron.d/smartwater-backup
```

---

## 4. Routine Maintenance & Rollback
- **Update Staging Deployment:**
  ```bash
  cd /opt/smartwater-erp
  git pull origin <branch>
  bash scripts/vps/03-deploy-vps.sh
  ```
- **Verify Health:** `bash scripts/vps/healthcheck-vps.sh`
- **Production Gate:** `03-deploy-vps.sh` refuses `APP_ENV=production` unless `--confirm-production-approved` is explicitly passed after Phase 09 QA, Security Audit, and Stakeholder Go-Live sign-off.
