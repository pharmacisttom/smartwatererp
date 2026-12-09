#!/usr/bin/env bash
# SmartWater ERP v1.0 — Step 3: Build Containers, Migrate MySQL 8.4 & Start Stack
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
COMPOSE_FILE="${ROOT_DIR}/infrastructure/docker/docker-compose.vps.yml"
ENV_FILE="${ROOT_DIR}/.env.vps"
CONFIRM_PROD=false

for arg in "$@"; do
  if [[ "${arg}" == "--confirm-production-approved" ]]; then
    CONFIRM_PROD=true
  fi
done

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "ERROR: ${ENV_FILE} not found. Run scripts/vps/02-generate-secrets.sh first." >&2
  exit 1
fi

if grep -q "CHANGE_ME" "${ENV_FILE}"; then
  echo "ERROR: ${ENV_FILE} still contains CHANGE_ME placeholders. Replace them before deploying." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a

if [[ "${APP_ENV:-staging}" == "production" && "${CONFIRM_PROD}" != "true" ]]; then
  echo "BLOCKED: APP_ENV=production requires formal Phase 09 sign-off and --confirm-production-approved flag." >&2
  exit 1
fi

echo "==> [1/5] Building and starting Docker Compose stack (${APP_ENV:-staging})..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" up -d --build

echo "==> [2/5] Waiting for MySQL 8.4 & Redis healthchecks..."
for i in $(seq 1 30); do
  if docker inspect --format='{{.State.Health.Status}}' smartwater-vps-mysql 2>/dev/null | grep -q "healthy" \
     && docker inspect --format='{{.State.Health.Status}}' smartwater-vps-redis 2>/dev/null | grep -q "healthy"; then
    break
  fi
  sleep 3
done

echo "==> [3/5] Applying Prisma migrations (prisma migrate deploy)..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T api \
  sh -c "cd packages/database && npx prisma migrate deploy"

if [[ "${APP_ENV:-staging}" == "staging" && "${ALLOW_DEMO_SEED:-false}" == "true" ]]; then
  echo "==> [4/5] Seeding synthetic [DEMO] data on staging..."
  docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T api \
    sh -c "cd packages/database && npx tsx prisma/seed.ts"
else
  echo "==> [4/5] Skipping demo seed (APP_ENV=${APP_ENV:-staging}, ALLOW_DEMO_SEED=${ALLOW_DEMO_SEED:-false})."
fi

echo "==> [5/5] Verifying local API & Web endpoints..."
sleep 5
curl -fsS http://127.0.0.1:4000/api/v1/health && echo ""
curl -fsSI http://127.0.0.1:3000/login | head -n 1

echo "VPS stack deployment completed cleanly."
