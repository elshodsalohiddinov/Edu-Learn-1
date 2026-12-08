// Talaba va o'qituvchi statistikasi. Hamma raqam bazadan hisoblanadi — taxminiy yoki "chiroyli" soxta qiymat yo'q.
// Ma'lumot bo'lmasa — nol va bo'sh ro'yxat qaytadi; frontend buni "hali ma'lumot yo'q" deb ko'rsatadi.
const prisma = require('../lib/prisma');
const { sendSuccess } = require('../utils/http');

const MONTHS = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
// O'zbekistonda yozgi vaqt yo'q — doimiy UTC+5. Kunlar Toshkent vaqti bo'yicha guruhlanadi.
const TZ_MS = 5 * 60 * 60 * 1000;
const dayKey = (d) => new Date(d.getTime() + TZ_MS).toISOString().slice(0, 10);
const monthKey = (d) => dayKey(d).slice(0, 7);

function lastDays(n) {
  const out = [];
  const today = new Date(Date.now() + TZ_MS);
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
    const key = d.toISOString().slice(0, 10);
    out.push({ key, label: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`, count: 0 });
  }
  return out;
}

function lastMonths(n) {
  const out = [];
  const now = new Date(Date.now() + TZ_MS);
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push({ key: d.toISOString().slice(0, 7), month: MONTHS[d.getUTCMonth()], count: 0 });
  }
  return out;
}

// Bugundan (yoki kechadan) orqaga ketma-ket faol kunlar soni
function streak(daySet) {
  const days = lastDays(366).reverse();
  let i = daySet.has(days[0].key) ? 0 : 1; // bugun hali o'qimagan bo'lsa ham kechagi seriya uzilmaydi
  let n = 0;
  for (; i < days.length && daySet.has(days[i].key); i++) n++;
  return n;
}

// GET /api/v1/stats/student
async function student(req, res) {
  const userId = req.user.id;
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const [enrollments, allProgress, questions, passedQuizzes, certificates] = await Promise.all([
    prisma.enrollment.findMany({
      where: { studentId: userId },
      orderBy: { enrolledAt: 'desc' },
      select: {
        enrolledAt: true,
        course: { select: { id: true, title: true, slug: true, lessons: { where: { isPublished: true }, select: { id: true } } } },
      },
    }),
    prisma.lessonProgress.findMany({ where: { studentId: userId }, select: { lessonId: true, completedAt: true } }),
    prisma.lessonQuestion.count({ where: { userId } }),
    prisma.quizAttempt.count({ where: { userId, passed: true } }),
    prisma.certificate.count({ where: { userId } }),
  ]);

  const doneIds = new Set(allProgress.map((p) => p.lessonId));
  const courses = enrollments.map((e) => {
    const total = e.course.lessons.length;
    const completed = e.course.lessons.filter((l) => doneIds.has(l.id)).length;
    return {
      courseId: e.course.id, title: e.course.title, slug: e.course.slug,
      total, completed, percent: total ? Math.round((completed / total) * 100) : 0,
    };
  });

  const days = lastDays(14);
  for (const p of allProgress) {
    if (p.completedAt < since) continue;
    const d = days.find((x) => x.key === dayKey(p.completedAt));
    if (d) d.count += 1;
  }
  const activeDays = new Set(allProgress.map((p) => dayKey(p.completedAt)));
  const totalLessons = courses.reduce((s, c) => s + c.total, 0);
  const doneLessons = courses.reduce((s, c) => s + c.completed, 0);

  sendSuccess(res, {
    totals: {
      courses: courses.length,
      completedCourses: courses.filter((c) => c.total > 0 && c.completed === c.total).length,
      lessonsCompleted: doneLessons,
      lessonsTotal: totalLessons,
      overallPercent: totalLessons ? Math.round((doneLessons / totalLessons) * 100) : 0,
      last7Days: days.slice(-7).reduce((s, d) => s + d.count, 0),
      streakDays: streak(activeDays),
      questionsAsked: questions,
      quizzesPassed: passedQuizzes,
      certificates,
    },
    activityByDay: days.map(({ label, count, key }) => ({ day: label, date: key, count })),
    courses,
  });
}

