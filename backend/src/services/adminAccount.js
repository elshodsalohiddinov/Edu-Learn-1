// Super admin akkauntini yaratish qoidalari (CLI va seed bitta joydan foydalanadi).
// Admin hech qachon ommaviy ro'yxatdan o'tish orqali yaratilmaydi va paroli kodda yozilmaydi.
const bcrypt = require('bcryptjs');
const prisma = require('../lib/prisma');

// Hamma biladigan "oson" parollar — ular bilan admin yaratilmaydi
const WEAK_PASSWORDS = ['admin12345', 'parol12345', 'password123', 'qwerty12345', '123456789012'];

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

// Admin paroli: kamida 12 belgi, harf va raqam, mashhur parollar ro'yxatida bo'lmasin
function adminPasswordProblem(password) {
  if (!password) return 'ADMIN_PASSWORD berilmagan';
  if (password.length < 12) return 'ADMIN_PASSWORD kamida 12 ta belgidan iborat bo\'lishi kerak';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'ADMIN_PASSWORD da harf va raqam bo\'lishi kerak';
  if (WEAK_PASSWORDS.includes(password.toLowerCase())) return 'ADMIN_PASSWORD juda oson, boshqasini tanlang';
  return null;
}

// Agar shu email bilan foydalanuvchi bo'lsa — hech narsa o'zgartirmaydi (oddiy akkauntni jimgina admin qilmaymiz)
async function createSuperAdmin({ email, password, firstName = 'Super', lastName = 'Admin' }) {
  const normalized = normalizeEmail(email);
  if (!normalized || !normalized.includes('@')) throw new Error('ADMIN_EMAIL noto\'g\'ri');
  const problem = adminPasswordProblem(password);
  if (problem) throw new Error(problem);

  const existing = await prisma.user.findUnique({ where: { email: normalized } });
  if (existing) {
    if (existing.role === 'SUPER_ADMIN') return { created: false, user: existing };
    throw new Error(`${normalized} oddiy foydalanuvchi sifatida mavjud. Uni super admin qilish: npm run admin:create -- --promote (yoki boshqa email tanlang).`);
  }

  const user = await prisma.user.create({
    data: {
      firstName,
      lastName,
      email: normalized,
      passwordHash: await bcrypt.hash(password, 10),
      role: 'SUPER_ADMIN',
      provider: 'PASSWORD',
      emailVerified: true,
    },
  });
  return { created: true, user };
}

