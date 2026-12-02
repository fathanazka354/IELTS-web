# Arsitektur Proyek — IELTS Assessment Studio

Dokumen ini ditujukan untuk developer yang akan melanjutkan pengembangan aplikasi ini. Proyek ini sengaja dibuat **zero-dependency** (tanpa `node_modules` atau bundler) agar ringan, cepat di-deploy, dan mudah dipindahkan ke framework apa pun di masa depan.

## Gambaran Arsitektur

```mermaid
flowchart LR
  UI["Frontend (frontend/js/*.js)"] -->|"HTTP JSON (/api/*)"| API["API Router (backend/routes/api.js)"]
  UI -->|"Static Assets (/ , /css/* , /js/*)"| SRV["HTTP Server (backend/server.js)"]
  API --> QS["Question Service"]
  API --> RS["Review Service"]
  API --> JS["JSON Store (data/*.json)"]
  QS --> AI["AI Client (Gemini / Anthropic)"]
  RS --> AI
  RS --> JS
```

## Pemisahan Backend & Frontend

### 1. Backend (`backend/`)
- **`backend/config/env.js`**: Membaca `.env` tanpa menimpa environment variable shell/hosting, lalu mengekspor objek `config` dan `getActiveModel()`.
- **`backend/constants/ielts.js`**: Menyimpan `CRITERIA`, daftar `IELTS_TOPICS`, `TASK1_CHART_TYPES`, fungsi `roundIeltsBand()`, dan pemilihan topik acak tanpa duplikasi.
- **`backend/storage/jsonStore.js`**: Lapisan abstraksi baca/tulis file JSON (`questions.json` dan `history.json`). Jika nanti ingin migrasi ke PostgreSQL / SQLite, cukup ubah modul ini tanpa menyentuh route atau service.
- **`backend/services/prompts.js`**: Pusat seluruh prompt IELTS examiner & tutor (Writing Task 1/2, Speaking per-question/per-part, generator soal & sesi Speaking).
- **`backend/services/aiClient.js`**: Adapter multi-provider (`gemini` & `anthropic`), lengkap dengan retry otomatis untuk error `429/503/529`, fallback model Gemini (`GEMINI_FALLBACK_MODELS`), dan Google Search grounding untuk Writing Task 1.
- **`backend/services/questionService.js` & `reviewService.js`**: Orkestrasi logika bisnis (normalisasi frame multi-topik, payload audio/gambar `inlineData`, agregasi skor Part 1–3, dan penyimpanan riwayat).
- **`backend/routes/api.js`**: Validasi ukuran body (`MAX_BODY_MB`) dan routing REST `/api/*`.
- **`backend/server.js`**: Server HTTP native yang memisahkan trafik `/api/*` dan file statis `frontend/` (dengan proteksi path traversal) serta menangani `SIGINT`/`SIGTERM`.

### 2. Frontend (`frontend/`)
Menggunakan **ES Modules native** (`<script type="module" src="/js/app.js">`):
- **`js/app.js`**: Entrypoint, inisialisasi tab (`Speaking`, `Writing`, `Riwayat`), dan koordinasi retest dari riwayat.
- **`js/api.js`**: Klien HTTP tunggal untuk seluruh endpoint `/api/*`.
- **`js/utils.js`**: Helper DOM (`$`), sanitasi HTML (`esc`), dan format tanggal/durasi.
- **`js/audio.js`**: Perekam mikrofon `MediaRecorder`, konversi ke WAV 16kHz (kompatibilitas Safari), TTS examiner, dan controller tombol **Play** pada laporan.
- **`js/charts.js`**: Renderer SVG murni untuk Task 1 (`line`, `bar`, `pie`, `process`, `table`) beserta tautan sumber grounding.
- **`js/report.js`**: Renderer dokumen asesmen profesional (layar & cetak PDF A4).
- **`js/speaking.js`**, **`js/writing.js`**, **`js/history.js`**: State dan interaksi masing-masing modul fitur.

## Kontrak API Backend

| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/api/health` | Status server, provider aktif, dan model aktif |
| `GET` | `/api/questions` | Bank soal lokal (`data/questions.json`) |
| `GET` | `/api/topics` | Daftar topik IELTS (`IELTS_TOPICS`) |
| `POST` | `/api/questions/generate` | Generate soal AI (`{ type, part, topic, avoidQuestion, excludeTopics }`) |
| `POST` | `/api/speaking/session` | Generate paket Full Mock Test Part 1–3 (`{ topic }`) |
| `POST` | `/api/review` | Penilaian Writing / single response (`{ type, part, question, response, visual?, imageBase64? }`) |
| `POST` | `/api/review/part` | Penilaian 1 Part Speaking berisi array soal + audio (`{ part, topic, items }`) |
| `POST` | `/api/review/overall` | Agregasi hasil Part 1–3 menjadi Band Keseluruhan (`{ partReports }`) |
| `GET` | `/api/history` | Daftar riwayat tes |
| `DELETE` | `/api/history?id=<id>` | Hapus 1 entri riwayat berdasarkan `id` |

## Ide Pengembangan Lanjutan
1. Tambah autentikasi user (JWT/session) atau Basic Auth jika aplikasi dibuka untuk publik.
2. Ganti `backend/storage/jsonStore.js` ke SQLite/PostgreSQL untuk multi-user.
3. Tambah unit test untuk `prompts.js`, `roundIeltsBand`, dan `api.js`.
