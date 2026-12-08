// Kurslar ro'yxatiga "isFavorite" belgisini qo'shish uchun yordamchi.
// Berilgan kurslardan qaysilari foydalanuvchida saqlanganini BITTA so'rov bilan topadi (N+1 yo'q).
const prisma = require('../lib/prisma');

async function favoriteIdSet(userId, courseIds) {
  if (!userId || !courseIds.length) return new Set();
  const rows = await prisma.favoriteCourse.findMany({
    where: { userId, courseId: { in: courseIds } },
    select: { courseId: true },
  });
  return new Set(rows.map((r) => r.courseId));
}

module.exports = { favoriteIdSet };
