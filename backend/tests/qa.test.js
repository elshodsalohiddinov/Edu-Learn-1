// Savol-javob: rollar, egalik (IDOR), tahrirlash qoidalari, moderatsiya, bildirishnoma
const { API, guest, asStudent, asStudent2, asTeacher, asTeacher2, asAdmin } = require('./helpers');
const prisma = require('../src/lib/prisma');

let lesson;     // Sardorning kursidagi dars; talaba (talaba@) yozilgan
let otherLesson; // talaba yozilmagan kursdagi dars
let questionId;

beforeAll(async () => {
  const course = await prisma.course.findFirst({
    where: { status: 'PUBLISHED', teacher: { email: 'sardor@edulearn.uz' }, enrollments: { some: { student: { email: 'talaba@edulearn.uz' } } } },
    include: { lessons: { where: { isPublished: true }, take: 1 } },
  });
  lesson = course.lessons[0];
  const other = await prisma.course.findFirst({
    where: { status: 'PUBLISHED', enrollments: { none: { student: { email: 'talaba@edulearn.uz' } } } },
    include: { lessons: { where: { isPublished: true }, take: 1 } },
  });
  otherLesson = other.lessons[0];
});

describe('Savol-javob', () => {
  it('mehmon 401, yozilmagan kursda 403', async () => {
    expect((await guest().get(`${API}/lessons/${lesson.id}/questions`)).status).toBe(401);
    const s = await asStudent();
    expect((await s.get(`${API}/lessons/${otherLesson.id}/questions`)).status).toBe(403);
    expect((await s.post(`${API}/lessons/${otherLesson.id}/questions`).send({ text: 'Bu savol yozilmagan kursga' })).status).toBe(403);
  });

  it('juda qisqa/uzun matn 422; HTML matn sifatida saqlanadi', async () => {
    const s = await asStudent();
    expect((await s.post(`${API}/lessons/${lesson.id}/questions`).send({ text: 'qisqa' })).status).toBe(422);
    expect((await s.post(`${API}/lessons/${lesson.id}/questions`).send({ text: 'a'.repeat(2001) })).status).toBe(422);
    const r = await s.post(`${API}/lessons/${lesson.id}/questions`).send({ text: '<script>alert(1)</script> Bu nima degani?' });
    expect(r.status).toBe(201);
    expect(r.body.data.text).toBe('<script>alert(1)</script> Bu nima degani?'); // o'zgarishsiz matn — frontend uni matn sifatida chiqaradi
    expect(r.body.data).toMatchObject({ isMine: true, canEdit: true, answerCount: 0 });
    questionId = r.body.data.id;
  });

  it('o\'qituvchiga bildirishnoma boradi', async () => {
    const teacher = await prisma.user.findUnique({ where: { email: 'sardor@edulearn.uz' } });
    expect(await prisma.notification.count({ where: { userId: teacher.id, type: 'NEW_QUESTION', dedupeKey: `question:${questionId}` } })).toBe(1);
  });

  it('o\'qituvchi va talaba javob/savol huquqlari', async () => {
    const s = await asStudent();
    // Talaba javob yoza olmaydi
    expect((await s.post(`${API}/questions/${questionId}/answers`).send({ text: 'Talaba javobi urinishi' })).status).toBe(403);
    // Boshqa o'qituvchi (kurs egasi emas) — savol topilmaydi
    const t2 = await asTeacher2();
    expect((await t2.post(`${API}/questions/${questionId}/answers`).send({ text: 'Begona o\'qituvchi javobi' })).status).toBe(404);
    // Boshqa talaba begona savolni tahrirlay olmaydi
    const s2 = await asStudent2();
    expect((await s2.patch(`${API}/questions/${questionId}`).send({ text: 'Begona tahrir urinishi' })).status).toBe(404);
    // Egasi tahrirlaydi
    expect((await s.patch(`${API}/questions/${questionId}`).send({ text: 'Tahrirlangan savol matni' })).status).toBe(200);
    // Kurs o'qituvchisi javob beradi
    const t = await asTeacher();
    const a = await t.post(`${API}/questions/${questionId}/answers`).send({ text: 'Bu yerda funksiya qiymat qaytaradi.' });
    expect(a.status).toBe(201);
    expect(a.body.data.answerCount).toBe(1);
  });

  it('javobdan keyin talaba tahrirlay/o\'chira olmaydi; talabaga bildirishnoma', async () => {
    const s = await asStudent();
    expect((await s.patch(`${API}/questions/${questionId}`).send({ text: 'Javobdan keyin tahrir' })).status).toBe(422);
    expect((await s.delete(`${API}/questions/${questionId}`)).status).toBe(422);
    const me = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
    expect(await prisma.notification.count({ where: { userId: me.id, type: 'QUESTION_ANSWERED' } })).toBeGreaterThan(0);
  });

  it('moderatsiya: yashirilgan savol boshqa talabaga ko\'rinmaydi, egasiga ko\'rinadi', async () => {
    const t = await asTeacher();
    expect((await t.patch(`${API}/questions/${questionId}/status`).send({ status: 'HIDDEN' })).status).toBe(200);
    const s = await asStudent();
    const mine = (await s.get(`${API}/lessons/${lesson.id}/questions`)).body.data.find((q) => q.id === questionId);
    expect(mine.status).toBe('HIDDEN');
    // Talaba moderatsiya qila olmaydi
    expect((await s.patch(`${API}/questions/${questionId}/status`).send({ status: 'VISIBLE' })).status).toBe(403);
  });

  it('o\'qituvchi "Savol-javob" ro\'yxati faqat o\'z kurslari; admin o\'chira oladi', async () => {
    const t = await asTeacher();
    const inbox = await t.get(`${API}/teacher/questions?status=all`);
    expect(inbox.status).toBe(200);
    expect(inbox.body.data.some((q) => q.id === questionId)).toBe(true);
    const t2 = await asTeacher2();
    expect((await t2.get(`${API}/teacher/questions?status=all`)).body.data.some((q) => q.id === questionId)).toBe(false);
    const s = await asStudent();
    expect((await s.get(`${API}/teacher/questions`)).status).toBe(403);
    const admin = await asAdmin();
    expect((await admin.delete(`${API}/questions/${questionId}`)).status).toBe(204);
  });

  it('email tasdiqlanmagan talaba savol bera olmaydi', async () => {
    await prisma.user.update({ where: { email: 'talaba@edulearn.uz' }, data: { emailVerified: false } });
    try {
      const s = await asStudent();
      const r = await s.post(`${API}/lessons/${lesson.id}/questions`).send({ text: 'Tasdiqlanmagan email savoli' });
      expect(r.status).toBe(403);
      expect(r.body.code).toBe('EMAIL_NOT_VERIFIED');
    } finally {
      await prisma.user.update({ where: { email: 'talaba@edulearn.uz' }, data: { emailVerified: true } });
    }
  });
});
