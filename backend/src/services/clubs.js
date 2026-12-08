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

