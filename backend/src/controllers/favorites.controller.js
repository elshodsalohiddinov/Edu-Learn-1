// Sevimli kurslar: talaba kursni saqlaydi va keyin "Sevimlilar" sahifasidan qaytib topadi.
// Har bir so'rov faqat JORIY foydalanuvchining yozuvlari bilan ishlaydi (userId tokendan emas,
// req.user dan olinadi) — boshqa odamning sevimlilarini ko'rish yoki o'zgartirish imkoni yo'q.
const prisma = require('../lib/prisma');
const { sendSuccess, paginate, pageMeta } = require('../utils/http');
const { findVisibleCourse } = require('../services/courseAccess');
const { toCard, CARD_INCLUDE } = require('./courses.controller');

// Saralash: bir xil vaqtli yozuvlar ham har doim bir xil tartibda chiqishi uchun id qo'shilgan
const SORTS = {
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  oldest: [{ createdAt: 'asc' }, { id: 'asc' }],
  title: [{ course: { title: 'asc' } }, { id: 'asc' }],
};

// Katalogda faqat nashr qilingan kurslar ko'rinadi — keyin yashirilgan kurs sevimlilarda ham chiqmaydi
const visibleOnly = (userId) => ({ userId, course: { status: 'PUBLISHED' } });

// GET /api/v1/favorites?page=&limit=&sort=newest|oldest|title
async function list(req, res) {
  const { sort, ...p } = req.valid.query;
  const where = visibleOnly(req.user.id);
  const page = paginate(p);
  const [total, rows] = await Promise.all([
    prisma.favoriteCourse.count({ where }),
    prisma.favoriteCourse.findMany({
      where,
      include: { course: { include: CARD_INCLUDE } },
      orderBy: SORTS[sort],
      skip: page.skip,
      take: page.take,
    }),
  ]);
  // Sahifadagi kurslardan qaysilariga yozilgani — bitta so'rov bilan (N+1 yo'q)
  const enrolled = new Set(
    (await prisma.enrollment.findMany({
      where: { studentId: req.user.id, courseId: { in: rows.map((r) => r.courseId) } },
      select: { courseId: true },
    })).map((e) => e.courseId),
  );
  const items = rows.map((r) => ({
    ...toCard(r.course),
    isFavorite: true,
    isEnrolled: enrolled.has(r.courseId),
    favoritedAt: r.createdAt,
  }));
  sendSuccess(res, items, { meta: pageMeta(page, total) });
}

// POST /api/v1/favorites/:courseId — qo'shish. Idempotent: allaqachon saqlangan bo'lsa 200, yangi bo'lsa 201.
async function add(req, res) {
  const { courseId } = req.valid.params;
  await findVisibleCourse(req.user, courseId); // yo'q yoki nashr qilinmagan kurs -> 404
  try {
    await prisma.favoriteCourse.create({ data: { userId: req.user.id, courseId } });
    sendSuccess(res, { courseId, isFavorite: true }, { status: 201 });
  } catch (err) {
    // UNIQUE(userId, courseId): ikki marta tez bosilganda ham dublikat yaratilmaydi
    if (err.code === 'P2002') return sendSuccess(res, { courseId, isFavorite: true });
    throw err;
  }
}

// DELETE /api/v1/favorites/:courseId — olib tashlash. Idempotent: yozuv bo'lmasa ham 204.
async function remove(req, res) {
  const { courseId } = req.valid.params;
  await prisma.favoriteCourse.deleteMany({ where: { userId: req.user.id, courseId } });
  res.status(204).end();
}

module.exports = { list, add, remove };
