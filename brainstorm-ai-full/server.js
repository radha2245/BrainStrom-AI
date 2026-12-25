import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';

function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const raw of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

function loadSupabaseConfig() {
  let url = process.env.SUPABASE_URL || '';
  let anonKey = process.env.SUPABASE_ANON_KEY || '';
  if (!url || !anonKey) {
    try {
      const cfg = fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8');
      const u = cfg.match(/url\s*:\s*["']([^"']*)["']/);
      const k = cfg.match(/anonKey\s*:\s*["']([^"']*)["']/);
      if (!url && u) url = u[1];
      if (!anonKey && k) anonKey = k[1];
    } catch {}
  }
  return { url: url.replace(/\/+$/, ''), anonKey };
}

loadEnv();
const SB = loadSupabaseConfig();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const PUBLIC_FILES = new Set(['index.html', 'config.js', 'supabase.js']);

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function cleanJsonText(text) {
  let t = (text || '').trim();
  t = t.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  if (!t.startsWith('{') && !t.startsWith('[')) {
    const startObj = t.indexOf('{');
    const endObj = t.lastIndexOf('}');
    if (startObj !== -1 && endObj > startObj) {
      t = t.slice(startObj, endObj + 1);
    }
  }
  return t;
}

async function verifyUser(authHeader) {
  if (!SB.url || !SB.anonKey) return { ok: true, user: null };
  const token = (authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return { ok: false, error: 'Sign in first' };
  try {
    const r = await fetch(`${SB.url}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: SB.anonKey },
    });
    if (!r.ok) return { ok: false, error: 'Sign in first' };
    return { ok: true, user: await r.json() };
  } catch {
    return { ok: false, error: 'Could not verify session' };
  }
}

async function callOpenRouter(prompt, json) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const primary = process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b:free';
  const models = [...new Set([primary, 'nvidia/nemotron-3-ultra-550b-a55b:free', 'openrouter/free'])];

  const messages = [];
  if (json) {
    messages.push({
      role: 'system',
      content: 'Reply ONLY with valid JSON. No markdown code fences, no commentary.',
    });
  }
  messages.push({ role: 'user', content: prompt });

  let lastError = 'AI provider error';
  for (const model of models) {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': `http://${HOST}:${PORT}`,
        'X-Title': 'BrainStorm AI',
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 8000,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
    if (!r.ok) {
      const body = await r.text();
      console.error(`OpenRouter (${model}) HTTP ${r.status}:`, body.slice(0, 300));
      lastError = `AI provider error (${r.status})`;
      continue;
    }
    const out = await r.json();
    const raw = out.choices?.[0]?.message?.content;
    if (typeof raw === 'string' && raw.trim()) {
      if (!json) return raw.trim();
      const text = cleanJsonText(raw);
      try {
        JSON.parse(text);
        return text;
      } catch {
        lastError = 'AI returned invalid JSON';
      }
    }
    console.error(`OpenRouter (${model}) returned empty or unusable content`);
  }
  throw new Error(lastError);
}

async function callGemini(prompt, json) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: json ? { responseMimeType: 'application/json' } : {},
      }),
    },
  );
  if (!r.ok) {
    console.error(`Gemini HTTP ${r.status}:`, (await r.text()).slice(0, 300));
    throw new Error(`AI provider error (${r.status})`);
  }
  const out = await r.json();
  const text = out.candidates?.[0]?.content?.parts?.map(p => p.text).join('') ?? '';
  return json ? cleanJsonText(text) : text.trim();
}

async function handleAI(req, res) {
  const auth = await verifyUser(req.headers.authorization);
  if (!auth.ok) return sendJson(res, 401, { error: auth.error });

  let rawBody = '';
  for await (const chunk of req) {
    rawBody += chunk;
    if (rawBody.length > 65000) return sendJson(res, 413, { error: 'Request too large' });
  }

  let body;
  try {
    body = JSON.parse(rawBody || '{}');
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON' });
  }

  const { prompt, json } = body;
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 30000) {
    return sendJson(res, 400, { error: 'Bad prompt' });
  }

  try {
    let text;
    if (process.env.OPENROUTER_API_KEY) {
      text = await callOpenRouter(prompt, !!json);
    } else if (process.env.GEMINI_API_KEY) {
      text = await callGemini(prompt, !!json);
    } else {
      return sendJson(res, 500, { error: 'No AI API key configured in .env' });
    }
    return sendJson(res, 200, { text });
  } catch (e) {
    return sendJson(res, 502, { error: e.message || 'AI provider error' });
  }
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/health' && req.method === 'GET') {
    const provider = process.env.OPENROUTER_API_KEY
      ? 'openrouter'
      : process.env.GEMINI_API_KEY
        ? 'gemini'
        : 'none';
    const model =
      provider === 'openrouter'
        ? process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b:free'
        : provider === 'gemini'
          ? process.env.GEMINI_MODEL || 'gemini-2.5-flash'
          : '';
    return sendJson(res, 200, { ok: true, supabase: !!SB.url, aiProvider: provider, aiModel: model });
  }

  if (urlPath === '/api/ai') {
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }
    if (req.method === 'POST') return handleAI(req, res);
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    return res.end('Method not allowed');
  }

  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  if (!PUBLIC_FILES.has(rel)) {
    res.writeHead(404);
    return res.end('Not found');
  }

  const filePath = path.join(ROOT, rel);
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    return res.end('Not found');
  }

  const ext = path.extname(rel);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  const provider = process.env.OPENROUTER_API_KEY
    ? `OpenRouter (${process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b:free'})`
    : process.env.GEMINI_API_KEY
      ? `Gemini (${process.env.GEMINI_MODEL || 'gemini-2.5-flash'})`
      : 'None (add key to .env)';
  console.log(`BrainStorm AI running at http://${HOST}:${PORT}`);
  console.log(`Supabase: ${SB.url || 'browser-only mode'}`);
  console.log(`AI Backend: ${provider}`);
});
