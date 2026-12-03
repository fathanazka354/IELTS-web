#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/var/www/ielts-studio"
APP_NAME="ielts-studio"
DOMAIN="${1:-}"

if [ -z "$DOMAIN" ]; then
  read -rp "Masukkan domain/subdomain (contoh: ielts-fathan.duckdns.org): " DOMAIN
fi

if [ -z "$DOMAIN" ]; then
  echo "Error: domain wajib diisi."
  exit 1
fi

echo "==> Memasang paket yang diperlukan (git, nginx, certbot)..."
sudo apt update -y
sudo apt install -y git nginx certbot python3-certbot-nginx curl

if ! command -v node >/dev/null 2>&1 || [ "$(node -p 'parseInt(process.versions.node, 10)')" -lt 18 ]; then
  echo "==> Memasang Node.js 20..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt install -y nodejs
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "==> Memasang npm..."
  sudo apt install -y npm
fi

if ! command -v pm2 >/dev/null 2>&1; then
  echo "==> Memasang PM2..."
  sudo npm install -g pm2
fi

cd "$APP_DIR"

if [ ! -f .env ]; then
  cp .env.example .env
fi

# Pastikan listen di localhost belakang Nginx
if grep -q '^# *HOST=' .env; then
  sed -i 's/^# *HOST=.*/HOST=127.0.0.1/' .env
elif ! grep -q '^HOST=' .env; then
  echo 'HOST=127.0.0.1' >> .env
fi

CURRENT_KEY="$(grep '^GEMINI_API_KEY=' .env | cut -d'=' -f2- || true)"
if [ -z "$CURRENT_KEY" ] || [ "$CURRENT_KEY" = "your-gemini-api-key-here" ]; then
  read -rp "Masukkan GEMINI_API_KEY (kosongkan jika mau diisi manual nanti): " INPUT_KEY
  if [ -n "$INPUT_KEY" ]; then
    sed -i "s|^GEMINI_API_KEY=.*|GEMINI_API_KEY=${INPUT_KEY}|" .env
  fi
fi

echo "==> Menjalankan aplikasi dengan PM2..."
if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  pm2 restart "$APP_NAME" --update-env
else
  pm2 start backend/server.js --name "$APP_NAME"
fi
pm2 save

echo "==> Mengatur Nginx untuk $DOMAIN..."
sudo tee "/etc/nginx/sites-available/$APP_NAME" > /dev/null <<EOF
server {
    listen 80;
    server_name $DOMAIN;

    client_max_body_size 20M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
        proxy_send_timeout 120s;
    }
}
EOF

sudo ln -sf "/etc/nginx/sites-available/$APP_NAME" "/etc/nginx/sites-enabled/$APP_NAME"
# Nonaktifkan site default jika memakai IPv6 [::]:80 pada VM yang tidak punya IPv6
if [ ! -f /proc/net/if_inet6 ] && [ -L /etc/nginx/sites-enabled/default ]; then
  sudo rm -f /etc/nginx/sites-enabled/default
fi
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl restart nginx

if command -v ufw >/dev/null 2>&1 && sudo ufw status | grep -q "Status: active"; then
  sudo ufw allow 80/tcp >/dev/null || true
  sudo ufw allow 443/tcp >/dev/null || true
fi

echo "==> Memasang SSL HTTPS (Certbot)..."
sudo certbot --nginx -d "$DOMAIN"

echo ""
echo "Selesai! Buka https://$DOMAIN di browser."
echo "Jika API key belum diisi, edit $APP_DIR/.env lalu jalankan: pm2 restart $APP_NAME"
