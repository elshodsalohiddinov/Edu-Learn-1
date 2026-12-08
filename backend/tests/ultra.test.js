// ULTRA 4.0 testlari: admin login, parolni tiklash, Google sozlamasi, video havolalar,
// nashr qilinmagan darslar, audit log va API darajasidagi ruxsatlar.
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { API, ADMIN, guest, loginAs, asStudent, asTeacher, asAdmin } = require('./helpers');
const prisma = require('../src/lib/prisma');
const config = require('../src/config/env');
const { parseVideoUrl } = require('../src/utils/video');
const { safeReturnTo } = require('../src/controllers/auth.controller');

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

describe('Admin kirishi alohida', () => {
  it('admin oddiy /auth/login orqali kira olmaydi (403)', async () => {
    const res = await guest().post(`${API}/auth/login`).send({ email: ADMIN.email, password: ADMIN.password });
    expect(res.status).toBe(403);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('talaba /auth/admin/login orqali kira olmaydi (401, umumiy xabar)', async () => {
    const res = await guest().post(`${API}/auth/admin/login`).send({ email: 'talaba@edulearn.uz', password: process.env.SEED_DEMO_PASSWORD });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Email yoki parol noto\'g\'ri');
  });

  it('admin login lastLoginAt ni yangilaydi', async () => {
    const before = new Date();
    await asAdmin();
    const admin = await prisma.user.findUnique({ where: { email: ADMIN.email } });
    expect(admin.lastLoginAt.getTime()).toBeGreaterThanOrEqual(before.getTime() - 1000);
  });

  it('email katta-kichik harfdan qat\'i nazar bitta akkaunt', async () => {
    const res = await guest().post(`${API}/auth/register`).send({
      firstName: 'Katta', lastName: 'Harf', email: 'TALABA@EduLearn.uz', password: 'Parol12345', confirmPassword: 'Parol12345',
    });
    expect(res.status).toBe(409);
  });
});

describe('Parolni tiklash', () => {
  it('forgot-password har doim bir xil javob qaytaradi (email borligini oshkor qilmaydi)', async () => {
    const a = await guest().post(`${API}/auth/forgot-password`).send({ email: 'talaba@edulearn.uz' });
    const b = await guest().post(`${API}/auth/forgot-password`).send({ email: 'yoq-bunday@edulearn.uz' });
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(a.body.data.message).toBe(b.body.data.message);
    const user = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
    expect(await prisma.passwordResetToken.count({ where: { userId: user.id, usedAt: null } })).toBe(1);
  });

  it('token bir martalik: parol yangilanadi, ikkinchi marta ishlamaydi', async () => {
    const user = await prisma.user.create({
      data: { firstName: 'Tiklash', lastName: 'Test', email: 'reset-test@edulearn.uz', passwordHash: await bcrypt.hash('Eski12345', 10) },
    });
    const token = crypto.randomBytes(32).toString('hex');
    await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60000) } });

    const body = { token, password: 'Yangi12345', confirmPassword: 'Yangi12345' };
    expect((await guest().post(`${API}/auth/reset-password`).send(body)).status).toBe(200);
    expect((await guest().post(`${API}/auth/reset-password`).send(body)).status).toBe(400);
    await loginAs('reset-test@edulearn.uz', 'Yangi12345'); // yangi parol ishlaydi
    const old = await guest().post(`${API}/auth/login`).send({ email: 'reset-test@edulearn.uz', password: 'Eski12345' });
    expect(old.status).toBe(401);
  });

  it('muddati o\'tgan va soxta token rad etiladi', async () => {
    const user = await prisma.user.findUnique({ where: { email: 'reset-test@edulearn.uz' } });
    const token = crypto.randomBytes(32).toString('hex');
    await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() - 1000) } });
    const expired = await guest().post(`${API}/auth/reset-password`).send({ token, password: 'Boshqa12345', confirmPassword: 'Boshqa12345' });
    expect(expired.status).toBe(400);
    const fake = await guest().post(`${API}/auth/reset-password`).send({ token: 'abc', password: 'Boshqa12345', confirmPassword: 'Boshqa12345' });
    expect(fake.status).toBe(422);
  });
});

