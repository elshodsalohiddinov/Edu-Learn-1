// Ro'yxatdan o'tish, kirish (oddiy va admin), Google orqali kirish, parolni tiklash, chiqish.
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/http');
const { ROLES, publicUser } = require('../utils/roles');
const { setAuthCookie, clearAuthCookie } = require('../middleware/auth');
const google = require('../services/google');
const { sendMail, actionEmail } = require('../services/mailer');

const BCRYPT_ROUNDS = 10;
const RESET_TOKEN_MINUTES = 30;
const VERIFY_TOKEN_HOURS = 24;
const VERIFY_RESEND_COOLDOWN_SEC = 60;
const OAUTH_COOKIE = 'edulearn_oauth';
const OAUTH_COOKIE_PATH = '/api/v1/auth/google';

// Mavjud bo'lmagan email bilan kirishda ham bcrypt ishlashi uchun soxta hash —
// aks holda javob vaqtidan "bunday email bor/yo'q"ligini bilib olish mumkin bo'lardi.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_ROUNDS);

const HOME_BY_ROLE = { STUDENT: '/student/dashboard', TEACHER: '/teacher/dashboard', SUPER_ADMIN: '/admin/dashboard' };
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

// Muvaffaqiyatli kirish: cookie qo'yiladi va oxirgi kirish vaqti yangilanadi
async function signIn(res, user) {
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  setAuthCookie(res, user);
}

// Email + parolni tekshiradi. Xato bo'lsa umumiy xabar (qaysi biri xatoligini aytmaymiz).
// Google orqali ochilgan akkauntda parol yo'q (passwordHash = null) — u ham "noto'g'ri" deb hisoblanadi.
async function checkCredentials(email, password) {
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !user.passwordHash || !ok) throw ApiError.unauthorized('Email yoki parol noto\'g\'ri');
  return user;
}

// POST /api/v1/auth/register
async function register(req, res) {
  const { firstName, lastName, email, password } = req.valid.body;

  const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) throw ApiError.conflict('Bu email bilan allaqachon ro\'yxatdan o\'tilgan');

  // Parol ochiq holda saqlanmaydi — faqat bcrypt hash
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await prisma.user.create({
    // Rol har doim STUDENT. O'qituvchi rolini faqat super admin beradi.
    data: { firstName, lastName, email, passwordHash, role: ROLES.STUDENT, provider: 'PASSWORD', lastLoginAt: new Date() },
  });

  setAuthCookie(res, user);
  // Tasdiqlash xati. Natija halol qaytariladi: SMTP sozlanmagan bo'lsa "sent: false" (soxta "yuborildi" yo'q).
  const verification = await sendVerificationEmail(user);
  sendSuccess(res, { user: publicUser(user), verification }, { status: 201 });
}

// POST /api/v1/auth/login
async function login(req, res) {
  const { email, password } = req.valid.body;
  const user = await prisma.user.findUnique({ where: { email } });

  const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  // Email yoki parol — qaysi biri xatoligini aytmaymiz (xavfsizlik)
  if (!user || !ok) throw ApiError.unauthorized('Email yoki parol noto\'g\'ri');
  if (!user.isActive) throw ApiError.forbidden('Akkauntingiz bloklangan. Administratorga murojaat qiling.');

  // Rol PAROLDAN emas, bazadagi `role` maydonidan olinadi
  setAuthCookie(res, user);
  sendSuccess(res, { user: publicUser(user) });
}

// POST /api/v1/auth/logout
function logout(_req, res) {
  clearAuthCookie(res);
  res.status(204).end();
}

// GET /api/v1/auth/me — sahifa yangilanganda frontend kim kirganini shu orqali biladi
function me(req, res) {
  sendSuccess(res, { user: req.user });
}

module.exports = { register, login, logout, me };
