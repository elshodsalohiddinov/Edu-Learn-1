// AI ustoz — oqimli javob (/ai/chat/stream, SSE), tezlik sozlamasi (thinkingLevel) va yangi suhbat uslubi.
// Soxta fetch: haqiqiy Gemini API chaqirilmaydi, kalit hech qayerga chiqmaydi.
const { API, guest } = require('./helpers');
const prisma = require('../src/lib/prisma');
const config = require('../src/config/env');
const gemini = require('../src/services/aiGemini');
const aiTools = require('../src/services/aiTools');
const { SYSTEM } = require('../src/services/ai');

const saved = { ...config.ai };
const calls = [];
const enc = new TextEncoder();
// Gemini SSE formati: har bir bo'lak "data: {...}\r\n\r\n"
const sse = (chunks, modelVersion = 'gemini-3.5-flash') => ({
  ok: true,
  status: 200,
  body: (async function* body() {
    for (const c of chunks) yield enc.encode(`data: ${JSON.stringify({ modelVersion, candidates: [{ content: { role: 'model', parts: c.parts }, ...(c.finish ? { finishReason: c.finish } : {}) }] })}\r\n\r\n`);
  }()),
});
const fail = (status, reason, message = `xato ${status}`) => ({ ok: false, status, json: async () => ({ error: { status: reason, message, details: [{ reason }] } }) });
const ok = (parts) => ({ ok: true, status: 200, json: async () => ({ modelVersion: 'gemini-3.5-flash', candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP' }] }) });
const useFetch = (fn) => gemini._setFetch(async (url, init) => { const body = JSON.parse(init.body); calls.push({ url, body }); return fn(url, body); });

// SSE javobni matn sifatida yig'ib, hodisalarga ajratadi
const stream = (body) => guest().post(`${API}/ai/chat/stream`).send(body)
  .buffer(true).parse((res, cb) => { let d = ''; res.setEncoding('utf8'); res.on('data', (c) => { d += c; }); res.on('end', () => cb(null, d)); });
const events = (text) => text.split('\n\n').filter((b) => b.startsWith('data: ')).map((b) => JSON.parse(b.slice(6)));

beforeEach(() => {
  calls.length = 0;
  gemini._resetThinking();
  Object.assign(config.ai, { provider: 'gemini', apiKey: 'test-gemini-key', model: 'gemini-3.5-flash', fallbackModels: ['gemini-3.1-flash-lite'], thinkingLevel: 'minimal' });
});
afterEach(() => { Object.assign(config.ai, saved); gemini._setFetch(null); });

