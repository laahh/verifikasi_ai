import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'foto_verifikasi',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

const TABLES = `
  CREATE TABLE IF NOT EXISTS inspections (
    id VARCHAR(50) PRIMARY KEY,
    tool_id VARCHAR(50) NOT NULL,
    tool_name VARCHAR(255) NOT NULL,
    tool_code_id VARCHAR(50),
    tool_code_kode VARCHAR(100),
    tool_code_detail VARCHAR(255),
    category VARCHAR(100) NOT NULL,
    inspector_id VARCHAR(50) NOT NULL,
    inspector_name VARCHAR(255) NOT NULL,
    location_id VARCHAR(50) NOT NULL,
    location_name VARCHAR(255) NOT NULL,
    date VARCHAR(20) NOT NULL,
    time VARCHAR(10) NOT NULL,
    results LONGTEXT NOT NULL,
    overall_status VARCHAR(20) NOT NULL,
    notes TEXT,
    foto_overview LONGTEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS inspectors (
    id VARCHAR(50) PRIMARY KEY,
    nama VARCHAR(255) NOT NULL,
    nik VARCHAR(50) NOT NULL,
    jabatan VARCHAR(100),
    departemen VARCHAR(100),
    aktif TINYINT(1) DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS locations (
    id VARCHAR(50) PRIMARY KEY,
    nama VARCHAR(255) NOT NULL,
    tipe VARCHAR(50) NOT NULL,
    keterangan TEXT
  );
  CREATE TABLE IF NOT EXISTS tools (
    id VARCHAR(50) PRIMARY KEY,
    nama VARCHAR(255) NOT NULL,
    kategori VARCHAR(100) NOT NULL,
    gambar VARCHAR(500)
  );
  CREATE TABLE IF NOT EXISTS tool_checklist (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tool_id VARCHAR(50) NOT NULL,
    komponen VARCHAR(255) NOT NULL,
    kriteria VARCHAR(500) NOT NULL,
    FOREIGN KEY (tool_id) REFERENCES tools(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS tool_codes (
    id VARCHAR(50) PRIMARY KEY,
    kode VARCHAR(100) NOT NULL,
    nama VARCHAR(255) NOT NULL,
    parent_tool_id VARCHAR(50) NOT NULL,
    merek VARCHAR(100),
    model VARCHAR(100),
    serial_number VARCHAR(100),
    tahun_pembelian INT,
    kondisi VARCHAR(30) NOT NULL,
    lokasi_simpan VARCHAR(100),
    FOREIGN KEY (parent_tool_id) REFERENCES tools(id) ON DELETE CASCADE
  );
`;

let initialized = false;

async function ensureTables() {
  if (initialized) return;
  const statements = TABLES.split(';').map((s) => s.trim()).filter(Boolean);
  for (const stmt of statements) {
    await pool.query(stmt);
  }
  initialized = true;
  await seedIfEmpty();
}

