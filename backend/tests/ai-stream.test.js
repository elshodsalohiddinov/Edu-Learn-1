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

describe('AI ustoz — oqimli javob (SSE)', () => {
  it("javob bo'laklab keladi; tezkor sozlama (MINIMAL) yuboriladi; oxirida done bilan to'liq javob", async () => {
    useFetch(() => sse([{ parts: [{ text: 'Assalomu ' }] }, { parts: [{ text: 'alaykum! Bugun nima bilan yordam beray?' }], finish: 'STOP' }]));
    const r = await stream({ message: 'salom' });
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toMatch(/text\/event-stream/);
    expect(r.headers['content-encoding']).toBeUndefined(); // gzip oqimni ushlab qolmaydi
    const ev = events(r.body);
    expect(ev.filter((e) => e.t === 'delta').map((e) => e.v)).toEqual(['Assalomu ', 'alaykum! Bugun nima bilan yordam beray?']);
    expect(ev.at(-1)).toMatchObject({ t: 'done', data: { reply: 'Assalomu alaykum! Bugun nima bilan yordam beray?', courses: [], clubs: [] } });
    expect(calls[0].url).toContain(':streamGenerateContent?alt=sse');
    expect(calls[0].url).not.toContain('test-gemini-key');
    expect(calls[0].body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'MINIMAL' });
    expect(calls[0].body.generationConfig.temperature).toBeUndefined(); // Gemini 3 — standart temperature
  });

  it("asbob ishlatilsa 'tool' hodisasi, keyin bazadagi kurs kartasi bilan javob", async () => {
    const course = await prisma.course.findFirst({ where: { status: 'PUBLISHED' }, orderBy: { id: 'asc' } });
    const word = course.title.split(/\s+/)[0];
    useFetch((url, body) => {
      if (calls.length === 1) return sse([{ parts: [{ functionCall: { id: 'c1', name: 'kurslarni_qidirish', args: { soz: word } }, thoughtSignature: 'sig' }], finish: 'STOP' }]);
      const hit = body.contents.at(-1).parts[0].functionResponse.response.kurslar.find((k) => k.slug === course.slug);
      expect(body.contents.at(-2).parts[0].thoughtSignature).toBe('sig'); // model javobi o'zgarmasdan qaytarilgan
      return sse([{ parts: [{ text: `Mana mos kurs: [${course.title}](${hit.url})` }], finish: 'STOP' }]);
    });
    const ev = events((await stream({ message: `${word} o'rganmoqchiman` })).body);
    expect(ev.map((e) => e.t)).toEqual(['tool', 'delta', 'done']);
    expect(ev.at(-1).data.courses.map((c) => c.slug)).toContain(course.slug);
  });

  it("tushuntirish amalida chuqurroq o'ylaydi (LOW); model sozlamani qo'llamasa — usiz qayta so'raladi", async () => {
    useFetch(() => sse([{ parts: [{ text: 'Tushuntiraman' }], finish: 'STOP' }]));
    await stream({ action: 'explain', message: 'Shu darsni tushuntiring' });
    expect(calls[0].body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'LOW' });

    calls.length = 0;
    useFetch(() => (calls.length === 1 ? fail(400, 'INVALID_ARGUMENT', 'thinking_level is not supported for this model') : sse([{ parts: [{ text: 'OK' }], finish: 'STOP' }])));
    const ev = events((await stream({ message: 'salom' })).body);
    expect(ev.at(-1)).toMatchObject({ t: 'done', data: { reply: 'OK' } });
    expect(calls).toHaveLength(2);
    expect(calls[1].body.generationConfig.thinkingConfig).toBeUndefined();
  });

  it("barcha modellar band — oqim ichida tushunarli xato (AI_RATE_LIMITED), kalit chiqmaydi", async () => {
    useFetch(() => fail(429, 'RESOURCE_EXHAUSTED'));
    const r = await stream({ message: 'salom' });
    const ev = events(r.body);
    expect(ev).toEqual([expect.objectContaining({ t: 'error', status: 429, code: 'AI_RATE_LIMITED' })]);
    expect(calls.map((c) => c.url.split('/').pop().split(':')[0])).toEqual(['gemini-3.5-flash', 'gemini-3.1-flash-lite']);
    expect(r.body).not.toContain('test-gemini-key');
  });

  it("kunlik limiti tugagan model (429 + retryDelay) keyingi xabarlarda chetlab o'tiladi — bekor kutish yo'q", async () => {
    const quota = { ok: false, status: 429, json: async () => ({ error: { status: 'RESOURCE_EXHAUSTED', message: 'per day limit', details: [{ reason: 'RATE_LIMIT_EXCEEDED' }, { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '66097s' }] } }) };
    useFetch((url) => (url.includes('gemini-3.5-flash') ? quota : sse([{ parts: [{ text: 'Zaxiradan' }], finish: 'STOP' }])));
    await stream({ message: 'salom' });
    expect(calls.map((c) => c.url.split('/').pop().split(':')[0])).toEqual(['gemini-3.5-flash', 'gemini-3.1-flash-lite']);
    calls.length = 0;
    const ev = events((await stream({ message: 'yana salom' })).body);
    expect(ev.at(-1)).toMatchObject({ t: 'done', data: { reply: 'Zaxiradan' } });
    expect(calls.map((c) => c.url.split('/').pop().split(':')[0])).toEqual(['gemini-3.1-flash-lite']); // tugagan model so'ralmadi
  });

  it("asosiy model javob boshlamay osilib qolsa — kutmasdan zaxiraga o'tadi va 30 s chetlab o'tiladi", async () => {
    Object.assign(config.ai, { firstByteMs: 50 });
    // asosiy model: hech qachon javob bermaydi (faqat to'xtatilganda xato beradi)
    const hang = (init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    gemini._setFetch(async (url, init) => {
      calls.push({ url, body: JSON.parse(init.body) });
      return url.includes('gemini-3.5-flash') ? hang(init) : sse([{ parts: [{ text: 'Tez zaxira' }], finish: 'STOP' }]);
    });
    const t0 = Date.now();
    const ev = events((await stream({ message: 'salom' })).body);
    expect(ev.at(-1)).toMatchObject({ t: 'done', data: { reply: 'Tez zaxira' } });
    expect(Date.now() - t0).toBeLessThan(3000);
    calls.length = 0;
    await stream({ message: 'yana' });
    expect(calls.map((c) => c.url.split('/').pop().split(':')[0])).toEqual(['gemini-3.1-flash-lite']); // sekin model so'ralmadi
  });

  it("503 (band) model ham 30 s chetlab o'tiladi", async () => {
    useFetch((url) => (url.includes('gemini-3.5-flash') ? fail(503, 'UNAVAILABLE') : sse([{ parts: [{ text: 'OK' }], finish: 'STOP' }])));
    await stream({ message: 'salom' });
    calls.length = 0;
    await stream({ message: 'yana' });
    expect(calls.map((c) => c.url.split('/').pop().split(':')[0])).toEqual(['gemini-3.1-flash-lite']);
  });

  it("oqim boshlanishidan oldingi xatolar oddiy JSON: noto'g'ri so'rov 422, AI sozlanmagan 503", async () => {
    expect((await guest().post(`${API}/ai/chat/stream`).send({ message: '' })).status).toBe(422);
    Object.assign(config.ai, { apiKey: '' });
    const r = await guest().post(`${API}/ai/chat/stream`).send({ message: 'salom' });
    expect(r.status).toBe(503);
    expect(r.body.code).toBe('AI_NOT_CONFIGURED');
  });

  it("har xabarda AI ish doirasi beriladi: bazadagi kursli yo'nalishlar va nashr qilingan to'garaklar", async () => {
    aiTools._resetScope();
    const cats = await prisma.category.findMany({ where: { courses: { some: { status: 'PUBLISHED' } } }, select: { name: true, slug: true } });
    const empty = await prisma.category.findFirst({ where: { courses: { none: { status: 'PUBLISHED' } } } });
    const club = await prisma.club.findFirst({ where: { status: 'PUBLISHED' } });
    useFetch(() => sse([{ parts: [{ text: 'OK' }], finish: 'STOP' }]));
    await stream({ message: 'salom' });
    const text = calls[0].body.contents.at(-1).parts.map((p) => p.text || '').join('');
    const scope = text.match(/<yonalishlar>([\s\S]*?)<\/yonalishlar>/)?.[1];
    expect(scope).toBeTruthy();
    expect(cats.length).toBeGreaterThan(0);
    for (const c of cats) expect(scope).toContain(`${c.name} (`);
    for (const c of cats) expect(scope).toContain(`/courses?category=${c.slug}`); // yo'nalish havolasi — katalog filtri
    if (empty) expect(scope).not.toContain(`${empty.name} (`); // kursi yo'q kategoriya soha emas
    if (club) expect(scope).toContain(`${club.title} — /clubs/${club.slug}`);
  });

  it("saytdan_qidirish: bitta so'z bo'yicha kurs, to'garak, o'qituvchi — havolalari bilan; topilmasa izoh", async () => {
    // Test o'zi uchun nashr qilingan to'garak (boshqa test fayllariga bog'liq bo'lmasin; faqat test bazasida)
    const club = await prisma.club.upsert({
      where: { slug: 'ai-test-shaxmatchilar' },
      update: { status: 'PUBLISHED' },
      create: { slug: 'ai-test-shaxmatchilar', title: 'Shaxmatchilar klubi', shortDescription: 'Shaxmat mashg\'ulotlari', description: 'Shaxmat bo\'yicha haftalik mashg\'ulotlar', status: 'PUBLISHED' },
    });
    const word = 'Shaxmatchilar';
    const outs = [];
    useFetch((url, body) => {
      const last = body.contents.at(-1).parts[0];
      if (!last.functionResponse) return sse([{ parts: [{ functionCall: { id: 's1', name: 'saytdan_qidirish', args: { soz: /futbol/.test(last.text) ? 'futbolqwerty' : word } } }], finish: 'STOP' }]);
      outs.push(last.functionResponse.response);
      return sse([{ parts: [{ text: 'Men faqat EduLearn va undagi yo\'nalishlar bo\'yicha yordam bera olaman.' }], finish: 'STOP' }]);
    });
    await stream({ message: `${word} haqida gapirib bering` });
    const hit = outs[0];
    expect(hit.topildi).toBeGreaterThan(0);
    expect(hit.togaraklar.map((c) => c.url)).toContain(`/clubs/${club.slug}`);
    for (const c of hit.kurslar) expect(c.url).toMatch(/^\/courses\/[a-z0-9-]+$/);
    for (const t of hit.oqituvchilar) expect(Object.keys(t).every((k) => ['ism', 'url', 'haqida'].includes(k))).toBe(true);

    calls.length = 0;
    await stream({ message: 'futbol yangiliklari' });
    expect(outs[1]).toMatchObject({ topildi: 0, kurslar: [], togaraklar: [], oqituvchilar: [] });
    expect(outs[1].izoh).toMatch(/topilmadi/);
  });

  it("platforma_haqida asbobi: yo'nalishlar, o'qituvchi sahifalari, jami raqamlar — email/telefonsiz", async () => {
    let out = null;
    useFetch((url, body) => {
      if (calls.length === 1) return sse([{ parts: [{ functionCall: { id: 'p1', name: 'platforma_haqida', args: {} } }], finish: 'STOP' }]);
      out = body.contents.at(-1).parts[0].functionResponse.response;
      return sse([{ parts: [{ text: 'Platformada shunday yo\'nalishlar bor.' }], finish: 'STOP' }]);
    });
    const ev = events((await stream({ message: "Qanday yo'nalishlar va o'qituvchilar bor?" })).body);
    expect(ev.map((e) => e.t)).toEqual(['tool', 'delta', 'done']);
    expect(out.jami.kurslar).toBe(await prisma.course.count({ where: { status: 'PUBLISHED' } }));
    expect(out.yonalishlar.length).toBeGreaterThan(0);
    for (const y of out.yonalishlar) {
      expect(y.kurslar_soni).toBeGreaterThan(0);
      for (const k of y.kurslar) expect(k.url).toMatch(/^\/courses\/[a-z0-9-]+$/);
    }
    for (const t of out.oqituvchilar) {
      expect(t.url).toMatch(/^\/teachers\/\d+$/);
      expect(Object.keys(t).every((k) => ['ism', 'url', 'kurslari', 'haqida'].includes(k))).toBe(true); // email, telefon, rol yo'q
    }
  });

  it("oddiy /ai/chat ham tezkor sozlama bilan ishlaydi (oqimsiz)", async () => {
    useFetch(() => ok([{ text: 'Salom!' }]));
    const r = await guest().post(`${API}/ai/chat`).send({ message: 'salom', history: Array.from({ length: 12 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `x${i}` })) });
    expect(r.status).toBe(200);
    expect(r.body.data.reply).toBe('Salom!');
    expect(calls[0].url).toContain(':generateContent');
    expect(calls[0].body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'MINIMAL' });
  });
});

