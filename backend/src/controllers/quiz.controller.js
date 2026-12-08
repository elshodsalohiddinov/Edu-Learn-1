// Testlar (quiz). Asosiy qoidalar:
//  - to'g'ri javob (isCorrect) talabaga topshirishdan OLDIN hech qachon yuborilmaydi;
//  - vaqt va urinishlar soni SERVERDA hisoblanadi (brauzer soatiga ishonilmaydi);
//  - topshirgandan keyin ham to'g'ri javoblar faqat o'tganda yoki urinishlar tugaganda ko'rsatiladi
//    (aks holda keyingi urinishda "ko'chirib" o'tib ketish mumkin bo'lardi).
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/http');
const { canManage, findManageableCourse, findVisibleCourse, isEnrolled } = require('../services/courseAccess');
const { notifySafe } = require('../services/notify');
const { tryIssueCertificate } = require('../services/certificates');

const GRACE_MS = 60 * 1000; // tarmoq kechikishi uchun 1 daqiqa
const FULL = { questions: { orderBy: { orderIndex: 'asc' }, include: { options: { orderBy: { orderIndex: 'asc' } } } } };

const deadlineOf = (quiz, attempt) => (quiz.timeLimitMinutes ? new Date(attempt.startedAt.getTime() + quiz.timeLimitMinutes * 60000) : null);

function toManage(q) {
  return {
    id: q.id, courseId: q.courseId, title: q.title, description: q.description, passPercent: q.passPercent,
    maxAttempts: q.maxAttempts, timeLimitMinutes: q.timeLimitMinutes, isFinal: q.isFinal, isPublished: q.isPublished,
    createdAt: q.createdAt, updatedAt: q.updatedAt,
    questionCount: q.questions?.length ?? q._count?.questions ?? 0,
    attemptCount: q._count?.attempts,
    questions: q.questions?.map((x) => ({ id: x.id, text: x.text, options: x.options.map((o) => ({ id: o.id, text: o.text, isCorrect: o.isCorrect })) })),
  };
}

// Talaba uchun: savollar va variantlar, lekin isCorrect YO'Q
const toTake = (q) => q.questions.map((x) => ({ id: x.id, text: x.text, options: x.options.map((o) => ({ id: o.id, text: o.text })) }));

async function loadQuiz(quizId) {
  const quiz = await prisma.quiz.findUnique({ where: { id: quizId }, include: { course: true } });
  if (!quiz) throw ApiError.notFound('Test topilmadi');
  return quiz;
}

// Talaba testni ko'ra oladimi: kurs nashr qilingan, test nashr qilingan, talaba yozilgan
async function studentQuiz(user, quizId) {
  const quiz = await loadQuiz(quizId);
  if (quiz.course.status !== 'PUBLISHED' || !quiz.isPublished) throw ApiError.notFound('Test topilmadi');
  if (!(await isEnrolled(user.id, quiz.courseId))) throw ApiError.forbidden('Test faqat kursga yozilgan talabalar uchun');
  return quiz;
}

// Muddati o'tgan, topshirilmagan urinishlarni yopadi (0 ball) — urinish hisoblanadi
async function closeExpired(quiz, userId) {
  if (!quiz.timeLimitMinutes) return;
  const open = await prisma.quizAttempt.findMany({ where: { quizId: quiz.id, userId, submittedAt: null } });
  for (const a of open) {
    const dl = deadlineOf(quiz, a);
    if (dl && Date.now() > dl.getTime() + GRACE_MS) {
      const total = await prisma.quizQuestion.count({ where: { quizId: quiz.id } });
      await prisma.quizAttempt.update({ where: { id: a.id }, data: { submittedAt: dl, total, correct: 0, percent: 0, passed: false, answers: [] } });
    }
  }
}

function summary(quiz, attempts) {
  const done = attempts.filter((a) => a.submittedAt);
  const best = done.reduce((m, a) => Math.max(m, a.percent), 0);
  const passed = done.some((a) => a.passed);
  const used = attempts.length;
  return {
    attemptsUsed: used,
    attemptsLeft: quiz.maxAttempts === 0 ? null : Math.max(0, quiz.maxAttempts - used),
    bestPercent: done.length ? best : null,
    passed,
    openAttemptId: attempts.find((a) => !a.submittedAt)?.id ?? null,
  };
}

