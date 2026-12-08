// AI ustoz uchun "asboblar" (Claude tool use). Model platforma bazasidan faqat O'QIYDI:
// nashr qilingan kurslar va darslarni qidiradi, kurs dasturini ko'radi, talabaning o'z progressini oladi.
// Hech qanday yozish/o'chirish yo'q. Har bir asbob joriy foydalanuvchi huquqlari bilan ishlaydi.
// Model bergan kirish ma'lumotlari ishonchsiz — har biri Zod bilan tekshiriladi.
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { escapeLike, searchTerms } = require('../utils/search');
const { buildWhere, toCard, CARD_INCLUDE, withRatings } = require('../controllers/courses.controller');
const clubsSvc = require('./clubs');

const LEVELS = { BEGINNER: "Boshlang'ich", INTERMEDIATE: "O'rta", ADVANCED: 'Yuqori' };

const TOOLS = [
  {
    name: 'kurslarni_qidirish',
    description:
      "EduLearn katalogidagi nashr qilingan kurslar va darslarni qidiradi (kurs nomi, tavsifi, kategoriyasi, o'qituvchisi va dars nomlari bo'yicha). "
      + "Foydalanuvchi biror mavzu, dasturlash tili, kasb yoki ko'nikma bo'yicha kurs yoki dars so'rasa, nimani o'qishni so'rasa "
      + "yoki tavsiya kerak bo'lsa — javob berishdan OLDIN shu asbobni chaqir. Kalit so'zlarni qisqa ber (masalan: \"python\", \"react\", \"ingliz tili\", \"sql join\"). "
      + "Bo'sh so'z — eng mashhur kurslar. Natijada har bir kurs uchun url va mos kelgan darslar bo'ladi.",
    input_schema: {
      type: 'object',
      properties: {
        soz: { type: 'string', description: "Qidiruv so'zlari, 0–6 so'z. Bo'sh qator — mashhur kurslar." },
        daraja: { type: 'string', enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'], description: 'Ixtiyoriy daraja filtri' },
      },
      required: ['soz'],
      additionalProperties: false,
    },
  },
  {
    name: 'kurs_darslari',
    description:
      "Bitta kursning to'liq dasturini qaytaradi: darslar nomi, tartibi, davomiyligi, videosi bor-yo'qligi va har bir darsga havola. "
      + "Foydalanuvchi aniq kurs ichidagi mavzu yoki darsni so'raganda, yoki qaysi darsdan boshlashni bilmoqchi bo'lsa ishlat.",
    input_schema: {
      type: 'object',
      properties: { slug: { type: 'string', description: "Kurs slug'i (kurslarni_qidirish natijasidagi 'slug')" } },
      required: ['slug'],
      additionalProperties: false,
    },
  },
  {
    name: 'togaraklarni_qidirish',
    description:
      "EduLearn'dagi nashr qilingan jonli to'garaklarni (muntazam mashg'ulotlar: robototexnika, dasturlash, til va h.k.) qidiradi: "
      + "nomi, tavsifi, format (onlayn/oflayn), jadval, yosh chegarasi, qabul holati va bo'sh joylar. "
      + "Foydalanuvchi to'garak, klub, jonli mashg'ulot so'rasa yoki \"qaysi to'garak mos\" desa ishlat. Bo'sh so'z — barcha ochiq to'garaklar. "
      + "Arizalar va shaxsiy ma'lumotlar bu yerda YO'Q.",
    input_schema: {
      type: 'object',
      properties: { soz: { type: 'string', description: "Qidiruv so'zlari (masalan: \"robototexnika\", \"ingliz\"). Bo'sh — hammasi." } },
      required: ['soz'],
      additionalProperties: false,
    },
  },
  {
    name: 'saytdan_qidirish',
    description:
      "Butun saytdan bitta so'z bo'yicha qidiradi: kurslar (va ulardagi darslar), to'garaklar va o'qituvchilar — hammasi havolasi bilan. "
      + "Mavzu ish doirasidan tashqari yoki noaniq ko'rinsa (masalan: \"futbol\", \"matematika\", \"biznes\", \"rasm chizish\") — rad etishdan OLDIN "
      + "shu asbob bilan saytda unga aloqador narsa bor-yo'qligini tekshir. Kalit so'zni qisqa ber (1–3 so'z).",
    input_schema: {
      type: 'object',
      properties: { soz: { type: 'string', description: "Qidiruv so'zi, 1–3 so'z (masalan: \"futbol\", \"matematika\")" } },
      required: ['soz'],
      additionalProperties: false,
    },
  },
  {
    name: 'platforma_haqida',
    description:
      "EduLearn haqidagi umumiy ma'lumot bazadan: yo'nalishlar (kategoriyalar) va har biridagi nashr qilingan kurslar, "
      + "o'qituvchilar (ismi, qisqa tavsifi, kurslari soni, sahifasi), to'garaklar soni va jami raqamlar. "
      + "\"Qanday yo'nalishlar bor?\", \"qaysi o'qituvchilar bor?\", \"nechta kurs bor?\", \"dizayn bo'yicha nima bor?\" kabi savollarda ishlat.",
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'mening_kurslarim',
    description:
      "Tizimga kirgan talabaning yozilgan kurslari, har birining progressi va keyingi o'qilishi kerak bo'lgan darsga havola. "
      + "\"Qayerda to'xtadim?\", \"endi nima o'qiy?\", \"progressim qanday?\" kabi savollarda ishlat. Talaba bo'lmasa xato qaytaradi.",
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

const searchInput = z.object({
  soz: z.string().max(120).default(''),
  daraja: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
});
const courseInput = z.object({ slug: z.string().trim().min(1).max(160).regex(/^[a-z0-9-]+$/) });

// Talaba yozilgan bo'lsa — dars sahifasiga, aks holda kurs sahifasiga havola
const lessonUrl = (course, lessonId, enrolled) => (enrolled ? `/student/learn/${course.id}/${lessonId}` : `/courses/${course.slug}`);

async function enrolledSet(user, courseIds) {
  if (user?.role !== 'STUDENT' || !courseIds.length) return new Set();
  const rows = await prisma.enrollment.findMany({ where: { studentId: user.id, courseId: { in: courseIds } }, select: { courseId: true } });
  return new Set(rows.map((r) => r.courseId));
}

// Har bir so'rov uchun alohida "ijrochi": topilgan kurs kartalarini yig'adi (UI'da bosiladigan karta bo'lib chiqadi)
function createToolRunner(user) {
  const found = new Map(); // id -> karta
  const foundClubs = new Map(); // id -> to'garak kartasi

  async function kurslarniQidirish(raw) {
    const { soz, daraja } = searchInput.parse(raw);
    const base = { status: 'PUBLISHED', ...(daraja ? { level: daraja } : {}) };
    const where = buildWhere({ search: soz });
    const order = [{ enrollments: { _count: 'desc' } }, { id: 'desc' }];
    let rows = await prisma.course.findMany({ where: { ...base, ...where }, include: CARD_INCLUDE, orderBy: order, take: 6 });
    let partial = false;
    // Hamma so'z birga topilmasa — istalgan so'z bo'yicha (masalan "python asoslari o'rganish")
    if (!rows.length && where.AND?.length > 1) {
      rows = await prisma.course.findMany({ where: { ...base, OR: where.AND }, include: CARD_INCLUDE, orderBy: order, take: 6 });
      partial = rows.length > 0;
    }
    const cards = await withRatings(rows.map(toCard));
    const enrolled = await enrolledSet(user, cards.map((c) => c.id));

    // Har bir kursdan qidiruvga mos kelgan darslar (dars nomi bo'yicha)
    const variants = searchTerms(soz).flat();
    const lessons = variants.length && cards.length
      ? await prisma.lesson.findMany({
        where: {
          courseId: { in: cards.map((c) => c.id) },
          isPublished: true,
          OR: variants.map((v) => ({ title: { contains: escapeLike(v), mode: 'insensitive' } })),
        },
        select: { id: true, title: true, courseId: true, durationMinutes: true, videoId: true, isPreview: true },
        orderBy: { orderIndex: 'asc' },
        take: 20,
      })
      : [];

    for (const c of cards) found.set(c.id, { ...c, isEnrolled: enrolled.has(c.id) });
    return {
      topildi: cards.length,
      ...(partial ? { izoh: "Barcha so'zlar birga topilmadi — ayrim so'zlar bo'yicha natijalar" } : {}),
      kurslar: cards.map((c) => ({
        slug: c.slug,
        nomi: c.title,
        url: `/courses/${c.slug}`,
        kategoriya: c.category?.name,
        daraja: LEVELS[c.level],
        darslar_soni: c.lessonCount,
        talabalar: c.studentCount,
        baho: c.rating?.count ? `${c.rating.average}/5 (${c.rating.count} ta)` : "hali baho yo'q",
        qisqacha: c.shortDescription,
        oqituvchi: [c.teacher?.firstName, c.teacher?.lastName].filter(Boolean).join(' '),
        talaba_yozilgan: enrolled.has(c.id),
        mos_darslar: lessons.filter((l) => l.courseId === c.id).slice(0, 4).map((l) => ({
          nomi: l.title,
          url: lessonUrl(c, l.id, enrolled.has(c.id)),
          daqiqa: l.durationMinutes,
          video: Boolean(l.videoId),
          bepul_korish: l.isPreview,
        })),
      })),
    };
  }

  async function kursDarslari(raw) {
    const { slug } = courseInput.parse(raw);
    const row = await prisma.course.findFirst({ where: { slug, status: 'PUBLISHED' }, include: CARD_INCLUDE });
    if (!row) return { xato: 'Bunday nashr qilingan kurs topilmadi' };
    const [card] = await withRatings([toCard(row)]);
    const enrolled = (await enrolledSet(user, [card.id])).has(card.id);
    const lessons = await prisma.lesson.findMany({
      where: { courseId: card.id, isPublished: true },
      orderBy: { orderIndex: 'asc' },
      select: { id: true, title: true, durationMinutes: true, videoId: true, isPreview: true },
      take: 80,
    });
    let done = new Set();
    if (enrolled) {
      const p = await prisma.lessonProgress.findMany({ where: { studentId: user.id, lessonId: { in: lessons.map((l) => l.id) } }, select: { lessonId: true } });
      done = new Set(p.map((x) => x.lessonId));
    }
    found.set(card.id, { ...card, isEnrolled: enrolled });
    return {
      nomi: card.title,
      url: `/courses/${card.slug}`,
      daraja: LEVELS[card.level],
      tavsif: row.description.slice(0, 600),
      talaba_yozilgan: enrolled,
      ...(enrolled ? {} : { izoh: "Talaba yozilmagan — darslar kurs sahifasida 'Kursga yozilish' tugmasidan keyin ochiladi" }),
      darslar: lessons.map((l, i) => ({
        tartib: i + 1,
        nomi: l.title,
        url: lessonUrl(card, l.id, enrolled),
        daqiqa: l.durationMinutes,
        video: Boolean(l.videoId),
        bepul_korish: l.isPreview,
        ...(enrolled ? { tugatilgan: done.has(l.id) } : {}),
      })),
    };
  }

  async function meningKurslarim() {
    if (user?.role !== 'STUDENT') return { xato: user ? 'Bu faqat talabalar uchun' : "Foydalanuvchi tizimga kirmagan — progressni ko'rish uchun kirish kerak" };
    const rows = await prisma.enrollment.findMany({
      where: { studentId: user.id },
      include: { course: { include: CARD_INCLUDE } },
      orderBy: { enrolledAt: 'desc' },
      take: 10,
    });
    const out = [];
    for (const e of rows) {
      const lessons = await prisma.lesson.findMany({ where: { courseId: e.courseId, isPublished: true }, orderBy: { orderIndex: 'asc' }, select: { id: true, title: true } });
      const p = await prisma.lessonProgress.findMany({ where: { studentId: user.id, lessonId: { in: lessons.map((l) => l.id) } }, select: { lessonId: true } });
      const done = new Set(p.map((x) => x.lessonId));
      const next = lessons.find((l) => !done.has(l.id));
      const card = toCard(e.course);
      found.set(card.id, { ...card, isEnrolled: true, rating: { average: null, count: 0 } });
      out.push({
        nomi: card.title,
        url: `/courses/${card.slug}`,
        tugatilgan: `${done.size}/${lessons.length}`,
        foiz: lessons.length ? Math.round((done.size / lessons.length) * 100) : 0,
        keyingi_dars: next ? { nomi: next.title, url: `/student/learn/${card.id}/${next.id}` } : null,
      });
    }
    return { kurslar: out, jami: out.length };
  }

  // Faqat nashr qilingan to'garaklar; arizalar, telefonlar, emaillar hech qachon qaytmaydi
  async function togaraklarniQidirish(raw) {
    const { soz } = z.object({ soz: z.string().max(120).default('') }).parse(raw);
    const terms = searchTerms(soz);
    const text = (v) => ({ contains: escapeLike(v), mode: 'insensitive' });
    const where = {
      status: 'PUBLISHED',
      ...(terms.length ? { AND: terms.map((vs) => ({ OR: vs.flatMap((v) => [{ title: text(v) }, { shortDescription: text(v) }, { description: text(v) }]) })) } : {}),
    };
    let rows = await prisma.club.findMany({ where, include: clubsSvc.CLUB_INCLUDE, orderBy: { createdAt: 'desc' }, take: 6 });
    let partial = false;
    if (!rows.length && terms.length > 1) {
      rows = await prisma.club.findMany({ where: { status: 'PUBLISHED', OR: where.AND }, include: clubsSvc.CLUB_INCLUDE, take: 6 });
      partial = rows.length > 0;
    }
    const clubs = await clubsSvc.toClubs(rows);
    for (const c of clubs) foundClubs.set(c.id, c);
    const MODE = { ONLINE: 'onlayn', OFFLINE: 'oflayn (joyida)', HYBRID: 'aralash' };
    const STATE = { OPEN: 'qabul ochiq', CLOSED: 'qabul yopilgan', FULL: "joy qolmagan" };
    return {
      topildi: clubs.length,
      ...(partial ? { izoh: "Barcha so'zlar birga topilmadi — ayrim so'zlar bo'yicha" } : {}),
      togaraklar: clubs.map((c) => ({
        slug: c.slug,
        nomi: c.title,
        url: `/clubs/${c.slug}`,
        qisqacha: c.shortDescription,
        format: MODE[c.mode],
        jadval: c.scheduleText || "ko'rsatilmagan",
        manzil: c.locationText || null,
        yosh: c.minAge || c.maxAge ? `${c.minAge ?? '?'}–${c.maxAge ?? '?'} yosh` : 'cheklanmagan',
        qabul: STATE[c.enrollment],
        bosh_joy: c.seatsLeft,
        rahbar: c.teacher ? `${c.teacher.firstName} ${c.teacher.lastName}` : null,
        namuna: c.isDemo || undefined,
      })),
      yozilish: "Ariza to'garak sahifasidagi \"To'garakka yozilish\" formasi orqali: ism, familiya, telefon va rozilik. AI ariza yubormaydi.",
    };
  }

  // Faqat ommaviy ma'lumot (saytdagi /teachers va /courses sahifalarida ham ko'rinadi): email, telefon, rol tafsilotlari yo'q
  async function platformaHaqida() {
    const teacherWhere = { role: 'TEACHER', isActive: true, courses: { some: { status: 'PUBLISHED' } } };
    const [categories, teachers, clubCount, courseCount, teacherCount] = await Promise.all([
      prisma.category.findMany({
        orderBy: { name: 'asc' },
        select: { name: true, courses: { where: { status: 'PUBLISHED' }, select: { title: true, slug: true }, orderBy: { title: 'asc' } } },
      }),
      prisma.user.findMany({
        where: teacherWhere,
        select: { id: true, firstName: true, lastName: true, bio: true, _count: { select: { courses: { where: { status: 'PUBLISHED' } } } } },
        orderBy: { firstName: 'asc' },
        take: 30,
      }),
      prisma.club.count({ where: { status: 'PUBLISHED' } }),
      prisma.course.count({ where: { status: 'PUBLISHED' } }),
      prisma.user.count({ where: teacherWhere }),
    ]);
    return {
      yonalishlar: categories.filter((c) => c.courses.length).map((c) => ({
        nomi: c.name,
        kurslar_soni: c.courses.length,
        kurslar: c.courses.slice(0, 12).map((k) => ({ nomi: k.title, url: `/courses/${k.slug}` })),
      })),
      oqituvchilar: teachers.map((t) => ({
        ism: `${t.firstName} ${t.lastName}`,
        url: `/teachers/${t.id}`,
        kurslari: t._count.courses,
        ...(t.bio ? { haqida: t.bio.slice(0, 160) } : {}),
      })),
      jami: {
        kurslar: courseCount,
        oqituvchilar: teacherCount,
        togaraklar: clubCount,
      },
      havolalar: { kurslar: '/courses', togaraklar: '/clubs', oqituvchilar: '/teachers' },
    };
  }

  // Butun sayt bo'yicha bitta so'rov: kurslar (+ mos darslar), to'garaklar, o'qituvchilar. Model bir qadamda hammasini oladi (tezroq).
  async function saytdanQidirish(raw) {
    const { soz } = z.object({ soz: z.string().trim().min(1).max(120) }).parse(raw);
    const variants = searchTerms(soz).flat();
    const text = (v) => ({ contains: escapeLike(v), mode: 'insensitive' });
    const [k, t, teachers] = await Promise.all([
      kurslarniQidirish({ soz }),
      togaraklarniQidirish({ soz }),
      variants.length
        ? prisma.user.findMany({
          where: { role: 'TEACHER', isActive: true, OR: variants.flatMap((v) => [{ firstName: text(v) }, { lastName: text(v) }, { bio: text(v) }]) },
          select: { id: true, firstName: true, lastName: true, bio: true },
          take: 4,
        })
        : [],
    ]);
    const jami = k.topildi + t.topildi + teachers.length;
    return {
      soz,
      topildi: jami,
      ...(jami ? {} : { izoh: "Saytda bu mavzu bo'yicha kurs, dars, to'garak yoki o'qituvchi topilmadi" }),
      kurslar: k.kurslar.map((c) => ({ nomi: c.nomi, url: c.url, kategoriya: c.kategoriya, qisqacha: c.qisqacha, mos_darslar: c.mos_darslar.map((l) => ({ nomi: l.nomi, url: l.url })) })),
      togaraklar: t.togaraklar.map((c) => ({ nomi: c.nomi, url: c.url, qisqacha: c.qisqacha, qabul: c.qabul })),
      oqituvchilar: teachers.map((u) => ({ ism: `${u.firstName} ${u.lastName}`, url: `/teachers/${u.id}`, ...(u.bio ? { haqida: u.bio.slice(0, 120) } : {}) })),
    };
  }

  const handlers = {
    togaraklarni_qidirish: togaraklarniQidirish, kurslarni_qidirish: kurslarniQidirish, kurs_darslari: kursDarslari,
    mening_kurslarim: meningKurslarim, platforma_haqida: platformaHaqida, saytdan_qidirish: saytdanQidirish,
  };

  return {
    found,
    foundClubs,
    async run(name, input) {
      const h = handlers[name];
      if (!h) return { xato: "Noma'lum asbob" };
      try {
        return await h(input || {});
      } catch (err) {
        if (err instanceof z.ZodError) return { xato: "Asbobga noto'g'ri ma'lumot berildi", tafsilot: err.issues.map((i) => i.message).slice(0, 3) };
        throw err;
      }
    },
  };
}

// AI ustozning ish doirasi — bazadagi yo'nalishlar (kategoriyalar) va nashr qilingan to'garaklar.
// Har so'rovda modelga beriladi: yangi kategoriya yoki to'garak qo'shilsa, AI uni darhol "o'z sohasi" deb biladi.
// Bir daqiqa keshlanadi (har xabarda bazaga ortiqcha so'rov yubormaslik uchun).
let scopeCache = null;
async function platformScope() {
  if (scopeCache && scopeCache.until > Date.now()) return scopeCache.value;
  const [categories, clubs] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: 'asc' }, select: { name: true, slug: true, _count: { select: { courses: { where: { status: 'PUBLISHED' } } } } } }),
    prisma.club.findMany({ where: { status: 'PUBLISHED' }, select: { title: true, slug: true }, orderBy: { title: 'asc' }, take: 30 }),
  ]);
  // Kursi yo'q kategoriya soha hisoblanmaydi — faqat haqiqatda o'qitilayotgan yo'nalishlar.
  // Havolalar: yo'nalish — katalog shu kategoriya filtri bilan, to'garak — o'z sahifasi
  const value = {
    yonalishlar: categories.filter((c) => c._count.courses > 0).map((c) => ({ nomi: c.name, kurslar: c._count.courses, url: `/courses?category=${c.slug}` })),
    togaraklar: clubs.map((c) => ({ nomi: c.title, url: `/clubs/${c.slug}` })),
  };
  scopeCache = { value, until: Date.now() + 60_000 };
  return value;
}

module.exports = { TOOLS, createToolRunner, platformScope, _resetScope: () => { scopeCache = null; } };
