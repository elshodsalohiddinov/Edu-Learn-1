// To'garaklar: katalog, ariza (mehmon/talaba), takror, joylar soni (bir vaqtdagi qabul), rollar, IDOR, audit.
const { API, guest, asStudent, asStudent2, asTeacher, asTeacher2, asAdmin } = require('./helpers');
const prisma = require('../src/lib/prisma');

let admin;
let teacher;
let pub; // nashr qilingan, capacity 2
let draft;
let closed;

const base = {
  shortDescription: "Bolalar uchun amaliy mashg'ulotlar to'plami",
  description: "Haftasiga ikki marta amaliy mashg'ulot. Har darsda kichik loyiha bajariladi va natija muhokama qilinadi.",
  mode: 'OFFLINE', status: 'PUBLISHED', enrollmentOpen: true,
};
const form = (over = {}) => ({ firstName: 'Ali', lastName: 'Valiyev', phone: '+998 90 123 45 67', consent: true, ...over });

beforeAll(async () => {
  admin = await asAdmin();
  teacher = await prisma.user.findUnique({ where: { email: 'sardor@edulearn.uz' } });
  const mk = async (body) => (await admin.post(`${API}/admin/clubs`).send({ ...base, ...body })).body.data;
  pub = await mk({ title: `Test robototexnika ${Date.now()}`, teacherId: teacher.id, capacity: 2, scheduleText: 'Dushanba 16:00' });
  draft = await mk({ title: `Test qoralama ${Date.now()}`, status: 'DRAFT' });
  closed = await mk({ title: `Test yopiq ${Date.now()}`, enrollmentOpen: false });
});

describe("To'garaklar — katalog", () => {
  it('mehmon faqat nashr qilinganlarni ko\'radi; qoralama sahifasi 404', async () => {
    const r = await guest().get(`${API}/clubs?limit=50`);
    expect(r.status).toBe(200);
    const slugs = r.body.data.map((c) => c.slug);
    expect(slugs).toContain(pub.slug);
    expect(slugs).not.toContain(draft.slug);
    const one = r.body.data.find((c) => c.slug === pub.slug);
    expect(one).toMatchObject({ enrollment: 'OPEN', seatsLeft: 2, capacity: 2, scheduleText: 'Dushanba 16:00' });
    expect(one.teacher.firstName).toBe(teacher.firstName);
    expect(JSON.stringify(r.body)).not.toMatch(/phone|email/);
    expect((await guest().get(`${API}/clubs/${draft.slug}`)).status).toBe(404);
    expect((await guest().get(`${API}/clubs/${pub.slug}`)).body.data.description).toContain('amaliy');
    expect((await admin.get(`${API}/clubs/${draft.slug}`)).status).toBe(200); // admin oldindan ko'radi
  });
});

