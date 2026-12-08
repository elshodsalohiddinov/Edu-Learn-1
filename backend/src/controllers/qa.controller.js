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

