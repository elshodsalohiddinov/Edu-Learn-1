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