describe("To'garaklar — ariza", () => {
  it('mehmon arizasi bazaga yoziladi, telefon normallashtiriladi', async () => {
    const r = await guest().post(`${API}/clubs/${pub.id}/applications`).send(form({ phone: '90 123 45 67', note: '  salom  ' }));
    expect(r.status).toBe(201);
    expect(r.body.data.code).toMatch(/^TG-[2-9A-HJ-NP-Z]{8}$/);
    expect(r.body.data.status).toBe('PENDING');
    const row = await prisma.clubApplication.findUnique({ where: { code: r.body.data.code } });
    expect(row).toMatchObject({ phone: '+998901234567', firstName: 'Ali', userId: null, note: 'salom' });
    expect(row.consentAt).toBeInstanceOf(Date);
  });

  it("validatsiya: noto'g'ri telefon, bo'sh ism, rozilik yo'q — 422 va o'zbekcha xabarlar", async () => {
    const r = await guest().post(`${API}/clubs/${pub.id}/applications`).send({ firstName: '', lastName: 'V', phone: '12345', consent: false });
    expect(r.status).toBe(422);
    const msg = Object.fromEntries(r.body.errors.map((e) => [e.field, e.message]));
    expect(msg.firstName).toBe('Ismni kiriting');
    expect(msg.lastName).toMatch(/kamida 2/);
    expect(msg.phone).toMatch(/Telefon raqami noto'g'ri/);
    expect(msg.consent).toBe('Rozilikni tasdiqlang');
    expect((await guest().post(`${API}/clubs/${pub.id}/applications`).send(form({ firstName: '<script>' }))).status).toBe(422);
  });

  it("takror: o'sha odam — 409; bitta telefon bilan boshqa farzand — 201", async () => {
    const dup = await guest().post(`${API}/clubs/${pub.id}/applications`).send(form({ firstName: 'ALI', phone: '+998901234567' }));
    expect(dup.status).toBe(409);
    const sibling = await guest().post(`${API}/clubs/${pub.id}/applications`).send(form({ firstName: 'Vali' }));
    expect(sibling.status).toBe(201);
  });

  it("honeypot, qoralama, yopiq qabul, o'qituvchi roli — rad etiladi", async () => {
    expect((await guest().post(`${API}/clubs/${pub.id}/applications`).send(form({ firstName: 'Bot', website: 'http://spam' }))).status).toBe(400);
    expect((await guest().post(`${API}/clubs/${draft.id}/applications`).send(form())).status).toBe(404);
    const c = await guest().post(`${API}/clubs/${closed.id}/applications`).send(form());
    expect(c.status).toBe(409);
    expect(c.body.message).toBe('Qabul yopilgan');
    expect((await (await asTeacher()).post(`${API}/clubs/${pub.id}/applications`).send(form({ firstName: 'Ustoz' }))).status).toBe(403);
  });

  it("talaba: ariza -> 'Arizalarim'; boshqa talaba ko'ra/bekor qila olmaydi; mehmon 401", async () => {
    const s = await asStudent();
    const r = await s.post(`${API}/clubs/${pub.id}/applications`).send(form({ firstName: 'Talaba', lastName: 'Bir' }));
    expect(r.status).toBe(201);
    const mine = await s.get(`${API}/my/club-applications`);
    expect(mine.body.data.map((a) => a.code)).toContain(r.body.data.code);
    expect((await s.get(`${API}/clubs/${pub.slug}`)).body.data.myApplication.code).toBe(r.body.data.code);
    // Takror (boshqa ism bilan ham) — bitta foydalanuvchi bitta faol ariza
    expect((await s.post(`${API}/clubs/${pub.id}/applications`).send(form({ firstName: 'Boshqa', phone: '+998911111111' }))).status).toBe(409);
    const s2 = await asStudent2();
    expect((await s2.get(`${API}/my/club-applications`)).body.data.map((a) => a.code)).not.toContain(r.body.data.code);
    expect((await s2.post(`${API}/my/club-applications/${r.body.data.id}/cancel`)).status).toBe(404);
    expect((await guest().get(`${API}/my/club-applications`)).status).toBe(401);
    const cancel = await s.post(`${API}/my/club-applications/${r.body.data.id}/cancel`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('CANCELLED');
    expect((await s.post(`${API}/my/club-applications/${r.body.data.id}/cancel`)).status).toBe(409);
  });
});

describe("To'garaklar — o'qituvchi va admin", () => {
  it("o'qituvchi faqat o'z to'garagi arizalarini ko'radi; boshqa o'qituvchi — bo'sh ro'yxat va 404", async () => {
    const t = await asTeacher();
    const list = await t.get(`${API}/teacher/club-applications?clubId=${pub.id}`);
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBeGreaterThan(0);
    expect(list.body.data[0].phone).toMatch(/^\+998/);
    expect((await t.get(`${API}/teacher/clubs`)).body.data.map((c) => c.id)).toContain(pub.id);
    const t2 = await asTeacher2();
    expect((await t2.get(`${API}/teacher/club-applications?clubId=${pub.id}`)).body.data).toEqual([]);
    expect((await t2.patch(`${API}/teacher/club-applications/${list.body.data[0].id}/status`).send({ status: 'APPROVED' })).status).toBe(404);
    expect((await t2.patch(`${API}/teacher/clubs/${pub.id}`).send({ scheduleText: 'x' })).status).toBe(404);
    expect((await t.get(`${API}/admin/club-applications`)).status).toBe(403);
    expect((await guest().get(`${API}/admin/club-applications`)).status).toBe(401);
  });

  it("joylar soni: 4 ta bir vaqtdagi qabul — faqat 2 tasi o'tadi, qolgani 409", async () => {
    const extra = [];
    for (const n of ['Aziz', 'Bekzod']) {
      // eslint-disable-next-line no-await-in-loop
      extra.push((await guest().post(`${API}/clubs/${pub.id}/applications`).send(form({ firstName: n, phone: '+998935550000' }))).body.data.id);
    }
    const pending = await prisma.clubApplication.findMany({ where: { clubId: pub.id, status: 'PENDING' }, select: { id: true } });
    expect(pending.length).toBeGreaterThanOrEqual(4);
    const res = await Promise.all(pending.slice(0, 4).map((p) => admin.patch(`${API}/admin/club-applications/${p.id}/status`).send({ status: 'APPROVED' })));
    expect(res.filter((r) => r.status === 200)).toHaveLength(2);
    expect(res.filter((r) => r.status === 409).every((r) => /Bo'sh joy qolmagan/.test(r.body.message))).toBe(true);
    expect(await prisma.clubApplication.count({ where: { clubId: pub.id, status: 'APPROVED' } })).toBe(2);
    const c = (await guest().get(`${API}/clubs/${pub.slug}`)).body.data;
    expect(c).toMatchObject({ enrollment: 'FULL', seatsLeft: 0 });
    expect((await guest().post(`${API}/clubs/${pub.id}/applications`).send(form({ firstName: 'Kechikkan' }))).status).toBe(409);
    expect(await prisma.adminAuditLog.count({ where: { action: 'CLUB_APP_APPROVED' } })).toBeGreaterThanOrEqual(2);
  });

  it("noto'g'ri holat o'tishi — 409; rad etish talabaga bildirishnoma beradi", async () => {
    const s2 = await asStudent2();
    const app = (await s2.post(`${API}/clubs/${closed.id}/applications`).send(form())).body; // yopiq
    expect(app.success).toBe(false);
    await admin.patch(`${API}/admin/clubs/${closed.id}`).send({ enrollmentOpen: true });
    const a = (await s2.post(`${API}/clubs/${closed.id}/applications`).send(form({ firstName: 'Sevara' }))).body.data;
    const rej = await admin.patch(`${API}/admin/club-applications/${a.id}/status`).send({ status: 'REJECTED', note: "Guruh to'ldi" });
    expect(rej.status).toBe(200);
    expect((await admin.patch(`${API}/admin/club-applications/${a.id}/status`).send({ status: 'APPROVED' })).status).toBe(409);
    const me = await prisma.user.findUnique({ where: { email: 'sevara@edulearn.uz' } });
    expect(await prisma.notification.count({ where: { userId: me.id, type: 'CLUB_APPLICATION_DECIDED' } })).toBeGreaterThan(0);
    expect((await s2.get(`${API}/my/club-applications`)).body.data.find((x) => x.id === a.id)).toMatchObject({ status: 'REJECTED', decisionNote: "Guruh to'ldi" });
  });

  it("admin: rahbar faqat o'qituvchi bo'ladi (422); arizasi bor to'garak o'chirilmaydi — arxivlanadi; statistika", async () => {
    const student = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
    const bad = await admin.patch(`${API}/admin/clubs/${pub.id}`).send({ teacherId: student.id });
    expect(bad.status).toBe(422);
    expect(bad.body.errors[0].field).toBe('teacherId');
    expect((await admin.patch(`${API}/admin/clubs/${pub.id}`).send({ capacity: 1 })).status).toBe(422); // 2 kishi qabul qilingan
    const del = await admin.delete(`${API}/admin/clubs/${pub.id}`);
    expect(del.body.data.archived).toBe(true);
    expect((await prisma.club.findUnique({ where: { id: pub.id } })).status).toBe('ARCHIVED');
    const delDraft = await admin.delete(`${API}/admin/clubs/${draft.id}`);
    expect(delDraft.body.data.archived).toBe(false);
    const st = await admin.get(`${API}/admin/clubs/statistics`);
    expect(st.status).toBe(200);
    expect(st.body.data.applications.APPROVED).toBeGreaterThanOrEqual(2);
    expect((await (await asStudent()).post(`${API}/admin/clubs`).send(base)).status).toBe(403);
  });
});

describe("To'garaklar — AI asbobi", () => {
  it("togaraklarni_qidirish: faqat nashr qilingan, shaxsiy ma'lumotsiz; javobda karta va /clubs havola", async () => {
    const ai = require('../src/services/ai');
    const pubClub = await (await asAdmin()).post(`${API}/admin/clubs`).send({ ...base, title: `AI test shaxmat ${Date.now()}` });
    const club = pubClub.body.data;
    await guest().post(`${API}/clubs/${club.id}/applications`).send(form({ firstName: 'Maxfiy', phone: '+998977777777' }));
    let toolOut;
    let step = 0;
    ai._setTestClient({ beta: { messages: { create: async (body) => {
      step += 1;
      if (step === 1) return { model: 'm', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'togaraklarni_qidirish', input: { soz: 'shaxmat' } }] };
      toolOut = body.messages.at(-1).content[0].content;
      return { model: 'm', stop_reason: 'end_turn', content: [{ type: 'text', text: `Mos: [${club.title}](/clubs/${club.slug})` }] };
    } } } });
    try {
      const r = await guest().post(`${API}/ai/chat`).send({ message: "Menga qaysi to'garak mos?", page: '/clubs' });
      expect(r.status).toBe(200);
      expect(r.body.data.clubs.map((c) => c.slug)).toContain(club.slug);
      const data = JSON.parse(toolOut);
      expect(data.togaraklar.map((t) => t.url)).toContain(`/clubs/${club.slug}`);
      expect(data.togaraklar.map((t) => t.slug)).not.toContain(draft.slug);
      expect(toolOut).not.toMatch(/998977777777|Maxfiy|phone|email/);
    } finally {
      ai._setTestClient(null);
    }
  });
});
