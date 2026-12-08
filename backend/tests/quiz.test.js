// Testlar va sertifikatlar: to'g'ri javob oldindan sizmaydi, urinishlar/vaqt serverda, IDOR, sertifikat shartlari, PDF
const { API, guest, asStudent, asStudent2, asTeacher, asTeacher2 } = require('./helpers');
const prisma = require('../src/lib/prisma');

let course;
let quizId;
let finalQuizId;
const Q = (text, correct = 0) => ({ text, options: [0, 1, 2, 3].map((i) => ({ text: `${text} variant ${i + 1}`, isCorrect: i === correct })) });
const body = (extra = {}) => ({ title: 'Oraliq test', passPercent: 50, maxAttempts: 2, isPublished: true, questions: [Q('Birinchi savol', 1), Q('Ikkinchi savol', 2)], ...extra });

beforeAll(async () => {
  course = await prisma.course.findFirst({
    where: { status: 'PUBLISHED', teacher: { email: 'sardor@edulearn.uz' }, enrollments: { some: { student: { email: 'talaba@edulearn.uz' } } } },
    include: { lessons: { where: { isPublished: true } } },
  });
});

afterAll(async () => {
  const me = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
  await prisma.quiz.deleteMany({ where: { courseId: course.id, title: { in: ['Oraliq test', 'Yakuniy test', 'Vaqtli test'] } } });
  await prisma.certificate.deleteMany({ where: { userId: me.id, courseId: course.id } });
  await prisma.notification.deleteMany({ where: { userId: me.id, type: { in: ['QUIZ_GRADED', 'CERTIFICATE_ISSUED'] } } });
});

describe('Testlar (quiz)', () => {
  it('validatsiya: 4 ta variant, aynan bitta to\'g\'ri; talaba va begona o\'qituvchi yarata olmaydi', async () => {
    const t = await asTeacher();
    const bad = await t.post(`${API}/courses/${course.id}/quizzes`).send(body({ questions: [{ text: 'Savol?', options: [{ text: 'a', isCorrect: true }, { text: 'b', isCorrect: true }, { text: 'c', isCorrect: false }, { text: 'd', isCorrect: false }] }] }));
    expect(bad.status).toBe(422);
    expect((await (await asStudent()).post(`${API}/courses/${course.id}/quizzes`).send(body())).status).toBe(403);
    expect((await (await asTeacher2()).post(`${API}/courses/${course.id}/quizzes`).send(body())).status).toBe(403);
    const ok = await t.post(`${API}/courses/${course.id}/quizzes`).send(body());
    expect(ok.status).toBe(201);
    quizId = ok.body.data.id;
  });

  it('talaba ro\'yxati va start javobida isCorrect YO\'Q', async () => {
    const s = await asStudent();
    const list = await s.get(`${API}/courses/${course.id}/quizzes`);
    expect(list.status).toBe(200);
    expect(JSON.stringify(list.body)).not.toContain('isCorrect');
    const st = await s.post(`${API}/quizzes/${quizId}/start`);
    expect(st.status).toBe(200);
    expect(JSON.stringify(st.body)).not.toContain('isCorrect');
    expect(st.body.data.questions).toHaveLength(2);
    // Qayta start — o'sha ochiq urinish qaytadi (yangi urinish ochilmaydi)
    const again = await s.post(`${API}/quizzes/${quizId}/start`);
    expect(again.body.data.attemptId).toBe(st.body.data.attemptId);
  });

  it('yozilmagan talaba 403, mehmon 401, boshqa talabaning urinishini topshirib bo\'lmaydi', async () => {
    expect((await guest().post(`${API}/quizzes/${quizId}/start`)).status).toBe(401);
    const enrolled2 = await prisma.enrollment.findFirst({ where: { courseId: course.id, student: { email: 'sevara@edulearn.uz' } } });
    if (!enrolled2) expect((await (await asStudent2()).post(`${API}/quizzes/${quizId}/start`)).status).toBe(403);
    const me = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
    const open = await prisma.quizAttempt.findFirst({ where: { quizId, userId: me.id, submittedAt: null } });
    if (enrolled2) {
      const r = await (await asStudent2()).post(`${API}/quizzes/${quizId}/submit`).send({ attemptId: open.id, answers: [] });
      expect(r.status).toBe(404);
    }
  });

  it('noto\'g\'ri javob — o\'tmadi, to\'g\'ri javoblar ko\'rsatilmaydi (urinish qoldi); ikkinchi urinish — o\'tdi', async () => {
    const s = await asStudent();
    const st = await s.post(`${API}/quizzes/${quizId}/start`);
    const qs = st.body.data.questions;
    const wrong = await s.post(`${API}/quizzes/${quizId}/submit`).send({ attemptId: st.body.data.attemptId, answers: qs.map((q) => ({ questionId: q.id, optionId: q.options[3].id })) });
    expect(wrong.status).toBe(200);
    expect(wrong.body.data).toMatchObject({ correct: 0, total: 2, percent: 0, passed: false, attemptsLeft: 1 });
    expect(wrong.body.data.review[0].correctOptionId).toBeUndefined();
    // Takror topshirish — 409
    expect((await s.post(`${API}/quizzes/${quizId}/submit`).send({ attemptId: st.body.data.attemptId, answers: [] })).status).toBe(409);

    const full = await prisma.quiz.findUnique({ where: { id: quizId }, include: { questions: { include: { options: true } } } });
    const right = new Map(full.questions.map((q) => [q.id, q.options.find((o) => o.isCorrect).id]));
    const st2 = await s.post(`${API}/quizzes/${quizId}/start`);
    const ok = await s.post(`${API}/quizzes/${quizId}/submit`).send({ attemptId: st2.body.data.attemptId, answers: st2.body.data.questions.map((q) => ({ questionId: q.id, optionId: right.get(q.id) })) });
    expect(ok.body.data).toMatchObject({ correct: 2, percent: 100, passed: true });
    expect(ok.body.data.review[0].correctOptionId).toBeDefined();
    // O'tgandan keyin yangi urinish yo'q
    expect((await s.post(`${API}/quizzes/${quizId}/start`)).status).toBe(409);
  });

  it('urinishlar bo\'lgach savollarni o\'zgartirib bo\'lmaydi (409), sozlamalarni — mumkin', async () => {
    const t = await asTeacher();
    const r = await t.put(`${API}/quizzes/${quizId}`).send(body({ questions: [Q('Yangi savol')] }));
    expect(r.status).toBe(409);
    const cur = (await t.get(`${API}/quizzes/${quizId}/manage`)).body.data;
    const keep = cur.questions.map((q) => ({ text: q.text, options: q.options.map(({ text, isCorrect }) => ({ text, isCorrect })) }));
    const ok = await t.put(`${API}/quizzes/${quizId}`).send(body({ title: 'Oraliq test', passPercent: 60, questions: keep }));
    expect(ok.status).toBe(200);
    expect(ok.body.data.passPercent).toBe(60);
  });

  it('vaqt tugagach topshirilgan javob 0 ball', async () => {
    const t = await asTeacher();
    const q = await t.post(`${API}/courses/${course.id}/quizzes`).send(body({ title: 'Vaqtli test', timeLimitMinutes: 1 }));
    const s = await asStudent();
    const st = await s.post(`${API}/quizzes/${q.body.data.id}/start`);
    await prisma.quizAttempt.update({ where: { id: st.body.data.attemptId }, data: { startedAt: new Date(Date.now() - 5 * 60000) } });
    const full = await prisma.quiz.findUnique({ where: { id: q.body.data.id }, include: { questions: { include: { options: true } } } });
    const r = await s.post(`${API}/quizzes/${q.body.data.id}/submit`).send({ attemptId: st.body.data.attemptId, answers: full.questions.map((x) => ({ questionId: x.id, optionId: x.options.find((o) => o.isCorrect).id })) });
    expect(r.body.data).toMatchObject({ late: true, correct: 0, passed: false });
  });
});

