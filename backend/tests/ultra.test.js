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

