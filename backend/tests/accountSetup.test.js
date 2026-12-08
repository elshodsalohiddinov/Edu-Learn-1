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

