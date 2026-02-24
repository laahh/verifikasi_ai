import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import inspectionsRouter from './routes/inspections.js';
import masterRouter from './routes/master.js';
import aiRouter from './routes/ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

// CORS: production pakai domain beemo2.com; development allow all
const allowedOrigins = process.env.ALLOWED_ORIGIN
  ? process.env.ALLOWED_ORIGIN.split(',').map(s => s.trim())
  : (process.env.NODE_ENV === 'production'
      ? ['https://beemo2.com', 'https://www.beemo2.com']
      : true);
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '20mb' })); // Foto base64 bisa besar

app.use('/api/inspections', inspectionsRouter);
app.use('/api/ai', aiRouter);
app.use('/api', masterRouter);

app.get('/api/health', (req, res) => {
  res.json({ ok: true, message: 'Backend Foto AI Verifikasi' });
});

// Serve frontend build (satu deployment: FE + BE)
const frontendDir = path.join(__dirname, '..', 'app', 'dist');
app.use(express.static(frontendDir));
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Backend berjalan di http://localhost:${PORT}`);
});
