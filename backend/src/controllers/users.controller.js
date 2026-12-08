// Joriy foydalanuvchining profili.
const bcrypt = require('bcryptjs');
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/http');
const { USER_WITH_FLAGS_SELECT, publicUser } = require('../utils/roles');
const { setAuthCookie } = require('../middleware/auth');

// GET /api/v1/users/me
async function getMe(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { ...USER_WITH_FLAGS_SELECT, _count: { select: { enrollments: true, courses: true } } },
  });
  sendSuccess(res, { user: publicUser(user) }); // hasPassword / googleLinked belgilari bilan
}

// PATCH /api/v1/users/me — ism, familiya, bio, avatar. Email va rolni bu yerdan o'zgartirib bo'lmaydi.
async function updateMe(req, res) {
  const data = req.valid.body;
  if (!Object.keys(data).length) throw ApiError.unprocessable('O\'zgartirish uchun maydon yuborilmadi');
  const user = await prisma.user.update({ where: { id: req.user.id }, data, select: USER_WITH_FLAGS_SELECT });
  sendSuccess(res, { user: publicUser(user) });
}

// PATCH /api/v1/users/me/password
async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.valid.body;
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  // Google orqali ochilgan akkauntda parol yo'q — avval "Parolni unutdingizmi?" orqali parol o'rnatiladi
  if (!user.passwordHash) {
    throw ApiError.unprocessable("Akkauntingizda parol yo'q (Google orqali kirgansiz). «Parolni unutdingizmi?» orqali parol o'rnating.");
  }
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw ApiError.unprocessable('Joriy parol noto\'g\'ri', [{ field: 'currentPassword', message: 'Joriy parol noto\'g\'ri' }]);
  }
  // Boshqa qurilmalardagi sessiyalar bekor bo'ladi; joriy qurilmaga yangi token beriladi (foydalanuvchi chiqib ketmaydi)
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 10), passwordChangedAt: new Date(), tokenVersion: { increment: 1 } },
  });
  setAuthCookie(res, updated);
  res.status(204).end();
}

module.exports = { getMe, updateMe, changePassword };
