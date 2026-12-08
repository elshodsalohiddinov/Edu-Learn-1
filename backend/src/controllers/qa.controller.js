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

