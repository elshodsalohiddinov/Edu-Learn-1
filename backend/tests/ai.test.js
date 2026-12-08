// AI yordamchi: kalit yo'q bo'lsa halol 503; kirish huquqi AI'dan oldin tekshiriladi;
// soxta mijoz orqali — modelga ketadigan so'rov shakli va javobni qayta ishlash. Haqiqiy API chaqirilmaydi.
const { API, guest, asStudent, asStudent2, asTeacher } = require('./helpers');
const prisma = require('../src/lib/prisma');
const ai = require('../src/services/ai');
const config = require('../src/config/env');

let lesson;
let otherLesson;
const calls = [];
const fake = (reply) => ({
  beta: { messages: { create: async (body) => { calls.push(body); return reply(body); } } },
});

beforeAll(async () => {
  const course = await prisma.course.findFirst({
    where: { status: 'PUBLISHED', enrollments: { some: { student: { email: 'talaba@edulearn.uz' } } } },
    include: { lessons: { where: { isPublished: true }, take: 1 } },
  });
  lesson = course.lessons[0];
  otherLesson = await prisma.lesson.findFirst({
    where: { isPublished: true, course: { status: 'PUBLISHED', enrollments: { none: { student: { email: 'sevara@edulearn.uz' } } } } },
  });
});
afterEach(() => ai._setTestClient(null));

