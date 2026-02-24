/**
 * Route AI: analisis foto untuk justifikasi P2H
 * Mendukung banyak provider: DeepSeek, Mistral, Gemini, Qwen, ZAI (Zhipu)
 * Mencoba provider berurutan sesuai AI_PROVIDER_ORDER; fallback jika gagal.
 */
import express from 'express';
import { GoogleGenAI } from '@google/genai';

const router = express.Router();

const env = (key, def = '') => (process.env[key] || def).trim();

// Konfigurasi provider (OpenAI-compatible = fetch; gemini = SDK)
const PROVIDERS = {
  deepseek: {
    key: env('DEEPSEEK_API_KEY'),
    baseUrl: 'https://api.deepseek.com/v1',
    model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
    type: 'openai',
  },
  mistral: {
    key: env('MISTRAL_API_KEY'),
    baseUrl: 'https://api.mistral.ai/v1',
    model: process.env.MISTRAL_MODEL || 'pixtral-12b-2409',
    type: 'openai',
  },
  gemini: {
    key: env('GEMINI_API_KEY'),
    type: 'gemini',
  },
  qwen: {
    key: env('QWEN_API_KEY'),
    baseUrl: env('QWEN_BASE_URL') || 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    model: env('QWEN_MODEL') || 'qwen-vl-max',
    type: 'openai',
  },
  zai: {
    key: env('ZAI_API_KEY'),
    baseUrl: env('ZAI_BASE_URL') || 'https://open.bigmodel.cn/api/paas/v4',
    model: env('ZAI_MODEL') || 'glm-4v',
    type: 'openai',
  },
};

/** Urutan coba provider (dari .env atau default) */
function getProviderOrder() {
  const order = env('AI_PROVIDER_ORDER');
  if (order) return order.split(',').map((p) => p.trim().toLowerCase()).filter(Boolean);
  return ['deepseek', 'mistral', 'gemini', 'qwen', 'zai'];
}

function getGeminiClient() {
  const key = env('GEMINI_API_KEY');
  if (!key) throw new Error('GEMINI_API_KEY tidak di-set');
  return new GoogleGenAI({ apiKey: key });
}

function parseBase64DataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return { data: dataUrl, mimeType: 'image/jpeg' };
  return { data: match[2].trim(), mimeType: (match[1] || 'image/jpeg').trim() };
}

/** Panggil API OpenAI-compatible (vision: image_url + text) */
async function callOpenAIVision(providerId, baseUrl, apiKey, model, dataUrl, prompt) {
  const url = `${baseUrl.replace(/\/$/, '')}/chat/completions`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: dataUrl } },
            { type: 'text', text: prompt },
          ],
        },
      ],
      max_tokens: 1024,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = json?.error?.message || json?.message || res.statusText;
    throw new Error(errMsg || `API error: ${res.status}`);
  }
  const text = json?.choices?.[0]?.message?.content?.trim() || '';
  return { text, providerId };
}

/** Panggil Gemini (inlineData + text) */
async function callGemini(base64Data, mimeType, prompt) {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType, data: base64Data } },
          { text: prompt },
        ],
      },
    ],
  });
  const text = response?.text?.trim() || '';
  return { text, providerId: 'gemini' };
}

