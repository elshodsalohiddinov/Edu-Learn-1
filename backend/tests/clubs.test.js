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

