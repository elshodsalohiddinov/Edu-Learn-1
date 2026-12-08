// npm run accounts:setup mantig'i. Faqat test bazasida; har bir test tranzaksiya ichida ishlaydi
// va oxirida bekor qilinadi (rollback) — boshqa testlarning namuna kontentiga ta'sir qilmaydi.
const bcrypt = require('bcryptjs');
const prisma = require('../src/lib/prisma');
const { readAccountEnv, setupAccounts } = require('../src/services/accountSetup');

const ENV = {
  ADMIN_EMAIL: 'egasi.setup.admin@example.com', ADMIN_PASSWORD: 'AdminSetupParol2026',
  TEACHER_EMAIL: 'Egasi.Setup.Teacher@example.com', TEACHER_PASSWORD: 'UstozSetupParol2026',
  TEACHER_FIRST_NAME: "Ra'no", TEACHER_LAST_NAME: 'Qodirova',
};
const ROLLBACK = new Error('rollback');

// fn(tx) ichidagi hamma narsa tekshiriladi, keyin baza avvalgi holatiga qaytadi
async function inRollback(fn) {
  await expect(prisma.$transaction(async (tx) => { await fn(tx); throw ROLLBACK; }, { timeout: 30000 })).rejects.toBe(ROLLBACK);
}

describe('accounts:setup — .env tekshiruvi', () => {
  it("bo'sh yoki zaif qiymatlar tushunarli xabar bilan rad etiladi", () => {
    expect(() => readAccountEnv({ ...ENV, TEACHER_EMAIL: '' })).toThrow(/TEACHER_EMAIL/);
    expect(() => readAccountEnv({ ...ENV, TEACHER_PASSWORD: 'qisqa1' })).toThrow(/TEACHER_PASSWORD.*12/);
    expect(() => readAccountEnv({ ...ENV, ADMIN_PASSWORD: '' })).toThrow(/ADMIN_PASSWORD/);
    expect(() => readAccountEnv({ ...ENV, TEACHER_EMAIL: ENV.ADMIN_EMAIL })).toThrow(/bir xil/);
    expect(() => readAccountEnv({ ...ENV, TEACHER_FIRST_NAME: '' })).toThrow(/TEACHER_FIRST_NAME/);
  });
  it("email kichik harfga keltiriladi", () => {
    expect(readAccountEnv(ENV).teacher.email).toBe('egasi.setup.teacher@example.com');
  });
});

describe('accounts:setup — baza', () => {
  it("yangi admin va o'qituvchi yaratiladi, barcha namuna kurs/to'garaklar o'qituvchiga o'tadi", async () => {
    const before = { courses: await prisma.course.count({ where: { isDemo: true } }), clubs: await prisma.club.count({ where: { isDemo: true } }) };
    await inRollback(async (tx) => {
      // test bazasida namuna to'garak bo'lmasa — bittasini shu tranzaksiyada yaratamiz
      const owner = await tx.user.findFirst({ where: { role: 'TEACHER' } });
      const cat = await tx.category.findFirst();
      await tx.club.create({ data: {
        title: 'Setup sinov', slug: 'setup-sinov-club', shortDescription: 'Sinov', description: 'Sinov tavsif', categoryId: cat.id, teacherId: owner.id,
        isDemo: true, scheduleText: "Namuna jadval — haqiqiy jadvalni o'qituvchi kiritadi", locationText: 'Toshkent, 5-maktab',
      } });

      const r = await setupAccounts(tx, readAccountEnv(ENV));
      expect(r.admin).toMatchObject({ action: 'yaratildi', user: { role: 'SUPER_ADMIN', emailVerified: true } });
      expect(r.teacher).toMatchObject({ action: 'yaratildi', user: { role: 'TEACHER', firstName: "Ra'no", lastName: 'Qodirova' } });
      expect(await bcrypt.compare(ENV.TEACHER_PASSWORD, r.teacher.user.passwordHash)).toBe(true);
      expect(r.courses).toBe(before.courses);
      expect(r.clubs).toBe(before.clubs + 1);

      expect(await tx.course.count({ where: { isDemo: true } })).toBe(0);
      expect(await tx.club.count({ where: { isDemo: true } })).toBe(0);
      const club = await tx.club.findUnique({ where: { slug: 'setup-sinov-club' } });
      expect(club).toMatchObject({ teacherId: r.teacher.user.id, isDemo: false, scheduleText: null, locationText: 'Toshkent, 5-maktab' });
      expect(await tx.adminAuditLog.count({ where: { action: 'DEMO_CONTENT_ASSIGNED', targetUserId: r.teacher.user.id } })).toBe(1);
    });
    expect(await prisma.user.count({ where: { email: { startsWith: 'egasi.setup.' } } })).toBe(0); // rollback ishladi
  });

  it("mavjud talaba o'qituvchiga aylanadi: audit yozuvi, yangi parol, eski sessiyalar bekor", async () => {
    await inRollback(async (tx) => {
      const old = await tx.user.create({ data: { email: 'egasi.setup.teacher@example.com', firstName: 'Eski', lastName: 'Ism', passwordHash: await bcrypt.hash('EskiParol2026x', 4), role: 'STUDENT', provider: 'PASSWORD' } });
      const r = await setupAccounts(tx, readAccountEnv(ENV));
      expect(r.teacher.action).toBe('STUDENT -> TEACHER');
      expect(r.teacher.user).toMatchObject({ id: old.id, role: 'TEACHER', firstName: "Ra'no", tokenVersion: old.tokenVersion + 1 });
      expect(await bcrypt.compare(ENV.TEACHER_PASSWORD, r.teacher.user.passwordHash)).toBe(true);
      const log = await tx.adminAuditLog.findFirst({ where: { targetUserId: old.id, action: 'ROLE_CHANGE' } });
      expect(log).toMatchObject({ oldValue: 'STUDENT', newValue: 'TEACHER (accounts:setup)' });

      // ikkinchi marta ishga tushirish xavfsiz: rol o'zgarmaydi, faqat parol yangilanadi
      const again = await setupAccounts(tx, readAccountEnv(ENV));
      expect(again.teacher.action).toBe('paroli yangilandi');
      expect(again.admin.action).toBe('paroli yangilandi');
      expect(again.courses + again.clubs).toBe(0);
    });
  });

  it("super admin emaili o'qituvchi sifatida berilsa — rad etiladi, hech narsa o'zgarmaydi", async () => {
    await inRollback(async (tx) => {
      const admin = await tx.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
      await expect(setupAccounts(tx, readAccountEnv({ ...ENV, TEACHER_EMAIL: admin.email }))).rejects.toThrow(/super admin/);
    });
  });
});