describe('Sertifikatlar', () => {
  it('shartlar bajarilmagan — 422; holat to\'g\'ri ko\'rsatiladi', async () => {
    const t = await asTeacher();
    const f = await t.post(`${API}/courses/${course.id}/quizzes`).send(body({ title: 'Yakuniy test', isFinal: true, maxAttempts: 0 }));
    finalQuizId = f.body.data.id;
    const s = await asStudent();
    const st = await s.get(`${API}/courses/${course.id}/certificate`);
    expect(st.body.data.finalQuiz).toMatchObject({ required: true, passed: false });
    expect(st.body.data.eligible).toBe(false);
    const c = await s.post(`${API}/courses/${course.id}/certificate`);
    expect(c.status).toBe(422);
    expect(c.body.code).toBe('CERT_NOT_ELIGIBLE');
  });

  it('barcha darslar + yakuniy test — sertifikat avtomatik beriladi; PDF; ochiq tekshirish', async () => {
    const me = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
    for (const l of course.lessons) {
      await prisma.lessonProgress.upsert({ where: { studentId_lessonId: { studentId: me.id, lessonId: l.id } }, create: { studentId: me.id, lessonId: l.id }, update: {} });
    }
    const s = await asStudent();
    const full = await prisma.quiz.findUnique({ where: { id: finalQuizId }, include: { questions: { include: { options: true } } } });
    const st = await s.post(`${API}/quizzes/${finalQuizId}/start`);
    const r = await s.post(`${API}/quizzes/${finalQuizId}/submit`).send({ attemptId: st.body.data.attemptId, answers: full.questions.map((x) => ({ questionId: x.id, optionId: x.options.find((o) => o.isCorrect).id })) });
    expect(r.body.data.passed).toBe(true);
    const cert = r.body.data.certificate;
    expect(cert.code).toMatch(/^EL-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    // Qayta so'rash — o'sha sertifikat
    const again = await s.post(`${API}/courses/${course.id}/certificate`);
    expect(again.body.data.code).toBe(cert.code);

    const pdf = await s.get(`${API}/certificates/${cert.code}/pdf`).buffer(true).parse((res, cb) => { const ch = []; res.on('data', (d) => ch.push(d)); res.on('end', () => cb(null, Buffer.concat(ch))); });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.body.subarray(0, 5).toString()).toBe('%PDF-');

    // Begona foydalanuvchi PDF ni ololmaydi; ochiq tekshirish emailni oshkor qilmaydi
    expect((await (await asStudent2()).get(`${API}/certificates/${cert.code}/pdf`)).status).toBe(404);
    const v = await guest().get(`${API}/certificates/verify/${cert.code.toLowerCase()}`);
    expect(v.status).toBe(200);
    expect(v.body.data.valid).toBe(true);
    expect(JSON.stringify(v.body)).not.toMatch(/@/);
    expect((await guest().get(`${API}/certificates/verify/EL-AAAA-BBBB-CCCC`)).status).toBe(404);
    expect((await guest().get(`${API}/certificates/verify/<script>`)).status).toBe(404);
    const notes = await prisma.notification.findMany({ where: { userId: me.id, type: 'CERTIFICATE_ISSUED' } });
    expect(notes.length).toBe(1);
  });
});
