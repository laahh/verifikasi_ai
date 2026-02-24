import express from 'express';
import * as db from '../db.js';

const router = express.Router();

// GET /api/inspections - Daftar semua pemeriksaan (terbaru dulu)
router.get('/', async (req, res) => {
  try {
    const inspections = await db.getAllInspections();
    res.json(inspections);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal mengambil data pemeriksaan' });
  }
});

// POST /api/inspections - Simpan pemeriksaan baru ke database
router.post('/', async (req, res) => {
  try {
    const record = req.body;
    if (!record.toolId || !record.toolName || !record.inspectorId || !record.locationId || !record.results) {
      return res.status(400).json({ error: 'Data pemeriksaan tidak lengkap' });
    }
    if (!record.id) {
      record.id = `INS-${Date.now()}`;
    }
    await db.createInspection(record);
    res.status(201).json(record);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal menyimpan pemeriksaan' });
  }
});

// DELETE /api/inspections/:id - Hapus pemeriksaan dari database
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await db.deleteInspection(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Pemeriksaan tidak ditemukan' });
    }
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal menghapus pemeriksaan' });
  }
});

export default router;
