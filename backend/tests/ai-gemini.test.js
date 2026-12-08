// AI ustoz — Google Gemini provayderi (soxta fetch; haqiqiy API chaqirilmaydi, kalit chiqmaydi).
const { API, guest } = require('./helpers');
const prisma = require('../src/lib/prisma');
const config = require('../src/config/env');
const gemini = require('../src/services/aiGemini');

const saved = { ...config.ai };
const calls = [];
const ok = (parts, modelVersion = 'gemini-test') => ({ ok: true, status: 200, json: async () => ({ modelVersion, candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP' }] }) });
const fail = (status, reason) => ({ ok: false, status, json: async () => ({ error: { status: reason, message: `xato ${status}`, details: [{ reason }] } }) });
const useFetch = (fn) => gemini._setFetch(async (url, init) => { const body = JSON.parse(init.body); calls.push({ url, headers: init.headers, body }); return fn(url, body); });

beforeEach(() => {
  calls.length = 0;
  gemini._resetThinking(); // limiti tugagan modellar ro'yxati testlar orasida o'tib qolmasin
  Object.assign(config.ai, { provider: 'gemini', apiKey: 'test-gemini-key', model: 'gemini-a', fallbackModels: ['gemini-b'] });
});
afterEach(() => { Object.assign(config.ai, saved); gemini._setFetch(null); });