// GET /api/v1/courses/:courseId/quizzes
async function listForCourse(req, res) {
  const course = await findVisibleCourse(req.user, req.valid.params.courseId);
  if (canManage(req.user, course)) {
    const quizzes = await prisma.quiz.findMany({
      where: { courseId: course.id }, orderBy: { createdAt: 'asc' },
      include: { _count: { select: { questions: true, attempts: true } } },
    });
    return sendSuccess(res, quizzes.map(toManage), { meta: { canManage: true } });
  }
  if (req.user.role !== 'STUDENT' || !(await isEnrolled(req.user.id, course.id))) {
    throw ApiError.forbidden('Testlar faqat kursga yozilgan talabalar uchun');
  }
  const quizzes = await prisma.quiz.findMany({
    where: { courseId: course.id, isPublished: true }, orderBy: { createdAt: 'asc' },
    include: { _count: { select: { questions: true } }, attempts: { where: { userId: req.user.id }, orderBy: { startedAt: 'asc' } } },
  });
  for (const q of quizzes) await closeExpired(q, req.user.id);
  const fresh = await prisma.quizAttempt.findMany({ where: { userId: req.user.id, quizId: { in: quizzes.map((q) => q.id) } }, orderBy: { startedAt: 'asc' } });
  sendSuccess(res, quizzes.map((q) => ({
    id: q.id, title: q.title, description: q.description, passPercent: q.passPercent, maxAttempts: q.maxAttempts,
    timeLimitMinutes: q.timeLimitMinutes, isFinal: q.isFinal, questionCount: q._count.questions,
    ...summary(q, fresh.filter((a) => a.quizId === q.id)),
  })), { meta: { canManage: false } });
}

// GET /api/v1/students/me/quizzes — yozilgan kurslardagi barcha nashr qilingan testlar va holati
async function mine(req, res) {
  const quizzes = await prisma.quiz.findMany({
    where: { isPublished: true, course: { status: 'PUBLISHED', enrollments: { some: { studentId: req.user.id } } } },
    orderBy: [{ courseId: 'asc' }, { createdAt: 'asc' }],
    include: { course: { select: { id: true, title: true, slug: true } }, _count: { select: { questions: true } } },
  });
  for (const q of quizzes) await closeExpired(q, req.user.id);
  const attempts = await prisma.quizAttempt.findMany({ where: { userId: req.user.id, quizId: { in: quizzes.map((q) => q.id) } }, orderBy: { startedAt: 'asc' } });
  sendSuccess(res, quizzes.map((q) => ({
    id: q.id, title: q.title, description: q.description, passPercent: q.passPercent, maxAttempts: q.maxAttempts,
    timeLimitMinutes: q.timeLimitMinutes, isFinal: q.isFinal, questionCount: q._count.questions, course: q.course,
    ...summary(q, attempts.filter((a) => a.quizId === q.id)),
  })));
}

// GET /api/v1/teacher/quizzes — o'qituvchining barcha kurslaridagi testlar (admin — hammasi)
async function teacherList(req, res) {
  const where = req.user.role === 'SUPER_ADMIN' ? {} : { course: { teacherId: req.user.id } };
  const quizzes = await prisma.quiz.findMany({
    where, orderBy: { createdAt: 'desc' },
    include: { course: { select: { id: true, title: true } }, _count: { select: { questions: true, attempts: true } } },
  });
  sendSuccess(res, quizzes.map((q) => ({ ...toManage(q), course: q.course })));
}

// GET /api/v1/quizzes/:quizId/manage — tahrirlash uchun to'liq (to'g'ri javoblar bilan)
async function manageOne(req, res) {
  const quiz = await prisma.quiz.findUnique({ where: { id: req.valid.params.quizId }, include: { course: true, ...FULL, _count: { select: { attempts: true } } } });
  if (!quiz) throw ApiError.notFound('Test topilmadi');
  if (!canManage(req.user, quiz.course)) throw ApiError.forbidden('Faqat kurs muallifi yoki admin');
  sendSuccess(res, toManage(quiz));
}

