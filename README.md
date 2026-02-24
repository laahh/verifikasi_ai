# Foto AI Verifikasi

Aplikasi Node.js full-stack: backend Express di root, frontend Vite/React di folder `app`. Build frontend mengisi folder `public/` yang di-serve oleh Express.

## Struktur (Node.js app)

```
├── package.json       # Root: dependensi backend + script build & start
├── server.js          # Entry point Express
├── db.js              # Koneksi MySQL + migrasi/seed
├── migrate.js         # npm run migrate
├── routes/            # API (inspections, master, ai)
├── public/            # Hasil build frontend (dihasilkan oleh npm run build)
├── app/               # Sumber frontend (Vite + React)
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
├── seed-data.json
├── tools_data.json
└── .env.example
```

## Setup

1. **Install dependensi**
   ```bash
   npm run install:all
   ```
   (Root + folder `app`)

2. **Environment**
   - Salin `.env.example` ke `.env`
   - Isi DB_*, PORT, dan API key AI (DEEPSEEK, MISTRAL, GEMINI, QWEN, ZAI)

3. **Database**
   - Buat database: `CREATE DATABASE foto_verifikasi;`
   - Jalankan migrasi: `npm run migrate`

4. **Build frontend**
   ```bash
   npm run build
   ```
   Output masuk ke `public/`.

5. **Jalankan server**
   ```bash
   npm start
   ```
   Backend + static frontend di http://localhost:3001 (atau PORT dari .env).

## Menjalankan React (development)

**Opsi A – Backend + frontend terpisah (dua terminal)**

1. **Terminal 1 – Backend (API):**
   ```bash
   npm start
   ```
   API di http://localhost:3001

2. **Terminal 2 – Frontend (React + Vite, hot reload):**
   ```bash
   npm run dev:client
   ```
   UI di http://localhost:5173 (Vite). Request API tetap ke backend (3001); atur `VITE_API_URL` di `.env` jika perlu.

**Opsi B – Production (satu server)**

1. Build frontend: `npm run build` → isi folder `public/`
2. Jalankan: `npm start` → backend + static di http://localhost:3001

## Script

| Script | Keterangan |
|--------|-------------|
| `npm run install:all` | Install dependensi root + app |
| `npm run build` | Build frontend → `public/` |
| `npm start` | Jalankan server (Express, production) |
| `npm run dev` | Backend dengan --watch |
| `npm run dev:client` | Jalankan React (Vite) di folder app |
| `npm run migrate` | Buat tabel + seed jika kosong |

## Deploy (Hostinger / Node.js)

- **Root directory:** kosong (root project)
- **Build command:** `npm run install:all && npm run build`
- **Start command:** `npm start`
- **Output:** Server Node.js melayani dari root; static dari `public/`.

## Catatan

- Folder `backend/` lama tidak dipakai lagi; isinya sudah dipindah ke root. Bisa dihapus setelah yakin semua jalan dari root.
- Jika ingin nama folder frontend `client` instead of `app`, rename folder `app` → `client` lalu di root `package.json` ganti `cd app` menjadi `cd client` di script `install:all` dan `build`.
