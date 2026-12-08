// Dars bo'yicha savol-javob.
// Qoidalar (himoyada aytish uchun):
//  - Savolni faqat kursga yozilgan talaba beradi (emaili tasdiqlangan bo'lishi kerak — spamdan himoya).
//  - Javobni faqat shu kursning o'qituvchisi yoki super admin yozadi.
//  - Savol egasi savolini 15 daqiqa ichida va unga hali javob berilmagan bo'lsa tahrirlay/o'chira oladi.
//  - O'qituvchi o'z kursidagi, admin istalgan savol/javobni yashira oladi (moderatsiya).
//  - Boshqa kursning savoliga ID bo'yicha kirish (IDOR) — lessonAccess orqali 403/404.
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { sendSuccess, paginate, pageMeta } = require('../utils/http');
const { ROLES } = require('../utils/roles');
const { lessonAccess } = require('../services/lessonAccess');
const { canManage } = require('../services/courseAccess');
const { notifySafe } = require('../services/notify');

const EDIT_WINDOW_MS = 15 * 60 * 1000;
const AUTHOR = { select: { id: true, firstName: true, lastName: true, avatarUrl: true, role: true } };
const edited = (x) => x.updatedAt.getTime() - x.createdAt.getTime() > 1000;

function toAnswer(a, user, manager) {
  const mine = a.userId === user.id;
  return {
    id: a.id,
    text: a.text,
    status: a.status,
    createdAt: a.createdAt,
    edited: edited(a),
    author: a.user,
    isMine: mine,
    canEdit: mine,
    canDelete: mine || user.role === ROLES.SUPER_ADMIN,
    canModerate: manager,
  };
}

function toQuestion(q, user, manager) {
  const mine = q.userId === user.id;
  const answers = (q.answers || [])
    .filter((a) => manager || a.status === 'VISIBLE')
    .map((a) => toAnswer(a, user, manager));
  const fresh = Date.now() - q.createdAt.getTime() < EDIT_WINDOW_MS;
  return {
    id: q.id,
    lessonId: q.lessonId,
    text: q.text,
    status: q.status,
    createdAt: q.createdAt,
    edited: edited(q),
    author: q.user,
    isMine: mine,
    answerCount: answers.length,
    answers,
    canEdit: mine && fresh && answers.length === 0,
    canDelete: (mine && answers.length === 0) || user.role === ROLES.SUPER_ADMIN,
    canAnswer: manager,
    canModerate: manager,
    ...(q.lesson ? { lesson: { id: q.lesson.id, title: q.lesson.title, courseId: q.lesson.courseId, courseTitle: q.lesson.course?.title } } : {}),
  };
}

const INCLUDE = {
  user: AUTHOR,
  answers: { include: { user: AUTHOR }, orderBy: { createdAt: 'asc' } },
};

// GET /api/v1/lessons/:lessonId/questions?filter=all|mine|unanswered
async function list(req, res) {
  const { lessonId } = req.valid.params;
  const { filter, ...q } = req.valid.query;
  const { manager } = await lessonAccess(req.user, lessonId);

  const where = { lessonId };
  // Talaba: ko'rinadigan savollar + o'zining (yashirilgan bo'lsa ham — nima bo'lganini bilsin)
  if (!manager) where.OR = [{ status: 'VISIBLE' }, { userId: req.user.id }];
  if (filter === 'mine') where.userId = req.user.id;
  if (filter === 'unanswered') where.answers = { none: { status: 'VISIBLE' } };

  const page = paginate(q);
  const [total, rows] = await Promise.all([
    prisma.lessonQuestion.count({ where }),
    prisma.lessonQuestion.findMany({ where, include: INCLUDE, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: page.skip, take: page.take }),
  ]);
  sendSuccess(res, rows.map((r) => toQuestion(r, req.user, manager)), { meta: pageMeta(page, total) });
}

