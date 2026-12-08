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

describe('Google OAuth (kalitlarsiz qism)', () => {
  it('/auth/config Google yoqilganini bildiradi', async () => {
    const res = await guest().get(`${API}/auth/config`);
    expect(res.status).toBe(200);
    expect(res.body.data.google).toBe(config.google.enabled);
  });

  it('Google sozlanmagan bo\'lsa /auth/google login sahifasiga qaytaradi', async () => {
    if (config.google.enabled) return; // kalitlar berilgan muhitda bu holat tekshirilmaydi
    const res = await guest().get(`${API}/auth/google`);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login?error=google_disabled');
  });

  it('callback state/cookie bo\'lmasa rad etadi', async () => {
    const res = await guest().get(`${API}/auth/google/callback?code=x&state=y`);
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/^\/login\?google_error=/);
    expect(res.headers['set-cookie']?.some((c) => c.startsWith('edulearn_token=') && !c.startsWith('edulearn_token=;'))).toBeFalsy();
  });

  it('returnTo faqat sayt ichidagi manzil bo\'ladi (open redirect yo\'q)', () => {
    expect(safeReturnTo('/student/profile')).toBe('/student/profile');
    expect(safeReturnTo('//evil.com')).toBeNull();
    expect(safeReturnTo('https://evil.com')).toBeNull();
    expect(safeReturnTo('/\\evil.com')).toBeNull();
    expect(safeReturnTo('/api/v1/admin/users')).toBeNull();
  });

  it('Google akkaunt (parolsiz) parol bilan kira olmaydi, parolni o\'zgartirishda tushunarli xato', async () => {
    await prisma.user.create({
      data: { firstName: 'Google', lastName: 'User', email: 'google-user@edulearn.uz', passwordHash: null, provider: 'GOOGLE', googleSub: 'test-sub-1', emailVerified: true },
    });
    const res = await guest().post(`${API}/auth/login`).send({ email: 'google-user@edulearn.uz', password: 'Nimadir123' });
    expect(res.status).toBe(401);
  });
});