router.post('/analyze-photo', async (req, res) => {
  try {
    const { imageBase64, toolName, komponen, kriteria } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'Gambar wajib. Kirim imageBase64 (data URL atau base64).' });
    }
    if (!toolName || !komponen || !kriteria) {
      return res.status(400).json({ error: 'toolName, komponen, dan kriteria wajib' });
    }

    const parsed = parseBase64DataUrl(imageBase64);
    const base64Data = parsed.data;
    const mimeType = parsed.mimeType || 'image/jpeg';

    if (!base64Data || typeof base64Data !== 'string' || base64Data.length < 100) {
      return res.status(400).json({
        error: 'Gambar tidak valid atau kosong. Pastikan file gambar diunggah dengan benar.',
      });
    }

    const systemPrompt = buildAnalysisPrompt(toolName, komponen, kriteria);
    const dataUrl = imageBase64.startsWith('data:') ? imageBase64 : `data:${mimeType};base64,${base64Data}`;
    const order = getProviderOrder();

    let text = '';
    let lastError = null;
    let usedProvider = null;

    for (const id of order) {
      const cfg = PROVIDERS[id];
      if (!cfg || !cfg.key) continue;

      try {
        if (cfg.type === 'gemini') {
          const out = await callGemini(base64Data, mimeType, systemPrompt);
          text = out.text;
          usedProvider = 'gemini';
        } else if (cfg.type === 'openai' && cfg.baseUrl && cfg.model) {
          const out = await callOpenAIVision(id, cfg.baseUrl, cfg.key, cfg.model, dataUrl, systemPrompt);
          text = out.text;
          usedProvider = id;
        }
        if (text) break;
      } catch (err) {
        lastError = err;
        console.warn(`Provider ${id} gagal:`, err.message);
        continue;
      }
    }

    if (!text) {
      const msg = lastError?.message || 'Semua provider gagal. Periksa API key di .env (DEEPSEEK, MISTRAL, GEMINI, QWEN, ZAI).';
      return res.status(502).json({ error: msg });
    }

    const { result, parseError } = parseAiJsonResponse(text);
    if (parseError) {
      return res.status(502).json(parseError);
    }

    const toolMatch = result.toolMatch === true;
    const conditionValid = result.conditionValid === true;
    const isValid = toolMatch && conditionValid;
    const confidence = Math.min(100, Math.max(0, Number(result.confidence) || 70));
    const detectedObjects = Array.isArray(result.detectedObjects) ? result.detectedObjects : [];

    let message = result.message || '';
    if (!message.trim()) {
      if (isValid) message = `Foto valid. Terdeteksi ${toolName}. Kondisi memenuhi kriteria: ${kriteria}.`;
      else {
        const parts = [];
        if (!toolMatch && result.toolMatchReason) parts.push(result.toolMatchReason);
        if (!conditionValid && result.conditionReason) parts.push(result.conditionReason);
        message = parts.length ? parts.join(' ') : `Perlu dicek: alat tidak sesuai atau kondisi tidak memenuhi kriteria (${kriteria}).`;
      }
    }

    res.json({
      isValid,
      confidence,
      detectedObjects,
      message: message.trim(),
      description: typeof result.description === 'string' ? result.description.trim() : undefined,
      toolMatch,
      toolMatchReason: typeof result.toolMatchReason === 'string' ? result.toolMatchReason.trim() : undefined,
      conditionValid,
      conditionReason: typeof result.conditionReason === 'string' ? result.conditionReason.trim() : undefined,
      analyzedAt: new Date().toISOString(),
      _provider: usedProvider,
    });
  } catch (err) {
    console.error('AI analyze-photo error:', err);
    let message = err.message || 'Gagal menganalisis foto';
    if (message.includes('429') || message.includes('quota') || message.includes('RESOURCE_EXHAUSTED')) {
      message = 'Kuota API habis. Coba provider lain dengan mengatur AI_PROVIDER_ORDER di .env (misal: deepseek,mistral,gemini,qwen,zai).';
    }
    res.status(500).json({ error: message });
  }
});

