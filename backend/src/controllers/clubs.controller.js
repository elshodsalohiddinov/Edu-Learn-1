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

async function myApplications(req, res) {
  const rows = await prisma.clubApplication.findMany({ where: { userId: req.user.id }, select: APP_PUBLIC, orderBy: { createdAt: 'desc' }, take: 100 });
  sendSuccess(res, rows);
}

async function cancelMine(req, res) {
  const app = await prisma.clubApplication.findFirst({ where: { id: req.valid.params.id, userId: req.user.id } });
  if (!app) throw ApiError.notFound('Ariza topilmadi');
  if (!['PENDING', 'APPROVED'].includes(app.status)) throw ApiError.conflict(`"${C.STATUS_LABEL[app.status]}" holatidagi arizani bekor qilib bo'lmaydi`);
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.clubApplication.update({ where: { id: app.id }, data: { status: 'CANCELLED' }, select: APP_PUBLIC });
    await audit(tx, { actorId: req.user.id, targetUserId: req.user.id, action: 'CLUB_APP_CANCELLED_BY_USER', oldValue: `${app.status} ${app.code}`, newValue: `CANCELLED club#${app.clubId}` });
    return row;
  });
  sendSuccess(res, updated);
}

// ---------- Ko'rib chiquvchilar uchun ro'yxat (o'qituvchi: faqat o'z to'garaklari) ----------
const APP_REVIEW = {
  id: true, code: true, status: true, firstName: true, lastName: true, phone: true, email: true, ageGroup: true, note: true,
  decisionNote: true, reviewedAt: true, createdAt: true, userId: true,
  club: { select: { id: true, slug: true, title: true, capacity: true } },
  reviewedBy: { select: { firstName: true, lastName: true } },
};

async function listApplications(req, res, scopeTeacherId) {
  const { status, clubId, search, ...pg } = req.valid.query;
  const terms = (search || '').split(/\s+/).filter(Boolean).slice(0, 4);
  const where = {
    ...(status ? { status } : {}),
    ...(clubId ? { clubId } : {}),
    ...(scopeTeacherId ? { club: { teacherId: scopeTeacherId } } : {}),
    ...(terms.length ? {
      AND: terms.map((t) => {
        const c = { contains: escapeLike(t), mode: 'insensitive' };
        const digits = t.replace(/\D/g, '');
        return { OR: [{ firstName: c }, { lastName: c }, { code: c }, ...(digits.length >= 4 ? [{ phone: { contains: digits } }] : [])] };
      }),
    } : {}),
  };
  const [rows, total, counts] = await Promise.all([
    prisma.clubApplication.findMany({ where, select: APP_REVIEW, orderBy: { createdAt: 'desc' }, ...skipTake(pg) }),
    prisma.clubApplication.count({ where }),
    prisma.clubApplication.groupBy({ by: ['status'], where: { ...where, status: undefined }, _count: { _all: true } }),
  ]);
  const byStatus = Object.fromEntries(counts.map((c) => [c.status, c._count._all]));
  sendSuccess(res, rows, { meta: { ...pageMeta(pg, total), byStatus } });
}

// ---------- O'qituvchi ----------
async function teacherClubs(req, res) {
  const rows = await prisma.club.findMany({ where: { teacherId: req.user.id }, include: C.CLUB_INCLUDE, orderBy: { createdAt: 'desc' } });
  const clubs = await C.toClubs(rows);
  const pending = await prisma.clubApplication.groupBy({ by: ['clubId'], where: { clubId: { in: rows.map((r) => r.id) }, status: 'PENDING' }, _count: { _all: true } });
  const pm = new Map(pending.map((p) => [p.clubId, p._count._all]));
  sendSuccess(res, clubs.map((c, i) => ({ ...c, status: rows[i].status, enrollmentOpen: rows[i].enrollmentOpen, pendingCount: pm.get(c.id) || 0 })));
}

async function teacherUpdateClub(req, res) {
  const club = await prisma.club.findFirst({ where: { id: req.valid.params.id, teacherId: req.user.id } });
  if (!club) throw ApiError.notFound("To'garak topilmadi");
  const row = await prisma.club.update({ where: { id: club.id }, data: req.valid.body, include: C.CLUB_INCLUDE });
  sendSuccess(res, C.toClub(row, 0, { full: true }));
}

const teacherApplications = (req, res) => listApplications(req, res, req.user.id);

async function teacherDecide(req, res) {
  const row = await C.decide({ actor: req.user, appId: req.valid.params.id, ...req.valid.body, scopeTeacherId: req.user.id });
  sendSuccess(res, row);
}

// ---------- Admin ----------
async function assertTeacher(teacherId) {
  if (!teacherId) return;
  const t = await prisma.user.findUnique({ where: { id: teacherId }, select: { role: true, isActive: true } });
  if (!t || t.role !== 'TEACHER' || !t.isActive) {
    throw ApiError.unprocessable("Ma'lumotlar noto'g'ri", [{ field: 'teacherId', message: "Faqat faol o'qituvchini biriktirish mumkin" }]);
  }
}

async function adminClubs(req, res) {
  const { status, search, ...pg } = req.valid.query;
  const where = { ...(status ? { status } : {}), ...searchWhere(search) };
  const [rows, total] = await Promise.all([
    prisma.club.findMany({ where, include: { ...C.CLUB_INCLUDE, _count: { select: { applications: true } } }, orderBy: { createdAt: 'desc' }, ...skipTake(pg) }),
    prisma.club.count({ where }),
  ]);
  const clubs = await C.toClubs(rows);
  sendSuccess(res, clubs.map((c, i) => ({
    ...c, description: rows[i].description, status: rows[i].status, enrollmentOpen: rows[i].enrollmentOpen,
    categoryId: rows[i].categoryId, teacherId: rows[i].teacherId, applicationCount: rows[i]._count.applications,
  })), { meta: pageMeta(pg, total) });
}