// POST /api/v1/lessons/:lessonId/questions
async function ask(req, res) {
  const { lessonId } = req.valid.params;
  if (req.user.role !== ROLES.STUDENT) throw ApiError.forbidden('Savolni kursga yozilgan talaba beradi');
  if (!req.user.emailVerified) throw new ApiError(403, 'Savol berish uchun avval emailingizni tasdiqlang', undefined, 'EMAIL_NOT_VERIFIED');
  const { lesson, course } = await lessonAccess(req.user, lessonId);

  const q = await prisma.lessonQuestion.create({
    data: { lessonId, userId: req.user.id, text: req.valid.body.text },
    include: INCLUDE,
  });
  await notifySafe([course.teacherId], {
    type: 'NEW_QUESTION',
    title: `Yangi savol: ${lesson.title}`,
    body: `${req.user.firstName} ${req.user.lastName}: ${q.text.slice(0, 200)}`,
    link: `/teacher/questions?focus=${q.id}`,
    dedupeKey: `question:${q.id}`,
  });
  sendSuccess(res, toQuestion(q, req.user, false), { status: 201 });
}

async function findQuestion(user, questionId) {
  const q = await prisma.lessonQuestion.findUnique({ where: { id: questionId }, include: { ...INCLUDE, lesson: { include: { course: true } } } });
  if (!q) throw ApiError.notFound('Savol topilmadi');
  const manager = canManage(user, q.lesson.course);
  // Boshqa kursning savoli: faqat egasi, kurs o'qituvchisi yoki admin ko'ra oladi
  if (!manager && q.userId !== user.id) throw ApiError.notFound('Savol topilmadi');
  return { q, manager };
}

// PATCH /api/v1/questions/:questionId — egasi, 15 daqiqa ichida, javob bo'lmasa
async function editQuestion(req, res) {
  const { q, manager } = await findQuestion(req.user, req.valid.params.questionId);
  if (q.userId !== req.user.id) throw ApiError.forbidden('Faqat o\'z savolingizni tahrirlay olasiz');
  if (q.answers.some((a) => a.status === 'VISIBLE')) throw ApiError.unprocessable('Javob berilgan savolni tahrirlab bo\'lmaydi');
  if (Date.now() - q.createdAt.getTime() > EDIT_WINDOW_MS) throw ApiError.unprocessable('Savolni faqat 15 daqiqa ichida tahrirlash mumkin');
  const updated = await prisma.lessonQuestion.update({ where: { id: q.id }, data: { text: req.valid.body.text }, include: INCLUDE });
  sendSuccess(res, toQuestion(updated, req.user, manager));
}

// DELETE /api/v1/questions/:questionId — egasi (javob bo'lmasa) yoki admin
async function deleteQuestion(req, res) {
  const { q } = await findQuestion(req.user, req.valid.params.questionId);
  const isAdmin = req.user.role === ROLES.SUPER_ADMIN;
  if (!isAdmin) {
    if (q.userId !== req.user.id) throw ApiError.forbidden('Savolni o\'chirish huquqi yo\'q (o\'qituvchi uni yashira oladi)');
    if (q.answers.length) throw ApiError.unprocessable('Javob berilgan savolni o\'chirib bo\'lmaydi');
  }
  await prisma.lessonQuestion.delete({ where: { id: q.id } });
  res.status(204).end();
}

// PATCH /api/v1/questions/:questionId/status — moderatsiya (kurs o'qituvchisi yoki admin)
async function moderateQuestion(req, res) {
  const { q, manager } = await findQuestion(req.user, req.valid.params.questionId);
  if (!manager) throw ApiError.forbidden('Faqat kurs o\'qituvchisi yoki admin');
  const updated = await prisma.lessonQuestion.update({ where: { id: q.id }, data: { status: req.valid.body.status }, include: INCLUDE });
  sendSuccess(res, toQuestion(updated, req.user, true));
}

