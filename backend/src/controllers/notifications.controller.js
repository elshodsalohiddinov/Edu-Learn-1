// Sayt ichidagi bildirishnomalar: faqat o'ziniki (boshqaning bildirishnomasi — 404).
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { sendSuccess, paginate, pageMeta } = require('../utils/http');

const toNote = (n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, link: n.link, readAt: n.readAt, createdAt: n.createdAt });

// GET /api/v1/notifications?unread=true
async function list(req, res) {
  const q = req.valid.query;
  const page = paginate(q);
  const where = { userId: req.user.id, ...(q.unread ? { readAt: null } : {}) };
  const [rows, total, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip: page.skip, take: page.take }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: req.user.id, readAt: null } }),
  ]);
  sendSuccess(res, rows.map(toNote), { meta: { ...pageMeta(page, total), unread } });
}

// GET /api/v1/notifications/unread-count — qo'ng'iroqcha uchun yengil so'rov
async function unreadCount(req, res) {
  sendSuccess(res, { unread: await prisma.notification.count({ where: { userId: req.user.id, readAt: null } }) });
}

// PATCH /api/v1/notifications/:notificationId/read
async function markRead(req, res) {
  const id = req.valid.params.notificationId;
  const upd = await prisma.notification.updateMany({ where: { id, userId: req.user.id, readAt: null }, data: { readAt: new Date() } });
  if (!upd.count) {
    const exists = await prisma.notification.findFirst({ where: { id, userId: req.user.id }, select: { id: true } });
    if (!exists) throw ApiError.notFound('Bildirishnoma topilmadi');
  }
  sendSuccess(res, { id, read: true });
}

// POST /api/v1/notifications/read-all
async function readAll(req, res) {
  const r = await prisma.notification.updateMany({ where: { userId: req.user.id, readAt: null }, data: { readAt: new Date() } });
  sendSuccess(res, { updated: r.count });
}

module.exports = { list, unreadCount, markRead, readAll };