async function adminCreateClub(req, res) {
  const data = req.valid.body;
  await assertTeacher(data.teacherId);
  const slug = await uniqueSlug(data.title, async (s) => Boolean(await prisma.club.findUnique({ where: { slug: s } })));
  const row = await prisma.$transaction(async (tx) => {
    const club = await tx.club.create({ data: { ...data, slug }, include: C.CLUB_INCLUDE });
    await audit(tx, { actorId: req.user.id, targetUserId: data.teacherId, action: 'CLUB_CREATED', newValue: `club#${club.id} ${club.status}` });
    return club;
  });
  sendSuccess(res, C.toClub(row, 0, { full: true }), { status: 201 });
}

async function adminUpdateClub(req, res) {
  const { id } = req.valid.params;
  const data = req.valid.body;
  const old = await prisma.club.findUnique({ where: { id } });
  if (!old) throw ApiError.notFound("To'garak topilmadi");
  if (data.teacherId !== undefined) await assertTeacher(data.teacherId);
  const min = data.minAge !== undefined ? data.minAge : old.minAge;
  const max = data.maxAge !== undefined ? data.maxAge : old.maxAge;
  if (min != null && max != null && min > max) throw ApiError.unprocessable("Ma'lumotlar noto'g'ri", [{ field: 'maxAge', message: "Minimal yosh maksimaldan katta bo'lmasin" }]);
  if (data.capacity != null) {
    const taken = (await C.approvedCounts([id])).get(id) || 0;
    if (data.capacity < taken) throw ApiError.unprocessable("Ma'lumotlar noto'g'ri", [{ field: 'capacity', message: `Allaqachon ${taken} kishi qabul qilingan — joylar soni undan kam bo'lmasin` }]);
  }
  const row = await prisma.$transaction(async (tx) => {
    const club = await tx.club.update({ where: { id }, data, include: C.CLUB_INCLUDE });
    if (data.teacherId !== undefined && data.teacherId !== old.teacherId) {
      await audit(tx, { actorId: req.user.id, targetUserId: data.teacherId, action: 'CLUB_TEACHER_ASSIGNED', oldValue: `club#${id} teacher#${old.teacherId ?? '-'}`, newValue: `teacher#${data.teacherId ?? '-'}` });
    }
    if (data.status && data.status !== old.status) {
      await audit(tx, { actorId: req.user.id, action: 'CLUB_STATUS', oldValue: `club#${id} ${old.status}`, newValue: data.status });
    }
    return club;
  });
  const approved = (await C.approvedCounts([id])).get(id) || 0;
  sendSuccess(res, { ...C.toClub(row, approved, { full: true }), status: row.status, enrollmentOpen: row.enrollmentOpen });
}

// O'chirish: arizasi bo'lsa — faqat arxivlanadi (ariza tarixi yo'qolmaydi)
async function adminDeleteClub(req, res) {
  const { id } = req.valid.params;
  const club = await prisma.club.findUnique({ where: { id }, include: { _count: { select: { applications: true } } } });
  if (!club) throw ApiError.notFound("To'garak topilmadi");
  const archived = club._count.applications > 0;
  await prisma.$transaction(async (tx) => {
    if (archived) await tx.club.update({ where: { id }, data: { status: 'ARCHIVED', enrollmentOpen: false } });
    else await tx.club.delete({ where: { id } });
    await audit(tx, { actorId: req.user.id, action: archived ? 'CLUB_ARCHIVED' : 'CLUB_DELETED', oldValue: `club#${id} ${club.status}` });
  });
  sendSuccess(res, { id, archived });
}

const adminApplications = (req, res) => listApplications(req, res, null);

async function adminDecide(req, res) {
  sendSuccess(res, await C.decide({ actor: req.user, appId: req.valid.params.id, ...req.valid.body }));
}

// GET /admin/clubs/statistics — haqiqiy agregatlar
async function adminStats(_req, res) {
  const [clubs, apps, top] = await Promise.all([
    prisma.club.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.clubApplication.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.club.findMany({
      where: { status: 'PUBLISHED' },
      select: { id: true, title: true, slug: true, capacity: true, _count: { select: { applications: true } } },
      orderBy: { applications: { _count: 'desc' } },
      take: 6,
    }),
  ]);
  const a = Object.fromEntries(apps.map((x) => [x.status, x._count._all]));
  const decided = (a.APPROVED || 0) + (a.REJECTED || 0);
  const approvedBy = await C.approvedCounts(top.map((t) => t.id));
  sendSuccess(res, {
    clubs: Object.fromEntries(clubs.map((x) => [x.status, x._count._all])),
    applications: a,
    approvalRate: decided ? Math.round(((a.APPROVED || 0) / decided) * 100) : null,
    top: top.map((t) => ({ id: t.id, title: t.title, slug: t.slug, capacity: t.capacity, applications: t._count.applications, approved: approvedBy.get(t.id) || 0 })),
  });
}

module.exports = {
  list, getOne, apply, myApplications, cancelMine,
  teacherClubs, teacherUpdateClub, teacherApplications, teacherDecide,
  adminClubs, adminCreateClub, adminUpdateClub, adminDeleteClub, adminApplications, adminDecide, adminStats,
};
