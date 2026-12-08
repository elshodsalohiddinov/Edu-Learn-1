// Loyiha egasining akkauntlarini .env dan tayyorlash (CLI: npm run accounts:setup).
//   - super admin (ADMIN_*) va o'qituvchi (TEACHER_*) — yo'q bo'lsa yaratiladi, bor bo'lsa paroli .env dagiga almashadi
//   - barcha "Namuna" (isDemo) kurs va to'garaklar shu o'qituvchiga o'tadi va oddiy kontentga aylanadi
// Barcha o'zgarishlar bitta tranzaksiyada (tx) — yarmi bajarilib qolmaydi. Har bir rol o'zgarishi audit jurnaliga yoziladi.
const bcrypt = require('bcryptjs');
const { adminPasswordProblem, normalizeEmail } = require('./adminAccount');

// Ism/familiya: harf bilan boshlanadi, 2-80 belgi (o'zbekcha tutuq belgilari ham mumkin)
const NAME_RE = /^[\p{L}][\p{L}\p{M}'ʻʼ‘’`\- ]{1,79}$/u;
// Namuna to'garaklardagi to'ldirgich matn ("Namuna jadval — ...", "Namuna — manzil ko'rsatilmagan")
const PLACEHOLDER_RE = /^Namuna\b/i;

function checkPair(email, password, label) {
  const e = normalizeEmail(email);
  if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error(`${label}_EMAIL kiritilmagan yoki noto'g'ri`);
  const problem = adminPasswordProblem(password);
  if (problem) throw new Error(problem.replace('ADMIN_PASSWORD', `${label}_PASSWORD`));
  return e;
}

// .env qiymatlarini tekshirish (bazaga tegmaydi). Xato bo'lsa — tushunarli xabar bilan to'xtaydi.
function readAccountEnv(env = process.env) {
  const adminEmail = checkPair(env.ADMIN_EMAIL, env.ADMIN_PASSWORD, 'ADMIN');
  const teacherEmail = checkPair(env.TEACHER_EMAIL, env.TEACHER_PASSWORD, 'TEACHER');
  if (adminEmail === teacherEmail) throw new Error("ADMIN_EMAIL va TEACHER_EMAIL bir xil bo'lmasin — bitta akkaunt faqat bitta rolga ega");
  const teacherFirstName = String(env.TEACHER_FIRST_NAME || '').trim();
  const teacherLastName = String(env.TEACHER_LAST_NAME || '').trim();
  if (!NAME_RE.test(teacherFirstName) || !NAME_RE.test(teacherLastName)) {
    throw new Error('TEACHER_FIRST_NAME va TEACHER_LAST_NAME ni kiriting (harflar, kamida 2 ta belgi)');
  }
  return {
    admin: { email: adminEmail, password: env.ADMIN_PASSWORD, firstName: env.ADMIN_FIRST_NAME || 'Super', lastName: env.ADMIN_LAST_NAME || 'Admin' },
    teacher: { email: teacherEmail, password: env.TEACHER_PASSWORD, firstName: teacherFirstName, lastName: teacherLastName },
  };
}

// Akkauntni kerakli rol bilan tayyorlash. Super adminni o'qituvchiga tushirib bo'lmaydi; bloklangan akkaunt ochilmaydi.
async function ensureAccount(tx, { email, password, firstName, lastName }, role) {
  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await tx.user.findUnique({ where: { email } });
  if (!existing) {
    const user = await tx.user.create({ data: { email, firstName, lastName, passwordHash, role, provider: 'PASSWORD', emailVerified: true } });
    return { user, action: 'yaratildi' };
  }
  if (role === 'TEACHER' && existing.role === 'SUPER_ADMIN') {
    throw new Error(`${email} — super admin. Uni o'qituvchi qilib bo'lmaydi, TEACHER_EMAIL uchun boshqa email tanlang.`);
  }
  if (!existing.isActive) throw new Error(`${email} bloklangan. Avval admin panelda blokdan chiqaring.`);
  const user = await tx.user.update({
    where: { id: existing.id },
    data: {
      role, passwordHash, emailVerified: true, passwordChangedAt: new Date(),
      tokenVersion: { increment: 1 }, // eski sessiyalar bekor bo'ladi
      ...(role === 'TEACHER' ? { firstName, lastName } : {}),
    },
  });
  if (existing.role !== role) {
    await tx.adminAuditLog.create({ data: { actorId: user.id, targetUserId: user.id, action: 'ROLE_CHANGE', oldValue: existing.role, newValue: `${role} (accounts:setup)` } });
  }
  return { user, action: existing.role === role ? 'paroli yangilandi' : `${existing.role} -> ${role}` };
}

// Asosiy ish: tx — prisma.$transaction ichidagi mijoz
async function setupAccounts(tx, accounts) {
  const admin = await ensureAccount(tx, accounts.admin, 'SUPER_ADMIN');
  const teacher = await ensureAccount(tx, accounts.teacher, 'TEACHER');
  const teacherId = teacher.user.id;

  const courses = await tx.course.updateMany({ where: { isDemo: true }, data: { teacherId, isDemo: false } });
  const demoClubs = await tx.club.findMany({ where: { isDemo: true }, select: { id: true, scheduleText: true, locationText: true } });
  for (const c of demoClubs) {
    await tx.club.update({
      where: { id: c.id },
      data: {
        teacherId, isDemo: false,
        // to'ldirgich matnlar olib tashlanadi — haqiqiy jadval va manzilni o'qituvchi "To'garaklarim" sahifasida kiritadi
        scheduleText: PLACEHOLDER_RE.test(c.scheduleText || '') ? null : c.scheduleText,
        locationText: PLACEHOLDER_RE.test(c.locationText || '') ? null : c.locationText,
      },
    });
  }
  if (courses.count || demoClubs.length) {
    await tx.adminAuditLog.create({
      data: { actorId: admin.user.id, targetUserId: teacherId, action: 'DEMO_CONTENT_ASSIGNED', newValue: `${courses.count} kurs, ${demoClubs.length} to'garak` },
    });
  }
  return { admin, teacher, courses: courses.count, clubs: demoClubs.length };
}

module.exports = { readAccountEnv, setupAccounts, PLACEHOLDER_RE };
