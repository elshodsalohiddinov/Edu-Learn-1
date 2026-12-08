// Darsga kirish huquqi (savol-javob, materiallar, AI uchun umumiy qoida):
//  - kurs egasi (o'qituvchi) va super admin — har doim (qoralama dars ham);
//  - talaba — faqat kursga yozilgan bo'lsa va dars nashr qilingan bo'lsa.
// Ko'rinmaydigan kurs/dars uchun 404 (borligi ham oshkor bo'lmasin), yozilmagan talabaga 403.
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { canManage, canView, isEnrolled } = require('./courseAccess');

async function lessonAccess(user, lessonId) {
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, include: { course: true } });
  if (!lesson || !canView(user, lesson.course)) throw ApiError.notFound('Dars topilmadi');
  const manager = canManage(user, lesson.course);
  if (!manager && !lesson.isPublished) throw ApiError.notFound('Dars topilmadi');
  const enrolled = manager ? false : await isEnrolled(user?.id, lesson.courseId);
  if (!manager && !enrolled) throw ApiError.forbidden('Bu bo\'lim faqat kursga yozilgan talabalar uchun');
  return { lesson, course: lesson.course, manager, enrolled };
}

module.exports = { lessonAccess };
