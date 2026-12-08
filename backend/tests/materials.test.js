// Dars materiallari: fayl turi tekshiruvi, ruxsatlar, yuklab olish
const fs = require('node:fs');
const path = require('node:path');
const { API, guest, asStudent, asStudent2, asTeacher, asTeacher2 } = require('./helpers');
const prisma = require('../src/lib/prisma');
const { UPLOAD_DIR } = require('../src/controllers/materials.controller');

let lesson;
const created = [];
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

beforeAll(async () => {
  const course = await prisma.course.findFirst({
    where: { status: 'PUBLISHED', teacher: { email: 'sardor@edulearn.uz' }, enrollments: { some: { student: { email: 'talaba@edulearn.uz' } } } },
    include: { lessons: { where: { isPublished: true }, take: 1 } },
  });
  lesson = course.lessons[0];
});

afterAll(async () => {
  const rows = await prisma.lessonMaterial.findMany({ where: { id: { in: created } } });
  for (const m of rows) if (m.storedName) fs.rmSync(path.join(UPLOAD_DIR, m.storedName), { force: true });
  await prisma.lessonMaterial.deleteMany({ where: { id: { in: created } } });
});

describe('Dars materiallari', () => {
  it('o\'qituvchi PDF yuklaydi; talaba ro\'yxatda ko\'radi va yuklab oladi (attachment)', async () => {
    const t = await asTeacher();
    const r = await t.post(`${API}/lessons/${lesson.id}/materials/file`).field('title', 'Konspekt').attach('file', PDF, { filename: 'konspekt.pdf', contentType: 'application/pdf' });
    expect(r.status).toBe(201);
    expect(r.body.data).toMatchObject({ kind: 'FILE', title: 'Konspekt', fileName: 'konspekt.pdf' });
    expect(r.body.data.storedName).toBeUndefined(); // diskdagi nom tashqariga chiqmaydi
    created.push(r.body.data.id);

    const s = await asStudent();
    const list = await s.get(`${API}/lessons/${lesson.id}/materials`);
    expect(list.body.data.some((m) => m.id === r.body.data.id)).toBe(true);
    expect(list.body.meta.canManage).toBe(false);
    const dl = await s.get(`${API}/materials/${r.body.data.id}/download`);
    expect(dl.status).toBe(200);
    expect(dl.headers['content-disposition']).toMatch(/attachment/);
  });

  it('soxta PDF (ichi matn), ruxsat etilmagan tur, kengaytma va MIME mos emas — 422', async () => {
    const t = await asTeacher();
    const fake = await t.post(`${API}/lessons/${lesson.id}/materials/file`).attach('file', Buffer.from('<script>alert(1)</script>'), { filename: 'x.pdf', contentType: 'application/pdf' });
    expect(fake.status).toBe(422);
    const exe = await t.post(`${API}/lessons/${lesson.id}/materials/file`).attach('file', Buffer.from('MZ....'), { filename: 'virus.exe', contentType: 'application/octet-stream' });
    expect(exe.status).toBe(422);
    const html = await t.post(`${API}/lessons/${lesson.id}/materials/file`).attach('file', Buffer.from('<h1>hi</h1>'), { filename: 'page.html', contentType: 'text/html' });
    expect(html.status).toBe(422);
    const mism = await t.post(`${API}/lessons/${lesson.id}/materials/file`).attach('file', PDF, { filename: 'a.pdf', contentType: 'image/png' });
    expect(mism.status).toBe(422);
  });

  it('havola: faqat https; javascript: rad etiladi', async () => {
    const t = await asTeacher();
    expect((await t.post(`${API}/lessons/${lesson.id}/materials/link`).send({ title: 'MDN', url: 'http://example.com' })).status).toBe(422);
    expect((await t.post(`${API}/lessons/${lesson.id}/materials/link`).send({ title: 'XSS', url: 'javascript:alert(1)' })).status).toBe(422);
    const ok = await t.post(`${API}/lessons/${lesson.id}/materials/link`).send({ title: 'MDN HTML', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML' });
    expect(ok.status).toBe(201);
    created.push(ok.body.data.id);
  });

  it('ruxsatlar: mehmon 401, yozilmagan talaba 403, begona o\'qituvchi 403, talaba qo\'sha olmaydi', async () => {
    const id = created[0];
    expect((await guest().get(`${API}/materials/${id}/download`)).status).toBe(401);
    const s2 = await asStudent2();
    const enrolled2 = await prisma.enrollment.findFirst({ where: { courseId: lesson.courseId, student: { email: 'sevara@edulearn.uz' } } });
    if (!enrolled2) expect((await s2.get(`${API}/materials/${id}/download`)).status).toBe(403);
    const t2 = await asTeacher2();
    expect((await t2.delete(`${API}/materials/${id}`)).status).toBe(403);
    const s = await asStudent();
    expect((await s.post(`${API}/lessons/${lesson.id}/materials/link`).send({ title: 'Talaba', url: 'https://example.com' })).status).toBe(403);
  });

  it('o\'qituvchi o\'chiradi — fayl diskdan ham o\'chadi', async () => {
    const id = created[0];
    const m = await prisma.lessonMaterial.findUnique({ where: { id } });
    const t = await asTeacher();
    expect((await t.delete(`${API}/materials/${id}`)).status).toBe(204);
    expect(fs.existsSync(path.join(UPLOAD_DIR, m.storedName))).toBe(false);
  });
});