// POST /api/v1/questions/:questionId/answers — kurs o'qituvchisi yoki admin
async function answer(req, res) {
  const { q, manager } = await findQuestion(req.user, req.valid.params.questionId);
  if (!manager) throw ApiError.forbidden('Javobni faqat kurs o\'qituvchisi yoki admin yozadi');
  await prisma.lessonAnswer.create({ data: { questionId: q.id, userId: req.user.id, text: req.valid.body.text } });
  await notifySafe([q.userId], {
    type: 'QUESTION_ANSWERED',
    title: `Savolingizga javob berildi: ${q.lesson.title}`,
    body: req.valid.body.text.slice(0, 200),
    link: `/student/learn/${q.lesson.courseId}/${q.lessonId}?tab=qa`,
    dedupeKey: `answer:${q.id}:${Date.now()}`,
  });
  const updated = await prisma.lessonQuestion.findUnique({ where: { id: q.id }, include: INCLUDE });
  sendSuccess(res, toQuestion(updated, req.user, true), { status: 201 });
}

async function findAnswer(user, answerId) {
  const a = await prisma.lessonAnswer.findUnique({ where: { id: answerId }, include: { question: { include: { lesson: { include: { course: true } } } } } });
  if (!a) throw ApiError.notFound('Javob topilmadi');
  const manager = canManage(user, a.question.lesson.course);
  if (!manager && a.question.userId !== user.id) throw ApiError.notFound('Javob topilmadi');
  return { a, manager };
}

// PATCH /api/v1/answers/:answerId — javob muallifi
async function editAnswer(req, res) {
  const { a } = await findAnswer(req.user, req.valid.params.answerId);
  if (a.userId !== req.user.id) throw ApiError.forbidden('Faqat o\'z javobingizni tahrirlay olasiz');
  await prisma.lessonAnswer.update({ where: { id: a.id }, data: { text: req.valid.body.text } });
  const q = await prisma.lessonQuestion.findUnique({ where: { id: a.questionId }, include: INCLUDE });
  sendSuccess(res, toQuestion(q, req.user, true));
}

// DELETE /api/v1/answers/:answerId — muallif yoki admin
async function deleteAnswer(req, res) {
  const { a } = await findAnswer(req.user, req.valid.params.answerId);
  if (a.userId !== req.user.id && req.user.role !== ROLES.SUPER_ADMIN) throw ApiError.forbidden('Javobni o\'chirish huquqi yo\'q');
  await prisma.lessonAnswer.delete({ where: { id: a.id } });
  res.status(204).end();
}

// PATCH /api/v1/answers/:answerId/status — moderatsiya
async function moderateAnswer(req, res) {
  const { a, manager } = await findAnswer(req.user, req.valid.params.answerId);
  if (!manager) throw ApiError.forbidden('Faqat kurs o\'qituvchisi yoki admin');
  await prisma.lessonAnswer.update({ where: { id: a.id }, data: { status: req.valid.body.status } });
  const q = await prisma.lessonQuestion.findUnique({ where: { id: a.questionId }, include: INCLUDE });
  sendSuccess(res, toQuestion(q, req.user, true));
}

// GET /api/v1/teacher/questions?status=unanswered — o'qituvchining barcha kurslaridagi savollar (admin — hammasi)
async function inbox(req, res) {
  const { status, ...q } = req.valid.query;
  const where = {};
  if (req.user.role !== ROLES.SUPER_ADMIN) where.lesson = { course: { teacherId: req.user.id } };
  if (status === 'unanswered') where.answers = { none: { status: 'VISIBLE' } };
  if (status === 'answered') where.answers = { some: { status: 'VISIBLE' } };
  const page = paginate(q);
  const [total, unanswered, rows] = await Promise.all([
    prisma.lessonQuestion.count({ where }),
    prisma.lessonQuestion.count({ where: { ...where, answers: { none: { status: 'VISIBLE' } }, status: 'VISIBLE' } }),
    prisma.lessonQuestion.findMany({
      where,
      include: { ...INCLUDE, lesson: { select: { id: true, title: true, courseId: true, course: { select: { title: true } } } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: page.skip,
      take: page.take,
    }),
  ]);
  sendSuccess(res, rows.map((r) => toQuestion(r, req.user, true)), { meta: { ...pageMeta(page, total), unanswered } });
}

module.exports = {
  list, ask, editQuestion, deleteQuestion, moderateQuestion, answer, editAnswer, deleteAnswer, moderateAnswer, inbox,
};
