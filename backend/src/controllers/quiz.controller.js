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

