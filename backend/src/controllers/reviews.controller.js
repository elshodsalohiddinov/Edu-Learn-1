// Kurs baholari va sharhlari. Qoidalar: faqat kursga yozilgan talaba; bitta talaba — bitta sharh (tahrirlash mumkin);
// kurs egasi/admin sharhni yashira oladi (moderatsiya). O'rtacha baho faqat ko'rinadigan sharhlardan.
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { sendSuccess, paginate, pageMeta } = require('../utils/http');
const { canManage, findVisibleCourse, isEnrolled } = require('../services/courseAccess');

const AUTHOR = { select: { id: true, firstName: true, lastName: true, avatarUrl: true } };
const toReview = (r, withStatus) => ({
  id: r.id, rating: r.rating, comment: r.comment, createdAt: r.createdAt, updatedAt: r.updatedAt, author: r.user,
  ...(withStatus ? { status: r.status } : {}),
});

async function summaryOf(courseId) {
  const rows = await prisma.courseReview.groupBy({ by: ['rating'], where: { courseId, status: 'VISIBLE' }, _count: { _all: true } });
  const count = rows.reduce((s, r) => s + r._count._all, 0);
  const sum = rows.reduce((s, r) => s + r.rating * r._count._all, 0);
  const distribution = Object.fromEntries([5, 4, 3, 2, 1].map((n) => [n, rows.find((r) => r.rating === n)?._count._all || 0]));
  return { average: count ? Math.round((sum / count) * 10) / 10 : null, count, distribution };
}

// GET /api/v1/courses/:courseId/reviews — ochiq (nashr qilingan kurs uchun)
async function list(req, res) {
  const course = await findVisibleCourse(req.user, req.valid.params.courseId);
  const manager = canManage(req.user, course);
  const page = paginate(req.valid.query);
  const where = { courseId: course.id, ...(manager ? {} : { status: 'VISIBLE' }) };
  const [rows, total, summary, mine, enrolled] = await Promise.all([
    prisma.courseReview.findMany({ where, include: { user: AUTHOR }, orderBy: { createdAt: 'desc' }, skip: page.skip, take: page.take }),
    prisma.courseReview.count({ where }),
    summaryOf(course.id),
    req.user ? prisma.courseReview.findUnique({ where: { userId_courseId: { userId: req.user.id, courseId: course.id } }, include: { user: AUTHOR } }) : null,
    req.user?.role === 'STUDENT' ? isEnrolled(req.user.id, course.id) : false,
  ]);
  sendSuccess(res, rows.map((r) => toReview(r, manager)), {
    meta: { ...pageMeta(page, total), summary, mine: mine ? toReview(mine, true) : null, canReview: enrolled, canModerate: manager },
  });
}

// PUT /api/v1/courses/:courseId/review — yaratish yoki yangilash
async function save(req, res) {
  const course = await findVisibleCourse(req.user, req.valid.params.courseId);
  if (!(await isEnrolled(req.user.id, course.id))) throw ApiError.forbidden('Baho faqat kursga yozilgan talabalar qoldira oladi');
  const { rating, comment } = req.valid.body;
  const r = await prisma.courseReview.upsert({
    where: { userId_courseId: { userId: req.user.id, courseId: course.id } },
    create: { userId: req.user.id, courseId: course.id, rating, comment },
    update: { rating, comment }, // moderator yashirgan sharh tahrirlansa ham yashirin qoladi
    include: { user: AUTHOR },
  });
  sendSuccess(res, { review: toReview(r, true), summary: await summaryOf(course.id) });
}

// DELETE /api/v1/courses/:courseId/review — o'z sharhini o'chirish
async function removeMine(req, res) {
  const { courseId } = req.valid.params;
  const del = await prisma.courseReview.deleteMany({ where: { userId: req.user.id, courseId } });
  if (!del.count) throw ApiError.notFound('Sharh topilmadi');
  res.status(204).end();
}

// PATCH /api/v1/reviews/:reviewId/status — kurs egasi yoki admin
async function moderate(req, res) {
  const r = await prisma.courseReview.findUnique({ where: { id: req.valid.params.reviewId }, include: { course: true } });
  if (!r || !canManage(req.user, r.course)) throw ApiError.notFound('Sharh topilmadi');
  const u = await prisma.courseReview.update({ where: { id: r.id }, data: { status: req.valid.body.status }, include: { user: AUTHOR } });
  sendSuccess(res, toReview(u, true));
}

// Katalog kartalari uchun: { courseId -> { average, count } }
async function ratingsFor(courseIds) {
  if (!courseIds.length) return new Map();
  const rows = await prisma.courseReview.groupBy({ by: ['courseId'], where: { courseId: { in: courseIds }, status: 'VISIBLE' }, _avg: { rating: true }, _count: { _all: true } });
  return new Map(rows.map((r) => [r.courseId, { average: Math.round(r._avg.rating * 10) / 10, count: r._count._all }]));
}

module.exports = { list, save, removeMine, moderate, ratingsFor, summaryOf };
