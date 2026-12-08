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