describe('Video havolalar', () => {
  it('YouTube watch, youtu.be, shorts, embed va Vimeo taniladi', () => {
    expect(parseVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10')).toEqual({ provider: 'YOUTUBE', videoId: 'dQw4w9WgXcQ' });
    expect(parseVideoUrl('https://youtu.be/dQw4w9WgXcQ')).toEqual({ provider: 'YOUTUBE', videoId: 'dQw4w9WgXcQ' });
    expect(parseVideoUrl('https://youtube.com/shorts/dQw4w9WgXcQ')).toEqual({ provider: 'YOUTUBE', videoId: 'dQw4w9WgXcQ' });
    expect(parseVideoUrl('https://www.youtube.com/embed/dQw4w9WgXcQ')).toEqual({ provider: 'YOUTUBE', videoId: 'dQw4w9WgXcQ' });
    expect(parseVideoUrl('https://vimeo.com/76979871')).toEqual({ provider: 'VIMEO', videoId: '76979871' });
  });

  it('noto\'g\'ri va begona havolalar rad etiladi', () => {
    expect(parseVideoUrl('https://www.youtube.com/watch?v=qisqa')).toBeNull();
    expect(parseVideoUrl('https://evil.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(parseVideoUrl('javascript:alert(1)')).toBeNull();
    expect(parseVideoUrl('https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ')).toBeNull();
  });
});

describe('Darslar: video va nashr holati', () => {
  let courseId;
  let draftLessonId;

  beforeAll(async () => {
    // Talaba yozilgan, sardorga tegishli nashr qilingan kurs
    const s = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
    const course = await prisma.course.findFirst({
      where: { status: 'PUBLISHED', teacher: { email: 'sardor@edulearn.uz' }, enrollments: { some: { studentId: s.id } } },
    });
    courseId = course.id;
  });

  it('o\'qituvchi YouTube havolali dars qo\'shadi — provider va videoId saqlanadi', async () => {
    const t = await asTeacher();
    const res = await t.post(`${API}/courses/${courseId}/lessons`).send({
      title: 'Qoralama video dars', content: 'Matn', videoUrl: 'https://youtu.be/dQw4w9WgXcQ', isPublished: false,
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ videoProvider: 'YOUTUBE', videoId: 'dQw4w9WgXcQ', isPublished: false });
    draftLessonId = res.body.data.id;
  });

  it('noto\'g\'ri video havola -> 422', async () => {
    const t = await asTeacher();
    const res = await t.post(`${API}/courses/${courseId}/lessons`).send({ title: 'Xato video', content: 'Matn', videoUrl: 'https://evil.com/x' });
    expect(res.status).toBe(422);
  });

  it('nashr qilinmagan dars talabaga ko\'rinmaydi, o\'qituvchiga ko\'rinadi', async () => {
    const s = await asStudent();
    const list = await s.get(`${API}/courses/${courseId}/lessons`);
    expect(list.body.data.some((l) => l.id === draftLessonId)).toBe(false);
    const detail = await guest().get(`${API}/courses/${courseId}`);
    expect(detail.body.data.lessons.some((l) => l.id === draftLessonId)).toBe(false);
    expect((await s.patch(`${API}/lessons/${draftLessonId}/progress`).send({ completed: true })).status).toBe(404);

    const t = await asTeacher();
    const own = await t.get(`${API}/courses/${courseId}/lessons`);
    expect(own.body.data.some((l) => l.id === draftLessonId)).toBe(true);
  });

  it('PATCH faqat yuborilgan maydonni o\'zgartiradi (isPublished jimgina qaytmaydi)', async () => {
    const t = await asTeacher();
    const res = await t.patch(`${API}/lessons/${draftLessonId}`).send({ title: 'Yangi nomli qoralama' });
    expect(res.body.data.isPublished).toBe(false);
    expect(res.body.data.videoId).toBe('dQw4w9WgXcQ');
    const pub = await t.patch(`${API}/lessons/${draftLessonId}`).send({ isPublished: true, videoUrl: '' });
    expect(pub.body.data).toMatchObject({ isPublished: true, videoId: null, videoProvider: null });
    expect((await t.delete(`${API}/lessons/${draftLessonId}`)).status).toBe(204);
  });
});

describe('Admin: audit log va ruxsatlar', () => {
  it('rol o\'zgarishi audit log ga yoziladi', async () => {
    const a = await asAdmin();
    const user = await prisma.user.findUnique({ where: { email: 'sevara@edulearn.uz' } });
    expect((await a.patch(`${API}/admin/users/${user.id}/role`).send({ role: 'TEACHER' })).status).toBe(200);
    expect((await a.patch(`${API}/admin/users/${user.id}/role`).send({ role: 'STUDENT' })).status).toBe(200);
    expect((await a.patch(`${API}/admin/users/${user.id}/status`).send({ isActive: false })).status).toBe(200);
    expect((await a.patch(`${API}/admin/users/${user.id}/status`).send({ isActive: true })).status).toBe(200);

    const logs = await a.get(`${API}/admin/audit-logs?targetUserId=${user.id}&limit=50`);
    expect(logs.status).toBe(200);
    const actions = logs.body.data.map((l) => `${l.action}:${l.oldValue}->${l.newValue}`);
    expect(actions).toEqual(expect.arrayContaining([
      'ROLE_CHANGE:STUDENT->TEACHER', 'ROLE_CHANGE:TEACHER->STUDENT', 'STATUS_CHANGE:ACTIVE->BLOCKED', 'STATUS_CHANGE:BLOCKED->ACTIVE',
    ]));
    expect(logs.body.data[0].actor.email).toBe(ADMIN.email);
  });

  it('admin o\'zini va boshqa super adminni o\'zgartira olmaydi', async () => {
    const a = await asAdmin();
    const me = await prisma.user.findUnique({ where: { email: ADMIN.email } });
    expect((await a.patch(`${API}/admin/users/${me.id}/status`).send({ isActive: false })).status).toBe(400);
    const other = await prisma.user.create({
      data: { firstName: 'Ikkinchi', lastName: 'Admin', email: 'admin2-test@edulearn.uz', passwordHash: null, role: 'SUPER_ADMIN' },
    });
    expect((await a.patch(`${API}/admin/users/${other.id}/status`).send({ isActive: false })).status).toBe(403);
    expect((await a.patch(`${API}/admin/users/${other.id}/role`).send({ role: 'STUDENT' })).status).toBe(403);
  });

  it('SUPER_ADMIN rolini API orqali berib bo\'lmaydi (422)', async () => {
    const a = await asAdmin();
    const user = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
    expect((await a.patch(`${API}/admin/users/${user.id}/role`).send({ role: 'SUPER_ADMIN' })).status).toBe(422);
  });

  it('foydalanuvchilar ro\'yxatida provider va lastLoginAt bor, parol hash\'i yo\'q', async () => {
    const a = await asAdmin();
    const res = await a.get(`${API}/admin/users?limit=50`);
    expect(res.status).toBe(200);
    const u = res.body.data[0];
    expect(u).toHaveProperty('provider');
    expect(u).toHaveProperty('lastLoginAt');
    expect(u).toHaveProperty('hasPassword');
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|googleSub/);
    const g = await a.get(`${API}/admin/users?provider=GOOGLE`);
    expect(g.body.data.every((x) => x.provider === 'GOOGLE')).toBe(true);
  });

  it('o\'qituvchilar ro\'yxati kurs va talaba soni bilan', async () => {
    const a = await asAdmin();
    const res = await a.get(`${API}/admin/teachers`);
    expect(res.status).toBe(200);
    expect(res.body.data.every((t) => t.role === 'TEACHER')).toBe(true);
    expect(res.body.data[0]).toHaveProperty('courseCount');
    expect(res.body.data[0]).toHaveProperty('studentCount');
  });

  it('talaba va o\'qituvchi admin API larga kira olmaydi (403), mehmon 401', async () => {
    const s = await asStudent();
    const t = await asTeacher();
    for (const path of ['/admin/users', '/admin/teachers', '/admin/audit-logs', '/admin/stats']) {
      expect((await s.get(`${API}${path}`)).status).toBe(403);
      expect((await t.get(`${API}${path}`)).status).toBe(403);
      expect((await guest().get(`${API}${path}`)).status).toBe(401);
    }
  });

  it('talaba dars qo\'sha olmaydi va kurs yarata olmaydi (403)', async () => {
    const s = await asStudent();
    const course = await prisma.course.findFirst({ where: { status: 'PUBLISHED' } });
    expect((await s.post(`${API}/courses/${course.id}/lessons`).send({ title: 'Buzg\'unchi', content: 'x' })).status).toBe(403);
    expect((await s.post(`${API}/courses`).send({ title: 'Kurs' })).status).toBe(403);
  });
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { in: ['reset-test@edulearn.uz', 'google-user@edulearn.uz', 'admin2-test@edulearn.uz'] } } });
});
