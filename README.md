# IELTS Assessment Studio

Simulator ujian **IELTS Academic Speaking & Writing** berbasis AI (zero-dependency Node.js + Vanilla ES Modules), mendukung switch provider **Gemini** dan **Anthropic** melalui `.env`.

## Fitur Utama
- **Speaking Simulator (12–13 menit)**:
  - Pengaturan sebelum tes: Full Mock Test (`Part 1 → Part 2 → Part 3`) atau latihan 1 Part, serta pilihan mode penilaian (**Nilai di Akhir Semua** atau **Nilai per Part**).
  - Soal satu per satu dengan batas waktu realistis dan **peralihan topik otomatis** di Part 1 & Part 3 selama waktu Part masih tersedia.
  - Rekaman audio mikrofon langsung (`MediaRecorder` + normalisasi WAV untuk Safari) dikirim ke Gemini untuk transkripsi verbatim & penilaian **Pronunciation** langsung dari suara asli.
  - Feedback manusiawi ala tutor Band 8.5+, panduan **IPA**, serta tombol **🔊 Play / Lambat** untuk mendengarkan contoh jawaban dan pelafalan.
- **Writing Simulator (Task 1 & Task 2)**:
  - Task 1 menghasilkan grafik visual SVG (*Line*, *Bar*, *Pie*, *Process*, *Table*) beserta sitasi sumber data via Google Search grounding, plus opsi upload gambar grafik sendiri.
  - Feedback tutor baris-per-baris: evaluasi tiap paragraf, koreksi berkategori (*Collocation & Preposition*, *Grammar & Syntax*, *Vocabulary & Register*, *Punctuation*), upgrade collocation akademik, dan model esai Band 7.5+.
- **Riwayat & Cetak Laporan Profesional**:
  - Daftar riwayat bisa difilter, diklik untuk melihat laporan lengkap, dicetak ke **PDF A4 profesional**, dihapus, atau langsung **Retest Soal yang Sama**.

## Struktur Proyek
```text
├── backend/              # API server & integrasi AI (Node.js zero-dependency)
│   ├── config/env.js     # Loader .env & konfigurasi terpusat
│   ├── constants/        # Konstanta kriteria IELTS, topik, & pembulatan band
│   ├── routes/api.js     # Router endpoint /api/*
│   ├── services/         # AI client, prompt builder, question & review services
│   ├── storage/          # Penyimpanan JSON lokal (questions & history)
│   └── server.js         # HTTP server & static file server
├── frontend/             # Antarmuka web (HTML + CSS + ES Modules)
│   ├── index.html
│   ├── css/styles.css
│   └── js/               # Modul terpisah (api, audio, charts, report, speaking, writing, history)
├── data/
│   ├── questions.json    # Bank soal lokal (fallback)
│   └── history.json      # Riwayat tes runtime (di-ignore Git)
├── .env.example          # Template variabel environment
├── package.json
├── server.js             # Entrypoint kompatibilitas (`node server.js`)
├── setup-vps.sh          # Script setup otomatis VPS (Nginx, PM2, .env, SSL Certbot)
├── ARCHITECTURE.md       # Dokumentasi arsitektur & kontrak API
└── DEPLOY_IDCLOUDHOST.md # Panduan deploy ke IDCloudHost
```

## Menjalankan Secara Lokal
1. Pastikan **Node.js >= 18** terpasang.
2. Salin `.env.example` menjadi `.env` lalu isi API key (`GEMINI_API_KEY` atau `ANTHROPIC_API_KEY`):
   ```bash
   cp .env.example .env
   ```
3. Jalankan server:
   ```bash
   npm start
   # atau: node server.js
   ```
4. Buka **http://localhost:3000** (disarankan Chrome / Edge / Safari terbaru).

## Deploy & Flow Update di Server VPS (IDCloudHost)

Untuk panduan instalasi awal lengkap (termasuk setting Firewall, DuckDNS, Nginx, dan HTTPS SSL), lihat [DEPLOY_IDCLOUDHOST.md](./DEPLOY_IDCLOUDHOST.md) atau jalankan [setup-vps.sh](./setup-vps.sh).

### 1. Update Kode (Frontend / Backend / Soal)
File `.env` dan `data/history.json` sudah di-ignore di `.gitignore`, sehingga API key dan riwayat tes di server aman dan tidak akan tertimpa saat update.

**Di komputer lokal (Mac):**
```bash
git add .
git commit -m "deskripsi update"
git push
```

**Di server VPS (`/var/www/ielts-studio`):**
```bash
cd /var/www/ielts-studio
git pull
pm2 restart ielts-studio
```
*(Jika repo GitHub bersifat **Private**, jalankan sekali `git config --global credential.helper store` di server sebelum `git pull` dan masukkan username + Personal Access Token agar `git pull` berikutnya tidak meminta token lagi.)*

### 2. Update `.env` di Server (Ganti API Key / Switch Provider / Ganti Model)
```bash
nano /var/www/ielts-studio/.env
pm2 restart ielts-studio --update-env
```

### 3. Cek Status & Log Server
```bash
pm2 status
pm2 logs ielts-studio --lines 30
```
Atau cek endpoint kesehatan server di `https://<domain-anda>/api/health`.