const questionsData = (questions) => questions.map((q, i) => ({
  text: q.text, orderIndex: i,
  options: { create: q.options.map((o, j) => ({ text: o.text, isCorrect: o.isCorrect, orderIndex: j })) },
}));

const settings = (b) => ({
  title: b.title, description: b.description, passPercent: b.passPercent, maxAttempts: b.maxAttempts,
  timeLimitMinutes: b.timeLimitMinutes, isFinal: b.isFinal, isPublished: b.isPublished,
});

// POST /api/v1/courses/:courseId/quizzes
async function create(req, res) {
  const course = await findManageableCourse(req.user, req.valid.params.courseId);
  const b = req.valid.body;
  const quiz = await prisma.quiz.create({
    data: { courseId: course.id, ...settings(b), questions: { create: questionsData(b.questions) } },
    include: FULL,
  });
  sendSuccess(res, toManage(quiz), { status: 201 });
}

const normalize = (qs) => JSON.stringify(qs.map((q) => [q.text, q.options.map((o) => [o.text, o.isCorrect])]));

// PUT /api/v1/quizzes/:quizId — urinishlar bo'lsa, savollarni o'zgartirib bo'lmaydi (eski natijalar buzilmasin)
async function update(req, res) {
  const quiz = await prisma.quiz.findUnique({ where: { id: req.valid.params.quizId }, include: { course: true, ...FULL, _count: { select: { attempts: true } } } });
  if (!quiz) throw ApiError.notFound('Test topilmadi');
  if (!canManage(req.user, quiz.course)) throw ApiError.forbidden('Faqat kurs muallifi yoki admin');
  const b = req.valid.body;
  const changed = normalize(b.questions) !== normalize(quiz.questions);
  if (changed && quiz._count.attempts > 0) {
    throw new ApiError(409, "Bu testni talabalar topshirgan — savollarni o'zgartirib bo'lmaydi. Sozlamalarni o'zgartirishingiz yoki yangi test yaratishingiz mumkin.", undefined, 'QUIZ_HAS_ATTEMPTS');
  }
  const updated = await prisma.$transaction(async (tx) => {
    if (changed) {
      await tx.quizQuestion.deleteMany({ where: { quizId: quiz.id } });
      await tx.quiz.update({ where: { id: quiz.id }, data: { questions: { create: questionsData(b.questions) } } });
    }
    return tx.quiz.update({ where: { id: quiz.id }, data: settings(b), include: FULL });
  });
  sendSuccess(res, toManage(updated));
}

// DELETE /api/v1/quizzes/:quizId
async function remove(req, res) {
  const quiz = await loadQuiz(req.valid.params.quizId);
  if (!canManage(req.user, quiz.course)) throw ApiError.forbidden('Faqat kurs muallifi yoki admin');
  await prisma.quiz.delete({ where: { id: quiz.id } });
  res.status(204).end();
}

// POST /api/v1/quizzes/:quizId/start — ochiq urinish bo'lsa o'shani qaytaradi (sahifa yangilansa ham davom etadi)
async function start(req, res) {
  const quiz = await studentQuiz(req.user, req.valid.params.quizId);
  await closeExpired(quiz, req.user.id);
  const attempts = await prisma.quizAttempt.findMany({ where: { quizId: quiz.id, userId: req.user.id } });
  let attempt = attempts.find((a) => !a.submittedAt);
  if (!attempt) {
    if (attempts.some((a) => a.passed)) throw new ApiError(409, "Siz bu testdan allaqachon o'tgansiz", undefined, 'QUIZ_ALREADY_PASSED');
    if (quiz.maxAttempts > 0 && attempts.length >= quiz.maxAttempts) {
      throw new ApiError(409, 'Urinishlar soni tugagan', undefined, 'QUIZ_NO_ATTEMPTS');
    }
    attempt = await prisma.quizAttempt.create({ data: { quizId: quiz.id, userId: req.user.id } });
  }
  const full = await prisma.quiz.findUnique({ where: { id: quiz.id }, include: FULL });
  if (!full.questions.length) throw ApiError.badRequest("Testda savol yo'q");
  const deadline = deadlineOf(quiz, attempt);
  sendSuccess(res, {
    attemptId: attempt.id,
    startedAt: attempt.startedAt,
    deadline,
    serverNow: new Date(),
    quiz: { id: quiz.id, title: quiz.title, description: quiz.description, passPercent: quiz.passPercent, timeLimitMinutes: quiz.timeLimitMinutes, isFinal: quiz.isFinal },
    questions: toTake(full),
  });
}

