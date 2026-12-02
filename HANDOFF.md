# HANDOFF - untuk AI/developer lanjutan

## Status
Selesai dengan arsitektur modular terpisah (`backend/` dan `frontend/`), Node.js >=18 zero-dependency:
- **Backend (`backend/`)**: multi-provider AI (`AI_PROVIDER=gemini` atau `anthropic` di `.env`), auto-retry & fallback model, Speaking audio review (transkripsi verbatim + pronunciation langsung dari audio + panduan IPA), Writing tutor detail (bedah paragraf, koreksi berkategori, upgrade collocation, grafik SVG Task 1 + Google Search grounding + upload gambar), serta penyimpanan riwayat JSON (`data/history.json`).
- **Frontend (`frontend/`)**: HTML + CSS + ES Modules native tanpa build step; alur simulasi Speaking 12–13 menit satu-per-satu berbatas waktu dengan auto-switch topik, tombol audio Play/Lambat, laporan cetak PDF A4 profesional, dan riwayat interaktif (klik detail, retest, print, hapus).
- **Dokumentasi**: lihat [README.md](./README.md), [ARCHITECTURE.md](./ARCHITECTURE.md), dan [DEPLOY_IDCLOUDHOST.md](./DEPLOY_IDCLOUDHOST.md).

Jalankan: salin `.env.example` ke `.env`, isi `GEMINI_API_KEY` atau `ANTHROPIC_API_KEY`, lalu jalankan `npm start` atau `node server.js` -> `http://localhost:3000`.

## Yang masih dapat dikembangkan (urut prioritas)
1. **Autentikasi & Multi-User**: Tambah login/auth dan migrasi `backend/storage/jsonStore.js` ke SQLite/PostgreSQL jika aplikasi dibuka untuk banyak pengguna.
2. **Bank Soal & Filter Lanjutan**: Tambah metadata tahun/sumber pada `data/questions.json` dan fitur import/export soal.
3. **Grafik Progres & Export Data**: Tambah grafik tren skor band dari `data/history.json` serta export riwayat ke CSV/JSON.
4. **Automated Tests**: Tambah test suite (`node --test`) untuk `prompts.js`, `roundIeltsBand`, `reviewService.js`, dan API endpoints.
5. **Custom Voice Replication (Opsional)**: Integrasi Gemini `voices.create` + `gemini-3.8-flash-tts` apabila project sudah memakai Paid Tier (Tier 1+).

## Catatan Penting
- Jangan commit `.env` atau `data/history.json` (sudah di-ignore di `.gitignore`).
- Prompt examiner & tutor ada di `backend/services/prompts.js`.
- Untuk produksi/hosting, wajib aktifkan **HTTPS** agar fitur rekam mikrofon browser (`getUserMedia`) diizinkan.
