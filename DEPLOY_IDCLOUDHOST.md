# Panduan Hosting di IDCloudHost

> [!IMPORTANT]
> **Wajib menggunakan HTTPS!**
> Fitur rekam suara mikrofon (`navigator.mediaDevices.getUserMedia`) **diblokir oleh browser** (Chrome, Safari, Edge) jika website diakses lewat `http://domainanda.com`. Mikrofon hanya diizinkan pada `localhost` atau **`https://`** (SSL aktif). Pastikan domain Anda sudah terpasang SSL saat deploy.

---

## Opsi 1: Cloud VPS IDCloudHost (Paling Direkomendasikan)

Menggunakan Cloud VPS Ubuntu memberi kontrol penuh atas versi Node.js (>= 20), PM2 (auto-restart), ukuran upload audio di Nginx (`20M`), dan SSL gratis Let's Encrypt.

### 1. Siapkan Server & Domain
1. Buat VM/Cloud VPS di dashboard IDCloudHost (OS **Ubuntu 22.04 / 24.04**, RAM minimal 1–2 GB sudah cukup).
2. Arahkan **A Record** DNS domain Anda ke IP Public VPS tersebut.
3. Masuk ke VPS via SSH:
   ```bash
   ssh root@IP_VPS_ANDA
   ```

### 2. Install Node.js (>= 20), PM2, dan Nginx
```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs nginx certbot python3-certbot-nginx git
sudo npm install -g pm2

node -v   # Pastikan v20.x atau lebih tinggi
```

### 3. Upload Proyek & Konfigurasi `.env`
Clone dari repository Anda (atau upload via `scp` / SFTP ke `/var/www/ielts-studio`):
```bash
sudo mkdir -p /var/www/ielts-studio
sudo chown -R $USER:$USER /var/www/ielts-studio
cd /var/www/ielts-studio
# git clone <URL_REPO_ANDA> .
```

Buat file `.env` dari template:
```bash
cp .env.example .env
nano .env
```
Isi variabel penting di `.env`:
```env
PORT=3000
HOST=127.0.0.1
MAX_BODY_MB=15

AI_PROVIDER=gemini
GEMINI_API_KEY=ISI_API_KEY_GEMINI_ANDA
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODELS=gemini-3-flash-preview

QUESTIONS_FILE=./data/questions.json
HISTORY_FILE=./data/history.json
FRONTEND_DIR=./frontend
```
*(Gunakan `HOST=127.0.0.1` karena traffic publik masuk melalui Nginx Reverse Proxy di server yang sama.)*

### 4. Jalankan Aplikasi dengan PM2
```bash
cd /var/www/ielts-studio
pm2 start backend/server.js --name ielts-studio
pm2 save
pm2 startup
```
Cek apakah aplikasi sudah aktif:
```bash
curl http://127.0.0.1:3000/api/health
```

### 5. Pasang Domain Gratis (DuckDNS) + Nginx + SSL (HTTPS)

Jika belum punya domain berbayar, Anda bisa pakai subdomain gratis dari **[DuckDNS](https://www.duckdns.org/)**:
1. Buka **https://www.duckdns.org/** lalu login (bisa pakai akun Google / GitHub).
2. Di kolom **sub domain**, isi nama yang Anda inginkan (misalnya `ielts-fathan`), lalu klik **add domain** → subdomain menjadi **`ielts-fathan.duckdns.org`**.
3. Di kolom **current ip** pada subdomain tersebut, masukkan IP Public VPS IDCloudHost Anda (misal `103.178.79.218`) lalu klik **update ip**.

Buat konfigurasi Nginx `/etc/nginx/sites-available/ielts-studio` (ganti `ielts-fathan.duckdns.org` dengan subdomain Anda):
```nginx
server {
    listen 80;
    server_name ielts-fathan.duckdns.org;

    # Penting: samakan atau lebih besar dari MAX_BODY_MB agar upload audio/gambar tidak error 413
    client_max_body_size 20M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Timeout lebih longgar untuk proses evaluasi audio Gemini
        proxy_read_timeout 120s;
        proxy_send_timeout 120s;
    }
}
```
Aktifkan konfigurasi lalu pasang sertifikat SSL gratis:
```bash
sudo ln -s /etc/nginx/sites-available/ielts-studio /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx

sudo certbot --nginx -d ielts-fathan.duckdns.org
```
*(Pastikan port `80` dan `443` sudah dibuka di Firewall / Security Group panel IDCloudHost dan jika memakai `ufw`: `sudo ufw allow 'Nginx Full'`.)*

Buka **`https://ielts-fathan.duckdns.org`** di browser dan uji mikrofon serta endpoint `https://ielts-fathan.duckdns.org/api/health`.

---

## Opsi 2: Shared / Cloud Hosting cPanel IDCloudHost (Setup Node.js App)

Jika Anda menggunakan layanan hosting cPanel IDCloudHost yang memiliki fitur **Setup Node.js App**:
1. Kompres proyek (`backend/`, `frontend/`, `data/`, `package.json`, `server.js`, `.env.example`) ke `.zip` lalu upload & ekstrak ke folder aplikasi Anda di File Manager cPanel.
2. Buka menu **Setup Node.js App** → **Create Application**:
   - **Node.js version**: pilih versi **18.x / 20.x** atau lebih baru.
   - **Application mode**: `Production`.
   - **Application root**: folder tempat Anda mengekstrak file.
   - **Application startup file**: `backend/server.js` (atau `server.js`).
3. Buat/edit `.env` di folder aplikasi (atau isi di bagian **Environment Variables** pada panel Node.js App):
   - Jangan lupa set `GEMINI_API_KEY` (atau `ANTHROPIC_API_KEY`) dan biarkan `PORT` mengikuti port yang disuntikkan oleh Passenger/cPanel (loader env kami tidak menimpa `process.env.PORT` dari hosting!).
4. Klik **Restart** pada panel Node.js App.
5. Buka menu **SSL/TLS Status** di cPanel dan jalankan **AutoSSL** untuk domain Anda agar bisa diakses via `https://`.

---

## Catatan Keamanan Produksi
- Jangan mem-publish `.env` atau `data/history.json` ke repository publik.
- Jika aplikasi ini hanya untuk pemakaian pribadi/internal di domain publik, tambahkan **Basic Auth** di Nginx (`htpasswd`) agar tidak sembarang orang menghabiskan kuota API key Anda.
- Lakukan backup berkala terhadap folder `data/` (`data/history.json` dan `data/questions.json`).
