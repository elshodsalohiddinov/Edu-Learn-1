// Rollar bitta joyda — matnni qo'lda yozib xato qilmaslik uchun.
const ROLES = Object.freeze({
  STUDENT: 'STUDENT',
  TEACHER: 'TEACHER',
  SUPER_ADMIN: 'SUPER_ADMIN',
});

// Prisma `select` — faqat xavfsiz maydonlar
const PUBLIC_USER_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
  bio: true,
  avatarUrl: true,
  isActive: true,
  provider: true,
  emailVerified: true,
  lastLoginAt: true,
  createdAt: true,
};

// Ichki select: parol hash'i va Google ID faqat "bor/yo'q" belgisini hisoblash uchun olinadi
const USER_WITH_FLAGS_SELECT = { ...PUBLIC_USER_SELECT, passwordHash: true, googleSub: true };

// Foydalanuvchini javobga qo'shishdan oldin maxfiy maydonlarni olib tashlaydi.
// passwordHash va googleSub HECH QACHON frontendga yuborilmaydi — faqat hasPassword / googleLinked.
function publicUser(user) {
  if (!user) return null;
  const { passwordHash, googleSub, ...rest } = user;
  const flags = {};
  if (passwordHash !== undefined) flags.hasPassword = Boolean(passwordHash);
  if (googleSub !== undefined) flags.googleLinked = Boolean(googleSub);
  return { ...rest, ...flags };
}

// Boshqa foydalanuvchilarga ko'rinadigan (email'siz) qisqa ma'lumot
const TEACHER_BRIEF_SELECT = { id: true, firstName: true, lastName: true, avatarUrl: true, bio: true };

module.exports = { ROLES, publicUser, PUBLIC_USER_SELECT, USER_WITH_FLAGS_SELECT, TEACHER_BRIEF_SELECT };
