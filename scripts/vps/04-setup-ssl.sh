#!/usr/bin/env bash
# SmartWater ERP v1.0 — Step 4: Configure Nginx & Let's Encrypt HTTPS
# Run with sudo after DNS A-record points to this VPS.
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "ERROR: Please run as root (sudo bash $0)" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
ENV_FILE="${ROOT_DIR}/.env.vps"

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "ERROR: ${ENV_FILE} not found." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a

DOMAIN="${DOMAIN_NAME:?DOMAIN_NAME is required in .env.vps}"
EMAIL="${CERTBOT_EMAIL:?CERTBOT_EMAIL is required in .env.vps}"

mkdir -p /var/www/certbot
rm -f /etc/nginx/sites-enabled/default

echo "==> [1/4] Installing temporary HTTP bootstrap config for ${DOMAIN}..."
sed "s|<SERVER_NAME>|${DOMAIN}|g" "${ROOT_DIR}/infrastructure/nginx/smartwater-http-bootstrap.conf" \
  > /etc/nginx/sites-available/smartwater.conf
ln -sf /etc/nginx/sites-available/smartwater.conf /etc/nginx/sites-enabled/smartwater.conf
nginx -t
systemctl reload nginx

echo "==> [2/4] Issuing Let's Encrypt TLS certificate for ${DOMAIN}..."
certbot certonly --webroot -w /var/www/certbot \
  -d "${DOMAIN}" --email "${EMAIL}" --agree-tos --non-interactive

echo "==> [3/4] Installing hardened HTTPS Nginx reverse proxy..."
sed "s|<SERVER_NAME>|${DOMAIN}|g" "${ROOT_DIR}/infrastructure/nginx/smartwater.conf" \
  > /etc/nginx/sites-available/smartwater.conf
nginx -t
systemctl reload nginx

echo "==> [4/4] Testing automated certificate renewal..."
certbot renew --dry-run
echo "HTTPS is active at https://${DOMAIN}"