async function seedIfEmpty() {
  const [rows] = await pool.query('SELECT COUNT(*) AS n FROM inspectors');
  if (rows[0].n > 0) return;

  const seedPath = path.join(__dirname, 'seed-data.json');
  const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));

  for (const i of seed.inspectors) {
    await pool.query(
      'INSERT IGNORE INTO inspectors (id, nama, nik, jabatan, departemen, aktif) VALUES (?, ?, ?, ?, ?, ?)',
      [i.id, i.nama, i.nik, i.jabatan, i.departemen, i.aktif ? 1 : 0]
    );
  }
  for (const loc of seed.locations) {
    await pool.query(
      'INSERT IGNORE INTO locations (id, nama, tipe, keterangan) VALUES (?, ?, ?, ?)',
      [loc.id, loc.nama, loc.tipe, loc.keterangan || null]
    );
  }

  let toolsSeeded = false;
  const toolsPath = path.join(__dirname, '..', 'tools_data.json');
  if (fs.existsSync(toolsPath)) {
    const { tools } = JSON.parse(fs.readFileSync(toolsPath, 'utf8'));
    for (const t of tools) {
      await pool.query('INSERT IGNORE INTO tools (id, nama, kategori, gambar) VALUES (?, ?, ?, ?)', [
        t.id,
        t.nama,
        t.kategori,
        t.gambar || null,
      ]);
      for (const c of t.checklist || []) {
        await pool.query(
          'INSERT IGNORE INTO tool_checklist (tool_id, komponen, kriteria) VALUES (?, ?, ?)',
          [t.id, c.komponen, c.kriteria]
        );
      }
    }
    toolsSeeded = true;
  }

  if (toolsSeeded) for (const tc of seed.tool_codes) {
    await pool.query(
      `INSERT IGNORE INTO tool_codes (id, kode, nama, parent_tool_id, merek, model, serial_number, tahun_pembelian, kondisi, lokasi_simpan)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tc.id,
        tc.kode,
        tc.nama,
        tc.parentToolId,
        tc.merek || null,
        tc.model || null,
        tc.serialNumber || null,
        tc.tahunPembelian ?? null,
        tc.kondisi,
        tc.lokasiSimpan || null,
      ]
    );
  }
}

// ---- Inspections (Form P2H) ----
function rowToInspection(row) {
  return {
    id: row.id,
    toolId: row.tool_id,
    toolName: row.tool_name,
    toolCodeId: row.tool_code_id || undefined,
    toolCodeKode: row.tool_code_kode || undefined,
    toolCodeDetail: row.tool_code_detail || undefined,
    category: row.category,
    inspectorId: row.inspector_id,
    inspectorName: row.inspector_name,
    locationId: row.location_id,
    locationName: row.location_name,
    date: row.date,
    time: row.time,
    results: JSON.parse(row.results),
    overallStatus: row.overall_status,
    notes: row.notes || undefined,
    fotoOverview: row.foto_overview || undefined,
  };
}

export async function getAllInspections() {
  await ensureTables();
  const [rows] = await pool.query('SELECT * FROM inspections ORDER BY created_at DESC');
  return rows.map(rowToInspection);
}

export async function createInspection(record) {
  await ensureTables();
  await pool.query(
    `INSERT INTO inspections (
      id, tool_id, tool_name, tool_code_id, tool_code_kode, tool_code_detail,
      category, inspector_id, inspector_name, location_id, location_name,
      date, time, results, overall_status, notes, foto_overview
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      record.id,
      record.toolId,
      record.toolName,
      record.toolCodeId ?? null,
      record.toolCodeKode ?? null,
      record.toolCodeDetail ?? null,
      record.category,
      record.inspectorId,
      record.inspectorName,
      record.locationId,
      record.locationName,
      record.date,
      record.time,
      JSON.stringify(record.results),
      record.overallStatus,
      record.notes ?? null,
      record.fotoOverview ?? null,
    ]
  );
  return record;
}

