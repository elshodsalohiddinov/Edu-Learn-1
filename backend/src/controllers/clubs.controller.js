// To'garaklar: ochiq katalog, ariza yuborish, talabaning arizalari, o'qituvchi va admin boshqaruvi.
// Shaxsiy ma'lumot (telefon, email) faqat ariza egasiga, to'garak o'qituvchisiga va adminga qaytadi.
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { sendSuccess, paginate, pageMeta } = require('../utils/http');
const { escapeLike, searchTerms } = require('../utils/search');
const { uniqueSlug } = require('../utils/slugify');
const { audit } = require('../services/audit');
const { notifySafe } = require('../services/notify');
const C = require('../services/clubs');

const skipTake = (pg) => { const { skip, take } = paginate(pg); return { skip, take }; };

// ---------- Ochiq katalog ----------
function searchWhere(search) {
  const terms = searchTerms(search || '');
  if (!terms.length) return {};
  return {
    AND: terms.map((variants) => ({
      OR: variants.flatMap((v) => {
        const c = { contains: escapeLike(v), mode: 'insensitive' };
        return [{ title: c }, { shortDescription: c }, { description: c }, { category: { name: c } }, { teacher: { OR: [{ firstName: c }, { lastName: c }] } }];
      }),
    })),
  };
}

// GET /clubs — faqat nashr qilinganlar
async function list(req, res) {
  const { search, mode, category, open, ...pg } = req.valid.query;
  const where = {
    status: 'PUBLISHED',
    ...(mode ? { mode } : {}),
    ...(category ? { category: { slug: category } } : {}),
    ...(open ? { enrollmentOpen: true } : {}),
    ...searchWhere(search),
  };
  const [rows, total] = await Promise.all([
    prisma.club.findMany({ where, include: C.CLUB_INCLUDE, orderBy: [{ enrollmentOpen: 'desc' }, { createdAt: 'desc' }], ...skipTake(pg) }),
    prisma.club.count({ where }),
  ]);
  let clubs = await C.toClubs(rows);
  // "Faqat ochiq" filtrida to'lganlar ham chiqmaydi
  if (open) clubs = clubs.filter((c) => c.enrollment === 'OPEN');
  sendSuccess(res, clubs, { meta: pageMeta(pg, total) });
}

// GET /clubs/:slug — nashr qilingan; qoralamani faqat admin va rahbar o'qituvchi ko'radi (oldindan ko'rish)
async function getOne(req, res) {
  const club = await prisma.club.findUnique({ where: { slug: req.valid.params.slug }, include: C.CLUB_INCLUDE });
  const u = req.user;
  const canPreview = u && (u.role === 'SUPER_ADMIN' || (u.role === 'TEACHER' && club?.teacherId === u.id));
  if (!club || (club.status !== 'PUBLISHED' && !canPreview)) throw ApiError.notFound("To'garak topilmadi");
  const approved = (await C.approvedCounts([club.id])).get(club.id) || 0;
  const data = C.toClub(club, approved, { full: true });
  data.status = club.status;
  // Kirgan talabaning shu to'garakdagi faol arizasi (forma o'rniga holat ko'rsatiladi)
  if (u?.role === 'STUDENT') {
    const mine = await prisma.clubApplication.findFirst({
      where: { clubId: club.id, userId: u.id, status: { in: ['PENDING', 'APPROVED'] } },
      select: { id: true, code: true, status: true, createdAt: true },
    });
    data.myApplication = mine;
  }
  sendSuccess(res, data);
}

// POST /clubs/:id/applications — mehmon yoki talaba
async function apply(req, res) {
  const { id } = req.valid.params;
  const b = req.valid.body;
  const u = req.user;
  if (b.website) throw ApiError.badRequest("So'rov rad etildi"); // honeypot: bot
  if (u && u.role !== 'STUDENT') throw ApiError.forbidden("To'garakka ariza talaba yoki mehmon sifatida yuboriladi");

  const club = await prisma.club.findUnique({ where: { id } });
  if (!club || club.status !== 'PUBLISHED') throw ApiError.notFound("To'garak topilmadi");
  const approved = (await C.approvedCounts([club.id])).get(club.id) || 0;
  const state = C.enrollmentState(club, approved);
  if (state === 'CLOSED') throw ApiError.conflict('Qabul yopilgan');
  if (state === 'FULL') throw ApiError.conflict("Bo'sh joy qolmagan");

  let app;
  try {
    app = await prisma.clubApplication.create({
      data: {
        code: C.newCode(),
        clubId: club.id,
        userId: u?.id ?? null,
        firstName: b.firstName,
        lastName: b.lastName,
        phone: b.phone,
        email: b.email,
        ageGroup: b.ageGroup,
        note: b.note,
        consentAt: new Date(),
        dedupeKey: C.dedupeKey(club.id, b.firstName, b.lastName, b.phone),
      },
      select: { id: true, code: true, status: true, createdAt: true },
    });
  } catch (err) {
    if (err.code === 'P2002') throw ApiError.conflict("Bu to'garakka arizangiz allaqachon yuborilgan va ko'rib chiqilmoqda");
    throw err;
  }

  // Sayt ichidagi xabar: rahbar o'qituvchi va adminlarga (telefon xabarga yozilmaydi)
  const body = `${b.firstName} ${b.lastName.charAt(0)}. ariza yubordi · ${app.code}`;
  if (club.teacherId) notifySafe([club.teacherId], { type: 'CLUB_APPLICATION_NEW', title: `Yangi to'garak arizasi: ${club.title}`, body, link: '/teacher/club-applications', dedupeKey: `club-app-${app.id}` });
  notifySafe(await C.adminIds(), { type: 'CLUB_APPLICATION_NEW', title: `Yangi to'garak arizasi: ${club.title}`, body, link: '/admin/club-applications', dedupeKey: `club-app-${app.id}` });

  sendSuccess(res, { ...app, club: { id: club.id, title: club.title, slug: club.slug } }, { status: 201 });
}

// ---------- Talaba ----------
const APP_PUBLIC = {
  id: true, code: true, status: true, firstName: true, lastName: true, phone: true, email: true, ageGroup: true, note: true,
  decisionNote: true, reviewedAt: true, createdAt: true,
  club: { select: { id: true, slug: true, title: true, mode: true, scheduleText: true, locationText: true } },
};

