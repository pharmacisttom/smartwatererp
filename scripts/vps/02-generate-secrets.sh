#!/usr/bin/env bash
# SmartWater ERP v1.0 — Step 2: Generate Cryptographic Secrets into .env.vps
# Defaults to Staging template (.env.staging.example). NEVER commits .env.vps.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
TEMPLATE="${ROOT_DIR}/.env.staging.example"
TARGET="${ROOT_DIR}/.env.vps"
FORCE=false
DOMAIN=""
EMAIL=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --force) FORCE=true; shift ;;
    --domain) DOMAIN="$2"; shift 2 ;;
    --email) EMAIL="$2"; shift 2 ;;
    --production)
      echo "ERROR: Production env generation must be configured manually after Phase 09 sign-off." >&2
      exit 1
      ;;
    *) echo "Unknown argument: $1" >&2; exit 1 ;;
  esac
done

if [[ -f "${TARGET}" && "${FORCE}" != "true" ]]; then
  echo "ERROR: ${TARGET} already exists. Pass --force to overwrite." >&2
  exit 1
fi

if [[ ! -f "${TEMPLATE}" ]]; then
  echo "ERROR: Missing template ${TEMPLATE}" >&2
  exit 1
fi

gen_pw() { openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c 24; }
gen_hex() { openssl rand -hex 32; }

MYSQL_APP_PW="$(gen_pw)"
MYSQL_ROOT_PW="$(gen_pw)"
REDIS_PW="$(gen_pw)"
SESS_SEC="$(gen_hex)"
CSRF_SEC="$(gen_hex)"
BACKUP_PW="$(gen_hex)"

cp "${TEMPLATE}" "${TARGET}"
chmod 600 "${TARGET}"

sed -i "s|CHANGE_ME_STRONG_MYSQL_APP_PASSWORD|${MYSQL_APP_PW}|g" "${TARGET}"
sed -i "s|CHANGE_ME_STRONG_MYSQL_ROOT_PASSWORD|${MYSQL_ROOT_PW}|g" "${TARGET}"
sed -i "s|CHANGE_ME_STRONG_REDIS_PASSWORD|${REDIS_PW}|g" "${TARGET}"
sed -i "s|CHANGE_ME_64_HEX_SESSION_SECRET|${SESS_SEC}|g" "${TARGET}"
sed -i "s|CHANGE_ME_64_HEX_CSRF_SECRET|${CSRF_SEC}|g" "${TARGET}"
sed -i "s|CHANGE_ME_BACKUP_ENCRYPTION_PASSPHRASE|${BACKUP_PW}|g" "${TARGET}"

if [[ -n "${DOMAIN}" ]]; then
  sed -i "s|staging-erp\.example\.com|${DOMAIN}|g" "${TARGET}"
fi
if [[ -n "${EMAIL}" ]]; then
  sed -i "s|admin@example\.com|${EMAIL}|g" "${TARGET}"
fi

echo "Generated ${TARGET} with chmod 600."
echo "Please verify DOMAIN_NAME, CERTBOT_EMAIL, and WEB_ORIGIN inside ${TARGET} before deploying."
