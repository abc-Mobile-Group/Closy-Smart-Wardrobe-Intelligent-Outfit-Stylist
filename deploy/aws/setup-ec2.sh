#!/usr/bin/env bash
set -euo pipefail

# Script cài đặt Docker, Swap và khởi chạy Closy Backend + Caddy HTTPS trên AWS EC2 Ubuntu 22.04/24.04.
# Cách chạy (từ thư mục gốc repo trên EC2):
#   bash deploy/aws/setup-ec2.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_FILE="${SCRIPT_DIR}/docker-compose.prod.yml"
ENV_FILE="${SCRIPT_DIR}/.env"

echo "=== [1/5] Kiểm tra RAM & Swap ==="
MEM_MB="$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)"
SWAP_MB="$(awk '/SwapTotal/ {print int($2/1024)}' /proc/meminfo)"
echo "RAM: ${MEM_MB} MB | Swap: ${SWAP_MB} MB"
if [ "${MEM_MB}" -lt 3584 ] && [ "${SWAP_MB}" -lt 1500 ]; then
  echo "Tạo swapfile 2GB để tránh OOM khi chạy rembg..."
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  if ! grep -q '^/swapfile ' /etc/fstab; then
    echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
  fi
fi

echo "=== [2/5] Cài Docker & Docker Compose plugin (nếu chưa có) ==="
if ! command -v docker >/dev/null 2>&1; then
  sudo apt-get update -y
  sudo apt-get install -y --no-install-recommends ca-certificates curl
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "${USER}" || true
fi

if ! docker compose version >/dev/null 2>&1; then
  sudo apt-get update -y
  sudo apt-get install -y --no-install-recommends docker-compose-plugin
fi

echo "=== [3/5] Tạo file cấu hình .env (nếu chưa có) ==="
if [ ! -f "${ENV_FILE}" ]; then
  cp "${SCRIPT_DIR}/.env.example" "${ENV_FILE}"
  # Thử lấy Public IP của EC2 qua IMDSv2
  IMDS_TOKEN="$(curl -fsS -m 2 -X PUT 'http://169.254.169.254/latest/api/token' -H 'X-aws-ec2-metadata-token-ttl-seconds: 60' || true)"
  PUBLIC_IP=""
  if [ -n "${IMDS_TOKEN}" ]; then
    PUBLIC_IP="$(curl -fsS -m 2 -H "X-aws-ec2-metadata-token: ${IMDS_TOKEN}" 'http://169.254.169.254/latest/meta-data/public-ipv4' || true)"
  fi
  if [ -n "${PUBLIC_IP}" ]; then
    DASHED_IP="${PUBLIC_IP//./-}"
    sed -i "s|^API_DOMAIN=.*|API_DOMAIN=${DASHED_IP}.sslip.io|" "${ENV_FILE}"
    echo "Đã tự động đặt API_DOMAIN=${DASHED_IP}.sslip.io"
  else
    echo "Chưa lấy được Public IP tự động. Vui lòng sửa API_DOMAIN trong ${ENV_FILE} trước khi kiểm tra HTTPS."
  fi
fi

API_DOMAIN="$(grep -E '^API_DOMAIN=' "${ENV_FILE}" | cut -d'=' -f2- | tr -d '[:space:]')"
echo "Sử dụng API_DOMAIN=${API_DOMAIN}"

DOCKER_CMD="docker"
if ! docker info >/dev/null 2>&1; then
  DOCKER_CMD="sudo docker"
fi

echo "=== [4/5] Build & khởi động API + Caddy HTTPS ==="
${DOCKER_CMD} compose -f "${COMPOSE_FILE}" up -d --build

echo "=== [5/5] Chờ và kiểm tra /health ==="
for i in $(seq 1 24); do
  if curl -fsS "https://${API_DOMAIN}/health" >/dev/null 2>&1; then
    echo "OK! Backend HTTPS đã sẵn sàng tại: https://${API_DOMAIN}/health"
    curl -fsS "https://${API_DOMAIN}/health"
    echo ""
    exit 0
  fi
  sleep 5
done

echo "Cảnh báo: chưa gọi được https://${API_DOMAIN}/health sau 120s."
echo "Kiểm tra logs bằng: ${DOCKER_CMD} compose -f ${COMPOSE_FILE} logs --tail=60"
exit 1
