#!/usr/bin/env bash
# SmartWater ERP v1.0 — VPS Health & Status Check
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
COMPOSE_FILE="${ROOT_DIR}/infrastructure/docker/docker-compose.vps.yml"
ENV_FILE="${ROOT_DIR}/.env.vps"

echo "=== Container Status ==="
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" ps

echo "=== API Health Endpoint ==="
curl -fsS http://127.0.0.1:4000/api/v1/health && echo ""

echo "=== Web Login Check ==="
curl -fsSI http://127.0.0.1:3000/login | head -n 1

echo "=== Disk Usage ==="
df -h / /var/backups/smartwater 2>/dev/null || df -h /
