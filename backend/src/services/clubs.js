// To'garaklar biznes qoidalari (bitta joyda): qabul holati, ariza raqami, takrorni aniqlash,
// holat o'tishlari va joylar sonini hisobga olib qabul qilish (bir vaqtdagi so'rovlarda ham ortiqcha qabul yo'q).
const crypto = require('node:crypto');
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { audit } = require('./audit');
const { notifySafe } = require('./notify');

const CLUB_INCLUDE = {
  category: { select: { id: true, name: true, slug: true } },
  teacher: { select: { id: true, firstName: true, lastName: true, avatarUrl: true, bio: true } },
};

const STATUS_LABEL = { PENDING: "Ko'rib chiqilmoqda", APPROVED: 'Qabul qilindi', REJECTED: 'Rad etildi', CANCELLED: 'Bekor qilindi' };

// Faqat qabul qilinganlar joy egallaydi (kutilayotgan, rad etilgan, bekor qilinganlar — yo'q)
async function approvedCounts(clubIds, db = prisma) {
  if (!clubIds.length) return new Map();
  const rows = await db.clubApplication.groupBy({ by: ['clubId'], where: { clubId: { in: clubIds }, status: 'APPROVED' }, _count: { _all: true } });
  return new Map(rows.map((r) => [r.clubId, r._count._all]));
}

// OPEN — ariza qabul qilinadi; CLOSED — qabul yopiq/nashr qilinmagan; FULL — joy qolmagan
function enrollmentState(club, approved) {
  if (club.status !== 'PUBLISHED' || !club.enrollmentOpen) return 'CLOSED';
  if (club.capacity != null && approved >= club.capacity) return 'FULL';
  return 'OPEN';
}

function toClub(club, approved = 0, { full = false } = {}) {
  return {
    id: club.id,
    slug: club.slug,
    title: club.title,
    shortDescription: club.shortDescription,
    ...(full ? { description: club.description } : {}),
    category: club.category || null,
    teacher: club.teacher ? { id: club.teacher.id, firstName: club.teacher.firstName, lastName: club.teacher.lastName, avatarUrl: club.teacher.avatarUrl, ...(full ? { bio: club.teacher.bio } : {}) } : null,
    coverUrl: club.coverUrl,
    mode: club.mode,
    locationText: club.locationText,
    scheduleText: club.scheduleText,
    minAge: club.minAge,
    maxAge: club.maxAge,
    capacity: club.capacity,
    seatsLeft: club.capacity != null ? Math.max(0, club.capacity - approved) : null,
    enrollment: enrollmentState(club, approved),
    isDemo: club.isDemo,
  };
}

async function toClubs(rows) {
  const counts = await approvedCounts(rows.map((c) => c.id));
  return rows.map((c) => toClub(c, counts.get(c.id) || 0));
}

// Ariza raqami: "TG-" + 8 ta tasodifiy belgi (chalkash 0/O, 1/I yo'q). Ketma-ket emas — taxmin qilib bo'lmaydi.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
function newCode() {
  const bytes = crypto.randomBytes(8);
  return `TG-${[...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('')}`;
}

// Bitta odam = bitta to'garak + ism + familiya + telefon (katta-kichik harf farqi yo'q). Telefon o'zi saqlanadigan kalit emas.
const dedupeKey = (clubId, firstName, lastName, phone) => crypto.createHash('sha256')
  .update(`${clubId}|${firstName.toLocaleLowerCase('uz')}|${lastName.toLocaleLowerCase('uz')}|${phone}`).digest('hex');

async function adminIds() {
  const rows = await prisma.user.findMany({ where: { role: 'SUPER_ADMIN', isActive: true }, select: { id: true } });
  return rows.map((r) => r.id);
}

// Ko'rib chiquvchi (admin yoki to'garak o'qituvchisi) uchun ruxsat etilgan o'tishlar
const REVIEW_TRANSITIONS = { PENDING: ['APPROVED', 'REJECTED'], APPROVED: ['CANCELLED'] };

// Arizani ko'rib chiqish. scopeTeacherId berilsa — faqat shu o'qituvchining to'garagi (boshqasi 404, borligi oshkor bo'lmaydi).
async function decide({ actor, appId, status, note, scopeTeacherId = null }) {
  const result = await prisma.$transaction(async (tx) => {
    const app = await tx.clubApplication.findUnique({ where: { id: appId }, include: { club: true } });
    if (!app || (scopeTeacherId && app.club.teacherId !== scopeTeacherId)) throw ApiError.notFound('Ariza topilmadi');
    // To'garak qatorini qulflaymiz: bir vaqtda ikki "qabul qilish" kelsa, ular navbat bilan bajariladi
    await tx.$queryRaw`SELECT id FROM clubs WHERE id = ${app.clubId} FOR UPDATE`;
    const cur = await tx.clubApplication.findUnique({ where: { id: appId } });
    if (!(REVIEW_TRANSITIONS[cur.status] || []).includes(status)) {
      throw ApiError.conflict(`"${STATUS_LABEL[cur.status]}" holatidagi arizani "${STATUS_LABEL[status]}" holatiga o'tkazib bo'lmaydi`);
    }
    if (status === 'APPROVED' && app.club.capacity != null) {
      const taken = await tx.clubApplication.count({ where: { clubId: app.clubId, status: 'APPROVED' } });
      if (taken >= app.club.capacity) throw ApiError.conflict("Bo'sh joy qolmagan: to'garak to'lgan");
    }
    const updated = await tx.clubApplication.update({
      where: { id: appId },
      data: { status, reviewedById: actor.id, reviewedAt: new Date(), decisionNote: note ?? null },
    });
    // Audit: shaxsiy ma'lumotsiz — faqat ariza raqami va holatlar
    await audit(tx, { actorId: actor.id, targetUserId: app.userId, action: `CLUB_APP_${status}`, oldValue: `${cur.status} ${app.code}`, newValue: `${status} club#${app.clubId}` });
    return { updated, club: app.club };
  });
  if (result.updated.userId && status !== 'CANCELLED') {
    notifySafe([result.updated.userId], {
      type: 'CLUB_APPLICATION_DECIDED',
      title: status === 'APPROVED' ? `Arizangiz qabul qilindi: ${result.club.title}` : `Arizangiz rad etildi: ${result.club.title}`,
      body: note || (status === 'APPROVED' ? "Mashg'ulot jadvali to'garak sahifasida." : "Boshqa to'garaklarni ko'rib chiqishingiz mumkin."),
      link: '/student/club-applications',
    });
  }
  return result.updated;
}

module.exports = { CLUB_INCLUDE, STATUS_LABEL, approvedCounts, enrollmentState, toClub, toClubs, newCode, dedupeKey, adminIds, decide };
