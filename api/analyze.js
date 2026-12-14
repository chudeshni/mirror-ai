// Vercel Serverless Function: POST /api/analyze  { imageBase64 }
// Старый адрес api-inference.huggingface.co отключён (410) — используем router.huggingface.co.
// Модель можно сменить переменной окружения HF_MODEL (Vercel → Settings → Environment Variables).
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { imageBase64 } = req.body || {};
    if (!imageBase64) return res.status(400).json({ error: 'No image' });
    if (!process.env.HF_TOKEN) return res.status(500).json({ error: 'HF_TOKEN is not set' });

    const buffer = Buffer.from(imageBase64.replace(/^data:image\/\w+;base64,/, ''), 'base64');
    const model = process.env.HF_MODEL || 'google/vit-base-patch16-224';

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    const response = await fetch(`https://router.huggingface.co/hf-inference/models/${model}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.HF_TOKEN}`, 'Content-Type': 'image/jpeg' },
      body: buffer,
      signal: ctrl.signal,
    });
    clearTimeout(timer);

    const text = await response.text();
    let result; try { result = JSON.parse(text); } catch { result = null; }
    if (!response.ok || !Array.isArray(result)) {
      return res.status(502).json({ error: `HF ${response.status}: ${(result && result.error) || text.slice(0, 200)}` });
    }
    return res.status(200).json({ predictions: result });
  } catch (error) {
    return res.status(500).json({ error: error.name === 'AbortError' ? 'Timeout' : error.message });
  }
}