describe('AI ustoz — suhbat uslubi', () => {
  it("ko'rsatma: qabulxona xodimidek gaplashadi, kursni faqat kerak bo'lganda taklif qiladi, platforma faktlari bor", () => {
    expect(SYSTEM).toMatch(/qabulxona/);
    expect(SYSTEM).toMatch(/TAKLIF QILMA/);
    expect(SYSTEM).toMatch(/FAQAT odam o'zi so'rasa/);
    expect(SYSTEM).toMatch(/Kurslar bepul/);
    expect(SYSTEM).toMatch(/\(\/register\)/);
  });
  it("ish doirasi: faqat EduLearn va undagi yo'nalishlar; boshqa mavzular muloyim rad etiladi", () => {
    expect(SYSTEM).toMatch(/ISH DOIRASI/);
    expect(SYSTEM).toMatch(/FAQAT EduLearn doirasida/);
    expect(SYSTEM).toMatch(/RAD ET/);
    expect(SYSTEM).toMatch(/<yonalishlar>/);
    expect(SYSTEM).toMatch(/\(\/teachers\/id\)/);
    expect(SYSTEM).not.toMatch(/Ta'limdan uzoq mavzularda/); // eski "qisqa javob berib qo'y" qoidasi olib tashlangan
    // doiradan tashqari mavzu: avval saytdan qidiradi, keyin qaysi mavzularda savol berish mumkinligini havolalar bilan aytadi
    expect(SYSTEM).toMatch(/AVVAL saytdan_qidirish/);
    expect(SYSTEM).toMatch(/Mana bu mavzularda savol berishingiz mumkin/);
    expect(SYSTEM).toMatch(/\/courses\?category=/);
  });
  it("Gemini fikrlash sozlamasi modelga mos: 3.x — thinkingLevel, 2.5 flash — budget, eski model — yo'q", () => {
    expect(gemini.thinkingFor('gemini-3.5-flash', 'minimal')).toEqual({ thinkingLevel: 'MINIMAL' });
    expect(gemini.thinkingFor('gemini-2.5-flash', 'minimal')).toEqual({ thinkingBudget: 0 });
    expect(gemini.thinkingFor('gemini-1.5-pro', 'minimal')).toBeUndefined();
  });
});
