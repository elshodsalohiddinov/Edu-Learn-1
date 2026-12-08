// Loyiha egasining mavjud akkauntini super admin qilish (CLI: npm run admin:create -- --promote).
// Faqat test bazasida. Jimgina bajarilmasligi, audit va eski sessiyalar bekor bo'lishi tekshiriladi.
const bcrypt = require('bcryptjs');
const { API, guest, loginAs } = require('./helpers');
const prisma = require('../src/lib/prisma');
const { createSuperAdmin, promoteToSuperAdmin } = require('../src/services/adminAccount');

const EMAIL = 'egasi.promote.test@example.com';
const OLD = 'EskiParol2026x';
const NEW = 'YangiAdminParol2026';

describe('promoteToSuperAdmin', () => {
  let userId;
  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    const u = await prisma.user.create({ data: { firstName: 'Ega', lastName: 'Test', email: EMAIL, passwordHash: await bcrypt.hash(OLD, 4), role: 'STUDENT', provider: 'PASSWORD' } });
    userId = u.id;
  });
  afterAll(async () => {
    await prisma.adminAuditLog.deleteMany({ where: { OR: [{ actorId: userId }, { targetUserId: userId }] } });
    await prisma.user.deleteMany({ where: { email: EMAIL } });
  });

  it("oddiy create mavjud talabani jimgina admin qilmaydi va --promote ni taklif qiladi", async () => {
    await expect(createSuperAdmin({ email: EMAIL, password: NEW })).rejects.toThrow(/--promote/);
    expect((await prisma.user.findUnique({ where: { id: userId } })).role).toBe('STUDENT');
  });

  it("zaif parol va noma'lum email rad etiladi", async () => {
    await expect(promoteToSuperAdmin({ email: EMAIL, password: 'short1' })).rejects.toThrow(/12/);
    await expect(promoteToSuperAdmin({ email: 'yoq.test@example.com', password: NEW })).rejects.toThrow(/topilmadi/);
  });

  it("--promote: rol SUPER_ADMIN, parol .env dagi, eski sessiya bekor, audit yozuvi bor, admin sahifasidan kiradi", async () => {
    const student = await loginAs(EMAIL, OLD);
    const r = await promoteToSuperAdmin({ email: EMAIL.toUpperCase(), password: NEW });
    expect(r).toMatchObject({ promoted: true, oldRole: 'STUDENT' });
    expect((await student.get(`${API}/auth/me`)).status).toBe(401); // eski talaba sessiyasi ishlamaydi
    const log = await prisma.adminAuditLog.findFirst({ where: { targetUserId: userId, action: 'ROLE_CHANGE' } });
    expect(log).toMatchObject({ oldValue: 'STUDENT' });
    expect((await guest().post(`${API}/auth/admin/login`).send({ email: EMAIL, password: OLD })).status).toBe(401);
    const ok = await guest().post(`${API}/auth/admin/login`).send({ email: EMAIL, password: NEW });
    expect(ok.status).toBe(200);
    expect(ok.body.data.user.role).toBe('SUPER_ADMIN');
    expect((await promoteToSuperAdmin({ email: EMAIL, password: NEW })).promoted).toBe(false); // takror — o'zgarish yo'q
  });
});
