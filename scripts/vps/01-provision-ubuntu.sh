#!/usr/bin/env bash
# SmartWater ERP v1.0 — Step 1: Ubuntu 24.04 LTS Server Provisioning
# Run as root or with sudo on a fresh Ubuntu 24.04 VPS.
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "ERROR: Please run as root (sudo bash $0)" >&2
  exit 1
fi

echo "==> [1/6] Updating system packages & setting Asia/Bangkok timezone..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y ca-certificates curl gnupg lsb-release git ufw fail2ban nginx certbot python3-certbot-nginx openssl
timedatectl set-timezone Asia/Bangkok

echo "==> [2/6] Installing Docker Engine & Docker Compose plugin..."
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
    $(. /etc/os-release && echo "${VERSION_CODENAME}") stable" | \
    tee /etc/apt/sources.list.d/docker.list >/dev/null
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker

echo "==> [3/6] Configuring UFW firewall (SSH 22, HTTP 80, HTTPS 443 only)..."
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "==> [4/6] Enabling Fail2Ban for SSH protection..."
systemctl enable --now fail2ban

echo "==> [5/6] Preparing application & backup directories..."
mkdir -p /opt/smartwater-erp /var/backups/smartwater /var/www/certbot
chmod 750 /var/backups/smartwater

if ! id -u deploy >/dev/null 2>&1; then
  useradd -m -s /bin/bash -G docker deploy
  echo "Created non-root 'deploy' user in docker group."
fi
chown -R deploy:deploy /opt/smartwater-erp

echo "==> [6/6] Ubuntu 24.04 VPS provisioning completed."
echo "Next: Clone repo into /opt/smartwater-erp as 'deploy' and run scripts/vps/02-generate-secrets.sh"
