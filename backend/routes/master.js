import express from 'express';
import * as db from '../db.js';

const router = express.Router();

router.get('/inspectors', async (req, res) => {
  try {
    const list = await db.getAllInspectors();
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal mengambil data pemeriksa' });
  }
});

router.get('/locations', async (req, res) => {
  try {
    const list = await db.getAllLocations();
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal mengambil data lokasi' });
  }
});

router.get('/tools', async (req, res) => {
  try {
    const list = await db.getAllTools();
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal mengambil data alat' });
  }
});

router.get('/tools/:id', async (req, res) => {
  try {
    const tool = await db.getToolById(req.params.id);
    if (!tool) return res.status(404).json({ error: 'Alat tidak ditemukan' });
    res.json(tool);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal mengambil data alat' });
  }
});

router.post('/tools', async (req, res) => {
  try {
    const body = req.body;
    if (!body.nama || !body.kategori) {
      return res.status(400).json({ error: 'Nama dan kategori wajib diisi' });
    }
    if (!Array.isArray(body.checklist)) body.checklist = [];
    const tool = await db.createTool(body);
    res.status(201).json(tool);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal menambah alat' });
  }
});

router.put('/tools/:id', async (req, res) => {
  try {
    const body = req.body;
    if (!body.nama || !body.kategori) {
      return res.status(400).json({ error: 'Nama dan kategori wajib diisi' });
    }
    if (!Array.isArray(body.checklist)) body.checklist = [];
    const tool = await db.updateTool(req.params.id, body);
    if (!tool) return res.status(404).json({ error: 'Alat tidak ditemukan' });
    res.json(tool);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal mengubah alat' });
  }
});

router.delete('/tools/:id', async (req, res) => {
  try {
    const deleted = await db.deleteTool(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Alat tidak ditemukan' });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal menghapus alat' });
  }
});

router.get('/tool-codes', async (req, res) => {
  try {
    const parentToolId = req.query.parentToolId;
    const list = parentToolId
      ? await db.getToolCodesByParentId(parentToolId)
      : await db.getAllToolCodes();
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal mengambil data kode alat' });
  }
});

router.get('/categories', async (req, res) => {
  try {
    const list = await db.getCategories();
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal mengambil kategori' });
  }
});

export default router;
