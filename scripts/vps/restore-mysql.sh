#!/usr/bin/env bash
# SmartWater ERP v1.0 — Safe MySQL 8.4 Backup Restore Script
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <path-to-backup.sql.gz|path-to-backup.sql.gz.enc>" >&2
  exit 1
fi

BACKUP_FILE="$1"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
ENV_FILE="${ROOT_DIR}/.env.vps"

if [[ ! -f "${BACKUP_FILE}" || ! -f "${ENV_FILE}" ]]; then
  echo "ERROR: Missing backup file or ${ENV_FILE}." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a

DB_NAME="${MYSQL_DATABASE:-smartwater_staging}"
echo "WARNING: Restoring ${BACKUP_FILE} into ${DB_NAME} (APP_ENV=${APP_ENV:-staging})."
read -r -p "Type RESTORE to continue: " CONFIRM
if [[ "${CONFIRM}" != "RESTORE" ]]; then
  echo "Aborted."
  exit 1
fi

if [[ "${BACKUP_FILE}" == *.enc ]]; then
  : "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE must be set in .env.vps to decrypt}"
  openssl enc -d -aes-256-cbc -pbkdf2 -in "${BACKUP_FILE}" -pass env:BACKUP_PASSPHRASE \
    | gunzip -c \
    | docker exec -i smartwater-vps-mysql sh -c "mysql -uroot -p\"\$MYSQL_ROOT_PASSWORD\""
else
  gunzip -c "${BACKUP_FILE}" \
    | docker exec -i smartwater-vps-mysql sh -c "mysql -uroot -p\"\$MYSQL_ROOT_PASSWORD\""
fi

echo "Verifying restored table count in ${DB_NAME}..."
docker exec smartwater-vps-mysql sh -c \
  "mysql -uroot -p\"\$MYSQL_ROOT_PASSWORD\" -Nse \"SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${DB_NAME}';\""
