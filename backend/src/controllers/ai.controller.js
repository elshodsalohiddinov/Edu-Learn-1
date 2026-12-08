// "EduLearn AI ustoz" endpointlari (sayt bo'ylab o'ng burchakdagi chat). Mehmon ham foydalana oladi. Avval kirish huquqi tekshiriladi (begona kurs/dars matni AI orqali ham sizib chiqmasin),
// keyin AI sozlanganligi. Xatolar foydalanuvchiga tushunarli, lekin kalit/ichki tafsilotlarsiz qaytadi.
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/http');
const ai = require('../services/ai');
const { lessonAccess } = require('../services/lessonAccess');
const { canView, canManage, isEnrolled } = require('../services/courseAccess');
const { toCard, CARD_INCLUDE } = require('./courses.controller');
const { createToolRunner, platformScope } = require('../services/aiTools');

// GET /api/v1/ai/status
function status(_req, res) {
  sendSuccess(res, { configured: ai.isConfigured(), provider: ai.providerName() });
}

async function buildContext(user, { courseId, lessonId, courseSlug, clubSlug, page, action }) {
  let course = null;
  let lesson = null;
  // To'garak sahifasidan: faqat nashr qilingan to'garakning ochiq ma'lumoti (arizalar yo'q)
  let club = null;
  if (clubSlug) {
    club = await prisma.club.findFirst({
      where: { slug: clubSlug, status: 'PUBLISHED' },
      select: { title: true, shortDescription: true, scheduleText: true, mode: true, minAge: true, maxAge: true, enrollmentOpen: true },
    });
  }
  if (lessonId) {
    const a = await lessonAccess(user, lessonId);
    lesson = a.lesson;
    course = a.course;
  } else if (courseId) {
    course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course || !canView(user, course)) throw ApiError.notFound('Kurs topilmadi');
  } else if (courseSlug) {
    // Kurs sahifasidan (/courses/:slug) ochilgan suhbat — ko'rinmaydigan kurs jim o'tkazib yuboriladi
    const c = await prisma.course.findUnique({ where: { slug: courseSlug } });
    if (c && canView(user, c)) course = c;
  }

  let lessons = null;
  let progress = null;
  if (course) {
    lessons = await prisma.lesson.findMany({
      where: { courseId: course.id, ...(canManage(user, course) ? {} : { isPublished: true }) },
      orderBy: { orderIndex: 'asc' },
      select: { id: true, title: true },
      take: 60,
    });
    if (user?.role === 'STUDENT' && (await isEnrolled(user.id, course.id))) {
      const completed = await prisma.lessonProgress.count({ where: { studentId: user.id, lessonId: { in: lessons.map((l) => l.id) } } });
      progress = { completed, total: lessons.length };
    }
  }

  // AI ish doirasi — bazadagi yo'nalishlar va to'garaklar (1 daqiqa keshlanadi)
  const scope = await platformScope();
  const base = { course, lesson, lessons, progress, page, club, scope, user: user ? { firstName: user.firstName, role: user.role } : null };
  // Umumiy tavsiyalar faqat "recommend" amalida kerak — boshqa holatda bazaga ortiqcha so'rov yuborilmaydi (tezroq)
  if (action !== undefined && action !== 'recommend') return { ...base, recommendations: null, cards: [] };

  // Tavsiyalar — FAQAT bazadagi haqiqiy, nashr qilingan kurslar (talaba allaqachon yozilganlari chiqarib tashlanadi)
  const enrolledIds = user?.role === 'STUDENT'
    ? (await prisma.enrollment.findMany({ where: { studentId: user.id }, select: { courseId: true } })).map((e) => e.courseId)
    : [];
  const recRows = await prisma.course.findMany({
    where: {
      status: 'PUBLISHED',
      id: { notIn: [...enrolledIds, ...(course ? [course.id] : [])] },
      ...(course?.categoryId ? { OR: [{ categoryId: course.categoryId }, { level: course.level }] } : {}),
    },
    include: CARD_INCLUDE,
    orderBy: { enrollments: { _count: 'desc' } },
    take: 4,
  });
  const recommendations = recRows.map(toCard);
  return {
    ...base,
    recommendations: recommendations.map((c) => ({ title: c.title, category: c.category?.name, level: c.level })),
    cards: recommendations,
  };
}