// POST /api/v1/quizzes/:quizId/submit
async function submit(req, res) {
  const quiz = await studentQuiz(req.user, req.valid.params.quizId);
  const { attemptId, answers } = req.valid.body;
  const attempt = await prisma.quizAttempt.findUnique({ where: { id: attemptId } });
  // Boshqa talabaning urinishi yoki boshqa test — mavjud emasdek javob (IDOR)
  if (!attempt || attempt.userId !== req.user.id || attempt.quizId !== quiz.id) throw ApiError.notFound('Urinish topilmadi');
  if (attempt.submittedAt) throw new ApiError(409, 'Bu urinish allaqachon topshirilgan', undefined, 'ATTEMPT_SUBMITTED');

  const full = await prisma.quiz.findUnique({ where: { id: quiz.id }, include: FULL });
  const deadline = deadlineOf(quiz, attempt);
  const late = deadline && Date.now() > deadline.getTime() + GRACE_MS;

  // Har bir savolga bitta javob; boshqa testning savol/varianti hisobga olinmaydi
  const chosen = new Map();
  for (const a of answers) if (!chosen.has(a.questionId)) chosen.set(a.questionId, a.optionId);
  let correct = 0;
  const review = full.questions.map((q) => {
    const optionId = late ? null : (q.options.some((o) => o.id === chosen.get(q.id)) ? chosen.get(q.id) : null);
    const right = q.options.find((o) => o.isCorrect);
    if (optionId && optionId === right?.id) correct += 1;
    return { questionId: q.id, optionId, correctOptionId: right?.id ?? null };
  });
  const total = full.questions.length;
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const passed = percent >= quiz.passPercent;

  // Poyga holati: ikki parallel "topshirish" — faqat bittasi o'tadi
  const upd = await prisma.quizAttempt.updateMany({
    where: { id: attempt.id, submittedAt: null },
    data: { submittedAt: late ? deadline : new Date(), correct, total, percent, passed, answers: review.map(({ questionId, optionId }) => ({ questionId, optionId })) },
  });
  if (!upd.count) throw new ApiError(409, 'Bu urinish allaqachon topshirilgan', undefined, 'ATTEMPT_SUBMITTED');

  const used = await prisma.quizAttempt.count({ where: { quizId: quiz.id, userId: req.user.id } });
  const noAttemptsLeft = quiz.maxAttempts > 0 && used >= quiz.maxAttempts;
  const reveal = passed || noAttemptsLeft;

  await notifySafe([req.user.id], {
    type: 'QUIZ_GRADED',
    title: `Test natijasi: ${quiz.title} — ${percent}%`,
    body: passed ? "Tabriklaymiz, testdan o'tdingiz!" : `O'tish uchun ${quiz.passPercent}% kerak edi.`,
    link: `/student/quizzes/${quiz.id}`,
    dedupeKey: `quiz-graded:${attempt.id}`,
  });

  let certificate = null;
  if (passed && quiz.isFinal) certificate = await tryIssueCertificate(req.user.id, quiz.courseId);

  sendSuccess(res, {
    correct, total, percent, passed, late: Boolean(late), passPercent: quiz.passPercent,
    attemptsLeft: quiz.maxAttempts === 0 ? null : Math.max(0, quiz.maxAttempts - used),
    // To'g'ri javoblar faqat o'tganda yoki urinishlar tugaganda
    review: review.map((r) => ({ questionId: r.questionId, optionId: r.optionId, correct: r.optionId != null && r.optionId === r.correctOptionId, ...(reveal ? { correctOptionId: r.correctOptionId } : {}) })),
    certificate,
  });
}

module.exports = { mine, listForCourse, teacherList, manageOne, create, update, remove, start, submit, _internal: { GRACE_MS } };