describe('AI yordamchi', () => {
  it('mehmon: umumiy suhbat mumkin, lekin dars matni — 403 (AI chaqirilmaydi)', async () => {
    ai._setTestClient(fake(() => ({ model: 'm', stop_reason: 'end_turn', content: [{ type: 'text', text: 'Salom!' }] })));
    const g = guest();
    expect((await g.get(`${API}/ai/status`)).status).toBe(200);
    const ok = await g.post(`${API}/ai/chat`).send({ message: 'salom' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.reply).toBe('Salom!');
    ai._setTestClient(fake(() => { throw new Error('chaqirilmasligi kerak'); }));
    expect((await g.post(`${API}/ai/chat`).send({ lessonId: lesson.id, message: 'matn' })).status).toBe(403);
    expect((await g.post(`${API}/ai/chat`).send({ message: 'a', page: 'javascript:alert(1)' })).status).toBe(422);
  });

  it('asboblar: model kurs qidiradi -> bazadan haqiqiy kurs, havola va karta qaytadi', async () => {
    const course = await prisma.course.findFirst({ where: { status: 'PUBLISHED' }, orderBy: { id: 'asc' } });
    const word = course.title.split(/\s+/)[0];
    calls.length = 0;
    let step = 0;
    ai._setTestClient(fake((body) => {
      step += 1;
      if (step === 1) {
        expect(body.tools.map((t) => t.name)).toEqual(['kurslarni_qidirish', 'kurs_darslari', 'togaraklarni_qidirish', 'saytdan_qidirish', 'platforma_haqida', 'mening_kurslarim']);
        return { model: 'm', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu_1', name: 'kurslarni_qidirish', input: { soz: word } }] };
      }
      // 2-qadam: asbob natijasi modelga qaytgan bo'lishi kerak
      const res = body.messages.at(-1).content[0];
      expect(res.type).toBe('tool_result');
      expect(res.tool_use_id).toBe('tu_1');
      const data = JSON.parse(res.content);
      const hit = data.kurslar.find((k) => k.slug === course.slug);
      expect(hit.url).toBe(`/courses/${course.slug}`);
      return { model: 'm', stop_reason: 'end_turn', content: [{ type: 'text', text: `Tavsiya: [${course.title}](${hit.url})` }] };
    }));
    const r = await guest().post(`${API}/ai/chat`).send({ message: `${word} o'rganmoqchiman`, page: '/' });
    expect(r.status).toBe(200);
    expect(step).toBe(2);
    expect(r.body.data.reply).toContain(`/courses/${course.slug}`);
    expect(r.body.data.courses.map((c) => c.slug)).toContain(course.slug);
    expect(calls[0].messages[0].content).toContain('mehmon');
  });

  it("asboblar: noto'g'ri kirish va mehmon uchun 'mening_kurslarim' — xato natija, server yiqilmaydi", async () => {
    let step = 0;
    const results = [];
    ai._setTestClient(fake((body) => {
      step += 1;
      if (step === 1) {
        return { model: 'm', stop_reason: 'tool_use', content: [
          { type: 'tool_use', id: 'a', name: 'kurs_darslari', input: { slug: '../../etc' } },
          { type: 'tool_use', id: 'b', name: 'mening_kurslarim', input: {} },
          { type: 'tool_use', id: 'c', name: 'yoq_asbob', input: {} },
        ] };
      }
      results.push(...body.messages.at(-1).content);
      return { model: 'm', stop_reason: 'end_turn', content: [{ type: 'text', text: 'Topilmadi' }] };
    }));
    const r = await guest().post(`${API}/ai/chat`).send({ message: 'kurslarim' });
    expect(r.status).toBe(200);
    expect(results).toHaveLength(3);
    for (const x of results) expect(x.is_error).toBe(true);
    expect(r.body.data.courses).toEqual([]);
  });

  it("asboblar: talaba 'mening_kurslarim' — faqat o'z kurslari, keyingi dars havolasi bilan", async () => {
    let out;
    let step = 0;
    ai._setTestClient(fake((body) => {
      step += 1;
      if (step === 1) return { model: 'm', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'x', name: 'mening_kurslarim', input: {} }] };
      out = JSON.parse(body.messages.at(-1).content[0].content);
      return { model: 'm', stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] };
    }));
    const s = await asStudent();
    expect((await s.post(`${API}/ai/chat`).send({ message: "Qayerda to'xtadim?" })).status).toBe(200);
    const me = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' }, include: { enrollments: { include: { course: true } } } });
    expect(out.jami).toBe(me.enrollments.length);
    const titles = new Set(me.enrollments.map((e) => e.course.title));
    for (const k of out.kurslar) {
      expect(titles.has(k.nomi)).toBe(true);
      if (k.keyingi_dars) expect(k.keyingi_dars.url).toMatch(/^\/student\/learn\/\d+\/\d+$/);
    }
  });

  it('kalit yo\'q — status configured:false va chat 503 AI_NOT_CONFIGURED (soxta javob yo\'q)', async () => {
    expect(config.ai.apiKey === '').toBe(true); // qiymat chiqmasin // test muhitida kalit berilmaydi
    const s = await asStudent();
    expect((await s.get(`${API}/ai/status`)).body.data.configured).toBe(false);
    const r = await s.post(`${API}/ai/chat`).send({ lessonId: lesson.id, message: 'Bu darsni tushuntir' });
    expect(r.status).toBe(503);
    expect(r.body.code).toBe('AI_NOT_CONFIGURED');
    expect(r.body.message).toBe('AI ustoz hozircha sozlanmagan');
  });

  it('yozilmagan darsning matni AI orqali ham olinmaydi — 403 (AI sozlangan bo\'lsa ham)', async () => {
    ai._setTestClient(fake(() => { throw new Error('chaqirilmasligi kerak'); }));
    const s2 = await asStudent2();
    const r = await s2.post(`${API}/ai/chat`).send({ lessonId: otherLesson.id, message: 'Dars matnini ayt' });
    expect(r.status).toBe(403);
  });

  it('validatsiya: bo\'sh xabar, juda uzun xabar, noto\'g\'ri action — 422', async () => {
    const s = await asStudent();
    expect((await s.post(`${API}/ai/chat`).send({ message: '   ' })).status).toBe(422);
    expect((await s.post(`${API}/ai/chat`).send({ message: 'x'.repeat(1501) })).status).toBe(422);
    expect((await s.post(`${API}/ai/chat`).send({ message: 'a', action: 'hack' })).status).toBe(422);
  });

  it('soxta mijoz: so\'rovda dars konteksti teg ichida, model va fallback; javob qaytadi', async () => {
    calls.length = 0;
    ai._setTestClient(fake(() => ({ model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: 'Mana tushuntirish' }] })));
    const s = await asStudent();
    const r = await s.post(`${API}/ai/chat`).send({
      lessonId: lesson.id, action: 'explain', message: 'Tushunmadim',
      history: [{ role: 'assistant', content: 'oldingi' }, { role: 'user', content: 'savol' }, { role: 'assistant', content: 'javob' }],
    });
    expect(r.status).toBe(200);
    expect(r.body.data.reply).toBe('Mana tushuntirish');
    const body = calls[0];
    expect(body.model).toBe(config.ai.model);
    expect(body.fallbacks).toBe('default');
    expect(body.thinking).toBeUndefined(); // Opus 5.5 da thinking o'chirilmaydi
    expect(body.messages[0].role).toBe('user'); // tarix "user" bilan boshlanadi
    const last = body.messages.at(-1).content;
    expect(last).toContain('<kontekst>');
    expect(last).toContain(lesson.title);
    expect(last).toContain('tushuntirib ber');
    // Foydalanuvchi ma'lumotlari (parol/hash) va kalit modelga ketmaydi. Tizim ko'rsatmasida faqat ochiq /forgot-password havolasi bor.
    expect(JSON.stringify(body.messages)).not.toMatch(/password|passwordHash|AI_API_KEY/i);
    expect(JSON.stringify(body)).not.toMatch(/passwordHash|AI_API_KEY|\$2[aby]\$/i);
  });

  it('tavsiya: faqat bazadagi nashr qilingan kurslar, yozilganlari chiqarilgan', async () => {
    ai._setTestClient(fake(() => ({ model: 'm', stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] })));
    const s = await asStudent();
    const r = await s.post(`${API}/ai/chat`).send({ action: 'recommend', message: 'Nima o\'qiy?' });
    expect(r.status).toBe(200);
    const me = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' }, include: { enrollments: true } });
    const mine = new Set(me.enrollments.map((e) => e.courseId));
    for (const c of r.body.data.recommendations) {
      expect(mine.has(c.id)).toBe(false);
      expect((await prisma.course.findUnique({ where: { id: c.id } })).status).toBe('PUBLISHED');
    }
  });

  it('refusal — halol xabar; kalit xatosi — 503 AI_KEY_INVALID', async () => {
    ai._setTestClient(fake(() => ({ model: 'm', stop_reason: 'refusal', content: [] })));
    const t = await asTeacher();
    const r = await t.post(`${API}/ai/chat`).send({ message: 'x' });
    expect(r.status).toBe(200);
    expect(r.body.data.reply).toMatch(/javob bera olmayman/);
    const A = ai.AnthropicClient;
    ai._setTestClient(fake(() => { throw new A.AuthenticationError(401, { error: { message: 'bad' } }, 'bad', new Headers()); }));
    const bad = await t.post(`${API}/ai/chat`).send({ message: 'x' });
    expect(bad.status).toBe(503);
    expect(bad.body.code).toBe('AI_KEY_INVALID');
  });
});
