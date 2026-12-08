// Sharhlar (faqat yozilgan talaba, bitta sharh, moderatsiya, o'rtacha baho) va bildirishnomalar (faqat o'ziniki, hooklar)
const { API, guest, asStudent, asStudent2, asTeacher, asTeacher2, asAdmin } = require('./helpers');
const prisma = require('../src/lib/prisma');

let course;
let me;
let teacher;

beforeAll(async () => {
  me = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
  teacher = await prisma.user.findUnique({ where: { email: 'sardor@edulearn.uz' } });
  course = await prisma.course.findFirst({ where: { status: 'PUBLISHED', teacherId: teacher.id, enrollments: { some: { studentId: me.id } } } });
});
afterAll(async () => {
  await prisma.courseReview.deleteMany({ where: { courseId: course.id, userId: me.id } });
  await prisma.lesson.deleteMany({ where: { courseId: course.id, title: 'Bildirishnoma uchun yangi dars' } });
});

describe('Sharhlar', () => {
  it('mehmon ko\'radi (bo\'sh bo\'lsa "Hali baho yo\'q" uchun average=null), yoza olmaydi', async () => {
    await prisma.courseReview.deleteMany({ where: { courseId: course.id } });
    const r = await guest().get(`${API}/courses/${course.id}/reviews`);
    expect(r.status).toBe(200);
    expect(r.body.meta.summary).toMatchObject({ average: null, count: 0 });
    expect((await guest().put(`${API}/courses/${course.id}/review`).send({ rating: 5 })).status).toBe(401);
  });

  it('yozilgan talaba baho qo\'yadi va yangilaydi (bitta sharh); yozilmagan — 403; o\'qituvchi — 403', async () => {
    const s = await asStudent();
    expect((await s.put(`${API}/courses/${course.id}/review`).send({ rating: 6 })).status).toBe(422);
    const a = await s.put(`${API}/courses/${course.id}/review`).send({ rating: 4, comment: 'Yaxshi kurs <script>' });
    expect(a.status).toBe(200);
    const b = await s.put(`${API}/courses/${course.id}/review`).send({ rating: 5, comment: 'Zo\'r' });
    expect(b.body.data.summary).toMatchObject({ average: 5, count: 1 });
    expect(await prisma.courseReview.count({ where: { courseId: course.id, userId: me.id } })).toBe(1);
    const other = await prisma.course.findFirst({ where: { status: 'PUBLISHED', enrollments: { none: { studentId: me.id } } } });
    expect((await s.put(`${API}/courses/${other.id}/review`).send({ rating: 3 })).status).toBe(403);
    expect((await (await asTeacher()).put(`${API}/courses/${course.id}/review`).send({ rating: 3 })).status).toBe(403);
  });

  it('katalog kartasi va kurs sahifasida o\'rtacha baho', async () => {
    const one = await guest().get(`${API}/courses/${course.slug}`);
    expect(one.body.data.rating).toMatchObject({ average: 5, count: 1 });
    const list = await guest().get(`${API}/courses`).query({ limit: 50 });
    const card = list.body.data.find((c) => c.id === course.id);
    if (card) expect(card.rating.count).toBe(1);
  });

  it('moderatsiya: begona o\'qituvchi 404, kurs egasi yashiradi — o\'rtachadan chiqadi', async () => {
    const rev = await prisma.courseReview.findFirst({ where: { courseId: course.id, userId: me.id } });
    expect((await (await asTeacher2()).patch(`${API}/reviews/${rev.id}/status`).send({ status: 'HIDDEN' })).status).toBe(404);
    expect((await (await asTeacher()).patch(`${API}/reviews/${rev.id}/status`).send({ status: 'HIDDEN' })).status).toBe(200);
    const g = await guest().get(`${API}/courses/${course.id}/reviews`);
    expect(g.body.data.some((x) => x.id === rev.id)).toBe(false);
    expect(g.body.meta.summary.count).toBe(0);
    // Talaba o'z sharhini (yashirin holatda ham) ko'radi
    const s = await (await asStudent()).get(`${API}/courses/${course.id}/reviews`);
    expect(s.body.meta.mine.status).toBe('HIDDEN');
    expect((await (await asStudent()).delete(`${API}/courses/${course.id}/review`)).status).toBe(204);
  });
});

describe('Bildirishnomalar', () => {
  it('dars nashr qilinganda yozilgan talabalarga NEW_LESSON — bir marta', async () => {
    const t = await asTeacher();
    const r = await t.post(`${API}/courses/${course.id}/lessons`).send({ title: 'Bildirishnoma uchun yangi dars', content: 'Matn '.repeat(10), durationMinutes: 5, isPublished: false });
    expect(r.status).toBe(201);
    const id = r.body.data.id;
    expect(await prisma.notification.count({ where: { userId: me.id, dedupeKey: `lesson-published:${id}` } })).toBe(0);
    await t.patch(`${API}/lessons/${id}`).send({ isPublished: true });
    await t.patch(`${API}/lessons/${id}`).send({ isPublished: false });
    await t.patch(`${API}/lessons/${id}`).send({ isPublished: true });
    expect(await prisma.notification.count({ where: { userId: me.id, dedupeKey: `lesson-published:${id}` } })).toBe(1);
  });

  it('ro\'yxat, o\'qilmaganlar soni, o\'qildi, hammasi o\'qildi; begonaniki — 404', async () => {
    const s = await asStudent();
    const c = await s.get(`${API}/notifications/unread-count`);
    expect(c.body.data.unread).toBeGreaterThan(0);
    const list = await s.get(`${API}/notifications`).query({ unread: 'true' });
    const n = list.body.data[0];
    expect((await (await asStudent2()).patch(`${API}/notifications/${n.id}/read`)).status).toBe(404);
    expect((await s.patch(`${API}/notifications/${n.id}/read`)).status).toBe(200);
    await s.post(`${API}/notifications/read-all`);
    expect((await s.get(`${API}/notifications/unread-count`)).body.data.unread).toBe(0);
    expect((await guest().get(`${API}/notifications`)).status).toBe(401);
  });

  it('yozilish — o\'qituvchiga ENROLLED; rol o\'zgarishi — ROLE_CHANGED', async () => {
    const s2 = await asStudent2();
    const s2user = await prisma.user.findUnique({ where: { email: 'sevara@edulearn.uz' } });
    const target = await prisma.course.findFirst({ where: { status: 'PUBLISHED', enrollments: { none: { studentId: s2user.id } } } });
    const e = await s2.post(`${API}/courses/${target.id}/enroll`);
    expect(e.status).toBe(201);
    expect(await prisma.notification.count({ where: { userId: target.teacherId, type: 'ENROLLED', dedupeKey: `enrolled:${e.body.data.id}` } })).toBe(1);
    await s2.delete(`${API}/courses/${target.id}/enroll`);

    const a = await asAdmin();
    const before = await prisma.notification.count({ where: { userId: s2user.id, type: 'ROLE_CHANGED' } });
    await a.patch(`${API}/admin/users/${s2user.id}/role`).send({ role: 'TEACHER' });
    await a.patch(`${API}/admin/users/${s2user.id}/role`).send({ role: 'STUDENT' });
    expect(await prisma.notification.count({ where: { userId: s2user.id, type: 'ROLE_CHANGED' } })).toBe(before + 2);
  });
});
