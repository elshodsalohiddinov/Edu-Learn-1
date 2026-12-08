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

// ================= Email tasdiqlash =================

// Yangi bir martalik token yaratadi (eskilari bekor) va xat yuboradi.
// Bazada faqat SHA-256 hash saqlanadi. Natija: { sent, mode }
async function sendVerificationEmail(user) {
  const token = crypto.randomBytes(32).toString('hex');
  await prisma.$transaction([
    prisma.emailVerificationToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.emailVerificationToken.create({
      data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + VERIFY_TOKEN_HOURS * 3600 * 1000) },
    }),
  ]);
  const link = `${config.appUrl}/verify-email?token=${token}`;
  const r = await sendMail({
    to: user.email,
    subject: 'EduLearn — emailingizni tasdiqlang',
    ...actionEmail({
      title: 'Emailingizni tasdiqlang',
      intro: `Salom, ${user.firstName}! EduLearn'da ro'yxatdan o'tganingiz uchun rahmat. Email manzilingizni tasdiqlash uchun tugmani bosing.`,
      buttonText: 'Emailni tasdiqlash',
      link,
      note: `Havola ${VERIFY_TOKEN_HOURS} soat amal qiladi va bir marta ishlatiladi. Agar siz ro'yxatdan o'tmagan bo'lsangiz, xatni e'tiborsiz qoldiring.`,
    }),
  });
  return { sent: r.sent, mode: r.sent ? 'smtp' : r.mode };
}

// POST /api/v1/auth/verify-email — havola boshqa brauzerda ochilishi mumkin, shuning uchun kirish shart emas
async function verifyEmail(req, res) {
  const { token } = req.valid.body;
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { select: { id: true, isActive: true, emailVerified: true } } },
  });
  if (!record || record.usedAt || record.expiresAt < new Date() || !record.user.isActive) {
    throw new ApiError(400, "Tasdiqlash havolasi yaroqsiz yoki muddati o'tgan. Profilingizdan yangi havola so'rang.", undefined, 'VERIFY_TOKEN_INVALID');
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { emailVerified: true } }),
    prisma.emailVerificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    prisma.emailVerificationToken.deleteMany({ where: { userId: record.userId, usedAt: null } }),
  ]);
  sendSuccess(res, { message: 'Email tasdiqlandi. Rahmat!' });
}

// POST /api/v1/auth/resend-verification — faqat kirgan, hali tasdiqlanmagan foydalanuvchi; 60 soniyada bir marta
async function resendVerification(req, res) {
  const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, email: true, firstName: true, emailVerified: true } });
  if (user.emailVerified) throw new ApiError(400, 'Emailingiz allaqachon tasdiqlangan', undefined, 'ALREADY_VERIFIED');
  const last = await prisma.emailVerificationToken.findFirst({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } });
  const wait = last ? Math.ceil(VERIFY_RESEND_COOLDOWN_SEC - (Date.now() - last.createdAt.getTime()) / 1000) : 0;
  if (wait > 0) {
    res.set('Retry-After', String(wait));
    throw new ApiError(429, `Yangi xatni ${wait} soniyadan keyin so'rashingiz mumkin`, undefined, 'RESEND_COOLDOWN');
  }
  const verification = await sendVerificationEmail(user);
  sendSuccess(res, {
    verification,
    message: verification.sent
      ? 'Tasdiqlash xati yuborildi. Pochtangizni tekshiring.'
      : 'Xat yuborilmadi: server pochta (SMTP) sozlanmagan. Administratorga murojaat qiling.',
  });
}

// POST /api/v1/auth/login — talaba va o'qituvchilar uchun
async function login(req, res) {
  const { email, password } = req.valid.body;
  const user = await checkCredentials(email, password);
  if (!user.isActive) throw ApiError.forbidden('Akkauntingiz bloklangan. Administratorga murojaat qiling.');
  // Administrator oddiy kirish sahifasidan kirmaydi — faqat /admin (alohida endpoint)
  if (user.role === ROLES.SUPER_ADMIN) {
    throw ApiError.forbidden('Administrator hisobi bilan /admin sahifasi orqali kiring.');
  }

  // Rol PAROLDAN emas, bazadagi `role` maydonidan olinadi
  await signIn(res, user);
  sendSuccess(res, { user: publicUser(user) });
}

// POST /api/v1/auth/admin/login — faqat SUPER_ADMIN ("EduLearn Control Center")
async function adminLogin(req, res) {
  const { email, password } = req.valid.body;
  const user = await checkCredentials(email, password);
  // Admin bo'lmagan akkaunt uchun ham xuddi shu umumiy xabar — admin email'larini taxmin qilib bo'lmaydi
  if (user.role !== ROLES.SUPER_ADMIN) throw ApiError.unauthorized('Email yoki parol noto\'g\'ri');
  if (!user.isActive) throw ApiError.forbidden('Akkaunt bloklangan.');

  await signIn(res, user);
  sendSuccess(res, { user: publicUser(user) });
}

// POST /api/v1/auth/teacher/login — o'qituvchilar paneli uchun alohida kirish (faqat TEACHER).
// O'qituvchi oddiy /auth/login orqali ham kira oladi; bu sahifa — qulaylik va aniq ajratish uchun.
// Boshqa rol uchun ham umumiy xabar — kim o'qituvchi ekanini taxmin qilib bo'lmaydi.
async function teacherLogin(req, res) {
  const { email, password } = req.valid.body;
  const user = await checkCredentials(email, password);
  if (user.role !== ROLES.TEACHER) throw ApiError.unauthorized('Email yoki parol noto\'g\'ri');
  if (!user.isActive) throw ApiError.forbidden('Akkaunt bloklangan.');

  await signIn(res, user);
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
