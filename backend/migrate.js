/**
 * Skrip migrasi database.
 * Menjalankan: buat semua tabel + isi data awal (seed) jika tabel masih kosong.
 *
 * Cara pakai:
 *   cd backend
 *   npm run migrate
 *
 * Pastikan:
 *   1. MySQL sudah jalan
 *   2. Database sudah dibuat: CREATE DATABASE foto_verifikasi;
 *   3. File .env sudah diisi (DB_HOST, DB_USER, DB_PASSWORD, DB_NAME)
 *   4. File tools_data.json ada di folder root project (sejajar dengan folder backend)
 */
import 'dotenv/config';
import { runMigrations } from './db.js';

runMigrations()
  .then(() => {
    console.log('Migrasi selesai. Tabel sudah siap dan data awal terisi (jika sebelumnya kosong).');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Migrasi gagal:', err.message);
    process.exit(1);
  });