export async function deleteInspection(id) {
  await ensureTables();
  const [result] = await pool.query('DELETE FROM inspections WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

// ---- Inspectors ----
export async function getAllInspectors() {
  await ensureTables();
  const [rows] = await pool.query('SELECT * FROM inspectors WHERE aktif = 1 ORDER BY nama');
  return rows.map((r) => ({
    id: r.id,
    nama: r.nama,
    nik: r.nik,
    jabatan: r.jabatan,
    departemen: r.departemen,
    aktif: !!r.aktif,
  }));
}

// ---- Locations ----
export async function getAllLocations() {
  await ensureTables();
  const [rows] = await pool.query('SELECT * FROM locations ORDER BY nama');
  return rows.map((r) => ({
    id: r.id,
    nama: r.nama,
    tipe: r.tipe,
    keterangan: r.keterangan || undefined,
  }));
}

// ---- Tools + checklist ----
export async function getAllTools() {
  await ensureTables();
  const [toolRows] = await pool.query('SELECT * FROM tools ORDER BY kategori, nama');
  const [checkRows] = await pool.query('SELECT * FROM tool_checklist ORDER BY tool_id, id');
  const byTool = {};
  for (const c of checkRows) {
    if (!byTool[c.tool_id]) byTool[c.tool_id] = [];
    byTool[c.tool_id].push({ komponen: c.komponen, kriteria: c.kriteria });
  }
  return toolRows.map((t) => ({
    id: t.id,
    nama: t.nama,
    kategori: t.kategori,
    gambar: t.gambar || undefined,
    checklist: byTool[t.id] || [],
  }));
}

export async function getToolById(id) {
  await ensureTables();
  const [toolRows] = await pool.query('SELECT * FROM tools WHERE id = ?', [id]);
  if (!toolRows.length) return null;
  const t = toolRows[0];
  const [checkRows] = await pool.query('SELECT komponen, kriteria FROM tool_checklist WHERE tool_id = ? ORDER BY id', [id]);
  return {
    id: t.id,
    nama: t.nama,
    kategori: t.kategori,
    gambar: t.gambar || undefined,
    checklist: checkRows.map((c) => ({ komponen: c.komponen, kriteria: c.kriteria })),
  };
}

export async function createTool(tool) {
  await ensureTables();
  const id = tool.id || `T-${Date.now()}`;
  await pool.query('INSERT INTO tools (id, nama, kategori, gambar) VALUES (?, ?, ?, ?)', [
    id,
    tool.nama,
    tool.kategori,
    tool.gambar || null,
  ]);
  for (const c of tool.checklist || []) {
    await pool.query('INSERT INTO tool_checklist (tool_id, komponen, kriteria) VALUES (?, ?, ?)', [
      id,
      c.komponen,
      c.kriteria,
    ]);
  }
  return getToolById(id);
}

export async function updateTool(id, tool) {
  await ensureTables();
  const [existing] = await pool.query('SELECT id FROM tools WHERE id = ?', [id]);
  if (!existing.length) return null;
  await pool.query('UPDATE tools SET nama = ?, kategori = ?, gambar = ? WHERE id = ?', [
    tool.nama,
    tool.kategori,
    tool.gambar || null,
    id,
  ]);
  await pool.query('DELETE FROM tool_checklist WHERE tool_id = ?', [id]);
  for (const c of tool.checklist || []) {
    await pool.query('INSERT INTO tool_checklist (tool_id, komponen, kriteria) VALUES (?, ?, ?)', [
      id,
      c.komponen,
      c.kriteria,
    ]);
  }
  return getToolById(id);
}

export async function deleteTool(id) {
  await ensureTables();
  const [result] = await pool.query('DELETE FROM tools WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

// ---- Tool codes ----
export async function getAllToolCodes() {
  await ensureTables();
  const [rows] = await pool.query('SELECT * FROM tool_codes ORDER BY parent_tool_id, kode');
  return rows.map((r) => ({
    id: r.id,
    kode: r.kode,
    nama: r.nama,
    parentToolId: r.parent_tool_id,
    merek: r.merek || undefined,
    model: r.model || undefined,
    serialNumber: r.serial_number || undefined,
    tahunPembelian: r.tahun_pembelian ?? undefined,
    kondisi: r.kondisi,
    lokasiSimpan: r.lokasi_simpan || undefined,
  }));
}

export async function getToolCodesByParentId(parentToolId) {
  await ensureTables();
  const [rows] = await pool.query('SELECT * FROM tool_codes WHERE parent_tool_id = ? ORDER BY kode', [parentToolId]);
  return rows.map((r) => ({
    id: r.id,
    kode: r.kode,
    nama: r.nama,
    parentToolId: r.parent_tool_id,
    merek: r.merek || undefined,
    model: r.model || undefined,
    serialNumber: r.serial_number || undefined,
    tahunPembelian: r.tahun_pembelian ?? undefined,
    kondisi: r.kondisi,
    lokasiSimpan: r.lokasi_simpan || undefined,
  }));
}

export async function getCategories() {
  await ensureTables();
  const [rows] = await pool.query('SELECT DISTINCT kategori FROM tools ORDER BY kategori');
  return rows.map((r) => r.kategori);
}

/** Jalankan migrasi: buat tabel + seed data (jika masih kosong). Panggil dari npm run migrate. */
export async function runMigrations() {
  await ensureTables();
}

export default pool;
