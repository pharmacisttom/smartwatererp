#!/usr/bin/env bash
# SmartWater ERP v1.0 — Automated MySQL 8.4 Backup (Compressed + Optional AES-256)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
ENV_FILE="${ROOT_DIR}/.env.vps"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/smartwater}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "ERROR: ${ENV_FILE} not found." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a

mkdir -p "${BACKUP_DIR}"
chmod 750 "${BACKUP_DIR}"

TS="$(date -u +%Y%m%d_%H%M%SZ)"
DB_NAME="${MYSQL_DATABASE:-smartwater_staging}"
RAW_GZ="${BACKUP_DIR}/${DB_NAME}_${TS}.sql.gz"

echo "Backing up ${DB_NAME} from smartwater-vps-mysql..."
docker exec smartwater-vps-mysql sh -c \
  "mysqldump -uroot -p\"\$MYSQL_ROOT_PASSWORD\" --single-transaction --routines --triggers --databases ${DB_NAME}" \
  | gzip -9 > "${RAW_GZ}"

if [[ -n "${BACKUP_PASSPHRASE:-}" && "${BACKUP_PASSPHRASE}" != CHANGE_ME* ]]; then
  ENC_FILE="${RAW_GZ}.enc"
  openssl enc -aes-256-cbc -pbkdf2 -salt -in "${RAW_GZ}" -out "${ENC_FILE}" -pass env:BACKUP_PASSPHRASE
  rm -f "${RAW_GZ}"
  chmod 600 "${ENC_FILE}"
  echo "Encrypted backup created: ${ENC_FILE}"
else
  chmod 600 "${RAW_GZ}"
  echo "Compressed backup created: ${RAW_GZ}"
fi

find "${BACKUP_DIR}" -type f \( -name "*.sql.gz" -o -name "*.sql.gz.enc" \) -mtime +"${RETENTION_DAYS}" -delete
