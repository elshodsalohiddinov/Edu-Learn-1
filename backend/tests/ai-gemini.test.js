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

describe('AI ustoz — Gemini', () => {
  it('status provayderni ko\'rsatadi, kalitni emas', async () => {
    const r = await guest().get(`${API}/ai/status`);
    expect(r.body.data).toEqual({ configured: true, provider: 'Google Gemini' });
  });

  it('asboblar zanjiri: functionCall -> bazadan kurs -> functionResponse -> javob va karta', async () => {
    const course = await prisma.course.findFirst({ where: { status: 'PUBLISHED' }, orderBy: { id: 'asc' } });
    const word = course.title.split(/\s+/)[0];
    useFetch((url, body) => {
      if (calls.length === 1) return ok([{ functionCall: { id: 'c1', name: 'kurslarni_qidirish', args: { soz: word } }, thoughtSignature: 'sig' }]);
      const last = body.contents.at(-1).parts[0].functionResponse;
      expect(last).toMatchObject({ id: 'c1', name: 'kurslarni_qidirish' });
      const hit = last.response.kurslar.find((k) => k.slug === course.slug);
      return ok([{ text: `Tavsiya: [${course.title}](${hit.url})` }]);
    });
    const r = await guest().post(`${API}/ai/chat`).send({ message: `${word} o'rganmoqchiman` });
    expect(r.status).toBe(200);
    expect(r.body.data.reply).toContain(`/courses/${course.slug}`);
    expect(r.body.data.courses.map((c) => c.slug)).toContain(course.slug);
    // Kalit faqat sarlavhada, URL'da emas; model javobi (thoughtSignature bilan) o'zgarmasdan qaytarilgan
    expect(calls[0].url).not.toContain('test-gemini-key');
    expect(calls[0].headers['x-goog-api-key']).toBe('test-gemini-key');
    expect(calls[1].body.contents.at(-2).parts[0].thoughtSignature).toBe('sig');
    expect(calls[0].body.tools[0].functionDeclarations.map((d) => d.name)).toEqual(['kurslarni_qidirish', 'kurs_darslari', 'togaraklarni_qidirish', 'saytdan_qidirish', 'platforma_haqida', 'mening_kurslarim']);
    expect(JSON.stringify(calls[0].body.tools)).not.toContain('additionalProperties');
    expect(calls[0].body.contents[0].role).toBe('user');
  });

  it('model limiti tugasa (429) — keyingi model bilan javob beradi', async () => {
    useFetch((url) => (url.includes('gemini-a') ? fail(429, 'RESOURCE_EXHAUSTED') : ok([{ text: 'Zaxira modeldan javob' }], 'gemini-b')));
    const r = await guest().post(`${API}/ai/chat`).send({ message: 'salom' });
    expect(r.status).toBe(200);
    expect(r.body.data.reply).toBe('Zaxira modeldan javob');
    expect(r.body.data.model).toBe('gemini-b');
  });

  it('barcha modellar band — 429 AI_RATE_LIMITED; kalit yaroqsiz — 503 AI_KEY_INVALID (zaxiraga o\'tilmaydi)', async () => {
    useFetch(() => fail(429, 'RESOURCE_EXHAUSTED'));
    const busy = await guest().post(`${API}/ai/chat`).send({ message: 'salom' });
    expect(busy.status).toBe(429);
    expect(busy.body.code).toBe('AI_RATE_LIMITED');
    calls.length = 0;
    useFetch(() => fail(400, 'API_KEY_INVALID'));
    const bad = await guest().post(`${API}/ai/chat`).send({ message: 'salom' });
    expect(bad.status).toBe(503);
    expect(bad.body.code).toBe('AI_KEY_INVALID');
    expect(calls).toHaveLength(1);
    expect(JSON.stringify(bad.body)).not.toContain('test-gemini-key');
  });

  it('xavfsizlik filtri (SAFETY) — halol rad javobi', async () => {
    useFetch(() => ({ ok: true, status: 200, json: async () => ({ candidates: [{ finishReason: 'SAFETY' }] }) }));
    const r = await guest().post(`${API}/ai/chat`).send({ message: 'x' });
    expect(r.status).toBe(200);
    expect(r.body.data.reply).toMatch(/javob bera olmayman/);
  });
});
