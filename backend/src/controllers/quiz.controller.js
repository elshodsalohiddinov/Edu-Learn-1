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