function buildAnalysisPrompt(toolName, komponen, kriteria) {
  return `Anda adalah asisten pemeriksaan alat (P2H). User memilih alat: "${toolName}". Komponen: "${komponen}". Kriteria: "${kriteria}".

PENTING - JENIS GAMBAR YANG TIDAK DITERIMA (wajib toolMatch = false dan conditionValid = false):
- Screenshot (gambar tangkapan layar), layar monitor, atau antarmuka aplikasi
- Dokumen, teks, kode program, log, atau tulisan di layar
- Gambar tidak jelas, blur, atau tidak menampilkan objek alat fisik
- Gambar yang jelas-jelas BUKAN foto alat kerja fisik (bukan foto asli alat)

Yang DITERIMA hanya: foto asli alat "${toolName}" yang terlihat jelas (benda fisik di dunia nyata).

Lakukan langkah berikut dan jawab HANYA dengan JSON valid (tanpa markdown, tanpa teks di luar JSON):

1. CEK JENIS GAMBAR: Apakah ini foto alat fisik yang jelas, atau screenshot/dokumen/layar/gambar tidak sesuai?
   - Jika yang terlihat: screenshot, layar monitor, teks/dokumen, kode, UI aplikasi, atau gambar tidak jelas → toolMatch = false, conditionValid = false. Di description tulis jelas: "Gambar berupa screenshot/tangkapan layar" atau "Gambar menampilkan layar/dokumen/teks, bukan foto alat fisik."
   - Jika yang terlihat: foto alat fisik yang bisa diidentifikasi → lanjut ke langkah 2.

2. DESKRIPSI GAMBAR (field "description"): Jelaskan apa yang terlihat (Bahasa Indonesia). Jika screenshot/dokumen: sebut itu. Jika foto alat: sebut objek, bentuk, kondisi (retak/rusak/berkarat).

3. VERIFIKASI ALAT: Apakah objek utama dalam gambar adalah alat fisik "${toolName}"?
   - Jika gambar adalah screenshot/dokumen/layar/gambar tidak jelas: toolMatch = false, toolMatchReason = "Foto yang diunggah berupa screenshot/tangkapan layar atau bukan foto alat fisik. Silakan unggah foto asli alat ${toolName}."
   - Jika foto alat tapi BUKAN ${toolName}: toolMatch = false, toolMatchReason = "Foto menampilkan [sebut alat yang terlihat], bukan ${toolName}. Silakan unggah foto ${toolName}."
   - Jika foto alat dan sesuai ${toolName}: toolMatch = true, toolMatchReason = "Foto menampilkan ${toolName}."

4. KONDISI: Hanya jika gambar adalah foto alat fisik yang jelas, nilai conditionValid sesuai kriteria "${kriteria}". Jika gambar screenshot/tidak jelas: conditionValid = false, conditionReason = "Gambar bukan foto alat yang jelas, tidak dapat menilai kondisi fisik."

5. detectedObjects: objek yang benar-benar terdeteksi (jika screenshot: misal "layar", "teks", "antarmuka"; jangan tebakan "metal"/"handle" jika yang terlihat bukan alat).

6. confidence: 0-100. Jika screenshot/gambar tidak sesuai, confidence harus rendah (misal 20-50).

7. message: Ringkasan Bahasa Indonesia. Jika screenshot/tidak sesuai: "Foto yang diunggah bukan foto alat. Terdeteksi screenshot/tangkapan layar atau gambar tidak jelas. Silakan unggah foto asli ${toolName} yang terlihat jelas."

Format JSON:
{
  "description": "Deskripsi jujur apa yang terlihat (screenshot/layar/alat fisik/...)",
  "toolMatch": true atau false,
  "toolMatchReason": "Alasan jelas",
  "conditionValid": true atau false,
  "conditionReason": "Alasan kondisi",
  "detectedObjects": ["objek yang benar-benar terlihat"],
  "confidence": angka 0-100,
  "message": "Ringkasan untuk user (Bahasa Indonesia)"
}`;
}

function parseAiJsonResponse(text) {
  let jsonStr = text.trim();
  const codeBlock = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlock) jsonStr = codeBlock[1].trim();
  try {
    const result = JSON.parse(jsonStr);
    return { result, parseError: null };
  } catch {
    return {
      result: null,
      parseError: { error: 'Respons AI bukan JSON valid', raw: text.slice(0, 500) },
    };
  }
}

export default router;
