// Demo videokurslarni qo'shadi: npm run seed:video-lessons
//
// - Faqat tekshirilgan videolar (prisma/video-lessons.data.js) ishlatiladi.
// - Idempotent: qayta ishga tushirilsa dublikat yaratmaydi (kurs slug bo'yicha, dars videoId bo'yicha yangilanadi).
// - Mavjud kurslar va haqiqiy o'qituvchilarga tegmaydi: alohida "Demo o'qituvchi" akkaunti ishlatiladi.
// - Productionda ishlamaydi (faqat --force bilan, ongli ravishda).
require('dotenv').config({ path: require('node:path').resolve(__dirname, '../.env'), quiet: true });
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const prisma = require('../src/lib/prisma');
const COURSES = require('../prisma/video-lessons.data');

const DEMO_TEACHER_EMAIL = 'demo.oqituvchi@edulearn.uz';

async function demoTeacher() {
  const existing = await prisma.user.findUnique({ where: { email: DEMO_TEACHER_EMAIL } });
  if (existing) return existing;
  // Parol .env dagi SEED_DEMO_PASSWORD; berilmasa — tasodifiy (bu akkauntga kirib bo'lmaydi, faqat muallif sifatida turadi)
  const password = process.env.SEED_DEMO_PASSWORD || crypto.randomBytes(24).toString('hex');
  return prisma.user.create({
    data: {
      firstName: 'Demo', lastName: "O'qituvchi", email: DEMO_TEACHER_EMAIL, role: 'TEACHER', provider: 'PASSWORD',
      passwordHash: await bcrypt.hash(password, 10),
      bio: "Namuna kurslar muallifi. Kurslar ochiq (bepul) videodarslar asosida tuzilgan, har bir videoda asl muallif ko'rsatilgan.",
    },
  });
}

async function main() {
  if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    console.error("Productionda demo kontent qo'shilmaydi. Ongli ravishda kerak bo'lsa: --force");
    process.exit(1);
  }
  const teacher = await demoTeacher();
  const stats = { courses: 0, created: 0, updated: 0 };

  for (const c of COURSES) {
    const category = await prisma.category.findUnique({ where: { slug: c.category } });
    if (!category) throw new Error(`Kategoriya topilmadi: ${c.category} (avval npm run db:seed)`);
    const data = {
      title: c.title, shortDescription: c.shortDescription, description: c.description, level: c.level,
      categoryId: category.id, isDemo: true, status: 'PUBLISHED',
    };
    const course = await prisma.course.upsert({
      where: { slug: c.slug },
      update: data,
      create: { ...data, slug: c.slug, teacherId: teacher.id },
    });
    stats.courses += 1;

    for (const [i, l] of c.lessons.entries()) {
      const lesson = {
        title: l.title,
        content: `${l.content}\n\nManba: «${l.videoTitle}» — ${l.videoAuthor}. Video asl muallifniki; EduLearn uni rasmiy pleer orqali ko'rsatadi.`,
        originalVideoUrl: l.url, videoProvider: l.provider, videoId: l.videoId,
        videoTitle: l.videoTitle, videoAuthor: l.videoAuthor, videoLanguage: l.videoLanguage,
        durationMinutes: Math.min(600, Math.max(1, Math.round(l.seconds / 60))),
        orderIndex: i + 1, isPublished: true, isPreview: i === 0, // birinchi dars — ochiq (yozilmasdan ko'rish mumkin)
      };
      const found = await prisma.lesson.findFirst({ where: { courseId: course.id, videoId: l.videoId } });
      if (found) {
        await prisma.lesson.update({ where: { id: found.id }, data: lesson });
        stats.updated += 1;
      } else {
        await prisma.lesson.create({ data: { ...lesson, courseId: course.id } });
        stats.created += 1;
      }
    }
  }
  console.log(`Demo videokurslar: ${stats.courses} ta kurs; darslar: ${stats.created} ta yangi, ${stats.updated} ta yangilandi.`);
  console.log(`Muallif: ${DEMO_TEACHER_EMAIL}`);
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
