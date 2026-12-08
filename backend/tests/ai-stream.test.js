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

