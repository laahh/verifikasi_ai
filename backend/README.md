# Backend Foto AI Verifikasi

API server untuk aplikasi Pemeriksaan Alat (P2H). Data pemeriksaan disimpan di **MySQL**. Tabel `inspections` dibuat otomatis saat server pertama kali dijalankan.

## Persyaratan

- **Node.js** (v18+)
- **MySQL** (5.7+ atau 8+) sudah terpasang dan berjalan

## Setup MySQL

1. Buat database (sekali saja):

```sql
CREATE DATABASE foto_verifikasi;
```

2. (Opsional) Buat user khusus:

```sql
CREATE USER 'foto_user'@'localhost' IDENTIFIED BY 'password_anda';
GRANT ALL PRIVILEGES ON foto_verifikasi.* TO 'foto_user'@'localhost';
FLUSH PRIVILEGES;
```

## Konfigurasi

Salin `.env.example` menjadi `.env` lalu isi kredensial MySQL:

```bash
cp .env.example .env
```

Edit `.env`:

```env
PORT=3001
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=password_mysql_anda
DB_NAME=foto_verifikasi
```

## Migrasi database (agar data masuk ke MySQL)

Jalankan **sekali** setelah database dan `.env` siap:

```bash
cd backend
npm run migrate
```

Yang dilakukan:
- Membuat semua tabel (inspections, inspectors, locations, tools, tool_checklist, tool_codes) jika belum ada
- Mengisi data awal (pemeriksa, lokasi, alat, checklist, kode alat) jika tabel masih kosong

**Penting:** File `tools_data.json` harus ada di **root project** (satu tingkat di atas folder `backend`) agar data alat dan checklist ikut ter-seed. Jika tidak ada, hanya data dari `seed-data.json` (pemeriksa, lokasi, sebagian kode alat) yang masuk.

Setelah migrasi berhasil, jalankan server dengan `npm run dev`.

## Menjalankan

```bash
cd backend
npm install
npm run dev
```

Server berjalan di **http://localhost:3001**.

- **Development:** `npm run dev` (restart otomatis saat file berubah)
- **Production:** `npm start`

## Endpoint

| Method | Path | Keterangan |
|--------|------|------------|
| GET | `/api/health` | Cek status server |
| GET | `/api/inspections` | Daftar semua pemeriksaan |
| POST | `/api/inspections` | Simpan pemeriksaan baru |
| DELETE | `/api/inspections/:id` | Hapus pemeriksaan |

Frontend (app) harus dijalankan terpisah dari folder `app` dengan `npm run dev`. Pastikan `VITE_API_URL=http://localhost:3001` di file `app/.env`.

## Database

- **MySQL** – koneksi memakai env: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`.
- Tabel dibuat otomatis saat request pertama. Seed data (pemeriksa, lokasi, alat, checklist, kode alat) diisi sekali jika tabel masih kosong.
- **Tabel:**
  - **inspections** – Form Pemeriksaan Harian (P2H): header + `results` (LONGTEXT JSON: checklist, foto base64, analisis AI).
  - **inspectors** – Data pemeriksa (untuk form P2H).
  - **locations** – Lokasi pemeriksaan.
  - **tools** – Master jenis alat; **tool_checklist** – checklist per alat.
  - **tool_codes** – Kode spesifik per alat (parent–child dengan tools).
- Seed: `backend/seed-data.json` (inspectors, locations, tool_codes) + `tools_data.json` di root project (tools + checklist).
