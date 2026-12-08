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

// AI provayder xatosini foydalanuvchiga tushunarli ApiError ga aylantiradi (kalit/ichki tafsilotlarsiz).
// Tanilmagan xato bo'lsa — null (errorHandler 500 qaytaradi).
function toApiError(err) {
  if (err instanceof ApiError) return err;
  // Google Gemini xatolari (kalit qiymati hech qachon logga yoki javobga chiqmaydi)
  if (err instanceof ai.GeminiError) {
    console.error('[ai:gemini] xato:', err.status, err.reason || '', String(err.message).slice(0, 160));
    const keyBad = ['API_KEY_INVALID', 'API_KEY_SERVICE_BLOCKED', 'API_KEY_HTTP_REFERRER_BLOCKED', 'API_KEY_IP_ADDRESS_BLOCKED'].includes(err.reason)
      || err.status === 401 || err.status === 403;
    if (keyBad) return new ApiError(503, "AI ustoz sozlamasida xato: Gemini API kaliti yaroqsiz yoki ruxsati yo'q. Administratorga murojaat qiling.", undefined, 'AI_KEY_INVALID');
    if (err.status === 429) return new ApiError(429, "AI xizmati limiti vaqtincha tugadi. Birozdan keyin urinib ko'ring.", undefined, 'AI_RATE_LIMITED');
    if (err.status === 504) return new ApiError(504, "AI javob berishga ulgurmadi. Qayta urinib ko'ring.", undefined, 'AI_TIMEOUT');
    if (err.status === 404) return new ApiError(503, "AI ustoz sozlamasida xato: model topilmadi (AI_MODEL).", undefined, 'AI_MODEL_INVALID');
    return new ApiError(502, "AI xizmati bilan bog'lanib bo'lmadi. Keyinroq urinib ko'ring.", undefined, 'AI_UPSTREAM');
  }
  const A = ai.AnthropicClient;
  if (err instanceof A.AuthenticationError || err instanceof A.PermissionDeniedError) {
    console.error('[ai] kalit rad etildi:', err.status);
    return new ApiError(503, "AI ustoz sozlamasida xato: API kaliti yaroqsiz. Administratorga murojaat qiling.", undefined, 'AI_KEY_INVALID');
  }
  if (err instanceof A.RateLimitError) return new ApiError(429, "AI xizmati hozir band. Birozdan keyin urinib ko'ring.", undefined, 'AI_RATE_LIMITED');
  if (err instanceof A.APIConnectionTimeoutError) return new ApiError(504, "AI javob berishga ulgurmadi. Qayta urinib ko'ring.", undefined, 'AI_TIMEOUT');
  if (err instanceof A.APIError || err instanceof A.APIConnectionError) {
    console.error('[ai] xato:', err.status || '', err.message);
    return new ApiError(502, "AI xizmati bilan bog'lanib bo'lmadi. Keyinroq urinib ko'ring.", undefined, 'AI_UPSTREAM');
  }
  return null;
}

// Javobda tilga olingan, asboblar bazadan topgan kurs/to'garaklar — UI'da bosiladigan haqiqiy kartalar
function payload(r, tools, ctx, action) {
  const mentioned = [...tools.found.values()].filter((c) => r.text.includes(`/courses/${c.slug}`) || r.text.includes(c.title));
  return {
    reply: r.text,
    truncated: Boolean(r.truncated),
    model: r.model,
    courses: mentioned.slice(0, 4),
    clubs: [...tools.foundClubs.values()].filter((c) => r.text.includes(`/clubs/${c.slug}`) || r.text.includes(c.title)).slice(0, 4),
    recommendations: action === 'recommend' ? ctx.cards : [],
  };
}

async function prepare(req) {
  const { courseId, lessonId, courseSlug, clubSlug, page, action } = req.valid.body;
  // Kirish huquqi AI sozlanganligidan OLDIN tekshiriladi (begona dars matni hech qachon modelga ketmaydi)
  const ctx = await buildContext(req.user, { courseId, lessonId, courseSlug, clubSlug, page, action });
  if (!ai.isConfigured()) throw new ApiError(503, 'AI ustoz hozircha sozlanmagan', undefined, 'AI_NOT_CONFIGURED');
  return ctx;
}

// POST /api/v1/ai/chat — butun javob bitta JSON'da
async function chat(req, res) {
  const { action, message, history } = req.valid.body;
  const ctx = await prepare(req);
  const tools = createToolRunner(req.user);
  try {
    const r = await ai.chat({ action, message, history, tools, context: ctx });
    sendSuccess(res, payload(r, tools, ctx, action));
  } catch (err) {
    throw toApiError(err) || err;
  }
}

// POST /api/v1/ai/chat/stream — javob yozilayotgan paytdayoq bo'laklab keladi (Server-Sent Events).
// Hodisalar: {t:'delta', v} — matn bo'lagi; {t:'tool'} — sayt bazasidan qidirilmoqda;
//            {t:'done', data} — yakuniy javob (/ai/chat bilan bir xil shakl); {t:'error', status, code, message}.
// Oqim boshlanishidan oldingi xatolar (validatsiya, ruxsat, limit, sozlanmagan) — oddiy JSON javob.
async function chatStream(req, res) {
  const { action, message, history } = req.valid.body;
  const ctx = await prepare(req);
  const tools = createToolRunner(req.user);

  res.status(200).set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // nginx kabi proksilar bo'laklarni ushlab qolmasin
  });
  res.flushHeaders();
  const send = (obj) => { if (!res.writableEnded && !res.destroyed) res.write(`data: ${JSON.stringify(obj)}\n\n`); };
  // Foydalanuvchi oynani yopsa yoki "To'xtatish" ni bossa — AI so'rovi ham to'xtatiladi (limit behuda sarflanmaydi)
  const ac = new AbortController();
  res.on('close', () => { if (!res.writableFinished) ac.abort(); });

  try {
    const r = await ai.chat({
      action, message, history, tools, context: ctx, signal: ac.signal,
      onText: (v) => send({ t: 'delta', v }),
      onTool: () => send({ t: 'tool' }),
    });
    send({ t: 'done', data: payload(r, tools, ctx, action) });
  } catch (err) {
    if (ac.signal.aborted) return void res.end();
    const e = toApiError(err);
    if (!e) console.error('[ai:stream] kutilmagan xato:', err?.message);
    send({ t: 'error', status: e?.status || 500, code: e?.code, message: e?.message || "Javob olishda xato yuz berdi. Qayta urinib ko'ring." });
  }
  res.end();
}

module.exports = { status, chat, chatStream, buildContext };
