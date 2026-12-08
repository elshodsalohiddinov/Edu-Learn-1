// Sevimli kurslar va parol o'zgarganda eski sessiyalarni bekor qilish testlari
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { API, guest, loginAs, asStudent, asStudent2, asTeacher, asAdmin } = require('./helpers');
const prisma = require('../src/lib/prisma');

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

let published;
let draft;
beforeAll(async () => {
  published = await prisma.course.findMany({ where: { status: 'PUBLISHED' }, orderBy: { id: 'asc' }, take: 3 });
  draft = await prisma.course.findFirst({ where: { status: 'DRAFT' } });
});

describe('Sevimli kurslar', () => {
  it('qo\'shish 201, takror qo\'shish 200 va dublikat yaratmaydi', async () => {
    const s = await asStudent();
    const id = published[0].id;
    expect((await s.post(`${API}/favorites/${id}`)).status).toBe(201);
    expect((await s.post(`${API}/favorites/${id}`)).status).toBe(200);
    // Bir vaqtda ikki so'rov (tez ikki marta bosish) — baribir bitta yozuv
    await Promise.all([s.post(`${API}/favorites/${published[1].id}`), s.post(`${API}/favorites/${published[1].id}`)]);
    const user = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
    expect(await prisma.favoriteCourse.count({ where: { userId: user.id, courseId: published[1].id } })).toBe(1);
    expect(await prisma.favoriteCourse.count({ where: { userId: user.id, courseId: id } })).toBe(1);
  });

  it('ro\'yxat faqat o\'zimniki, sahifalash va saralash ishlaydi', async () => {
    const s = await asStudent();
    const res = await s.get(`${API}/favorites?limit=1&sort=newest`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta.total).toBe(2);
    expect(res.body.data[0]).toMatchObject({ id: published[1].id, isFavorite: true });
    expect(res.body.data[0]).toHaveProperty('title');

    // Boshqa talaba bu sevimlilarni ko'rmaydi
    const other = await (await asStudent2()).get(`${API}/favorites`);
    expect(other.body.data.some((c) => c.id === published[0].id || c.id === published[1].id)).toBe(false);
  });

  it('katalog va kurs sahifasida isFavorite to\'g\'ri', async () => {
    const s = await asStudent();
    const list = await s.get(`${API}/courses?limit=50`);
    const card = list.body.data.find((c) => c.id === published[0].id);
    expect(card.isFavorite).toBe(true);
    expect(list.body.data.find((c) => c.id === published[2].id)?.isFavorite ?? false).toBe(false);
    const detail = await s.get(`${API}/courses/${published[0].slug}`);
    expect(detail.body.data.viewer).toMatchObject({ isFavorite: true, canFavorite: true });
    // Mehmon uchun belgi yo'q
    const g = await guest().get(`${API}/courses/${published[0].slug}`);
    expect(g.body.data.viewer).toMatchObject({ isFavorite: false, canFavorite: false });
  });

  it('o\'chirish 204, takror o\'chirish ham 204', async () => {
    const s = await asStudent();
    expect((await s.delete(`${API}/favorites/${published[0].id}`)).status).toBe(204);
    expect((await s.delete(`${API}/favorites/${published[0].id}`)).status).toBe(204);
    const res = await s.get(`${API}/favorites`);
    expect(res.body.data.some((c) => c.id === published[0].id)).toBe(false);
  });

  it('nashr qilinmagan yoki mavjud bo\'lmagan kurs -> 404, noto\'g\'ri ID -> 400', async () => {
    const s = await asStudent();
    expect((await s.post(`${API}/favorites/${draft.id}`)).status).toBe(404);
    expect((await s.post(`${API}/favorites/999999`)).status).toBe(404);
    expect((await s.post(`${API}/favorites/abc`)).status).toBe(400);
    expect((await s.post(`${API}/favorites/-5`)).status).toBe(400);
    expect((await s.get(`${API}/favorites?sort=xato`)).status).toBe(422);
  });

  it('keyin yashirilgan kurs sevimlilar ro\'yxatida chiqmaydi', async () => {
    const s = await asStudent();
    const course = published[2];
    await s.post(`${API}/favorites/${course.id}`);
    await prisma.course.update({ where: { id: course.id }, data: { status: 'ARCHIVED' } });
    const res = await s.get(`${API}/favorites`);
    expect(res.body.data.some((c) => c.id === course.id)).toBe(false);
    await prisma.course.update({ where: { id: course.id }, data: { status: 'PUBLISHED' } });
  });

  it('mehmon 401, o\'qituvchi va admin 403', async () => {
    const id = published[0].id;
    expect((await guest().get(`${API}/favorites`)).status).toBe(401);
    expect((await guest().post(`${API}/favorites/${id}`)).status).toBe(401);
    expect((await (await asTeacher()).post(`${API}/favorites/${id}`)).status).toBe(403);
    expect((await (await asAdmin()).get(`${API}/favorites`)).status).toBe(403);
  });

  afterAll(async () => {
    await prisma.favoriteCourse.deleteMany({});
  });
});

describe('Parol o\'zgarganda eski sessiyalar bekor bo\'ladi', () => {
  const email = 'session-test@edulearn.uz';
  beforeAll(async () => {
    await prisma.user.create({
      data: { firstName: 'Sessiya', lastName: 'Test', email, passwordHash: await bcrypt.hash('Eski12345', 10) },
    });
  });

  it('parol tiklangach eski cookie 401 qaytaradi', async () => {
    const oldSession = await loginAs(email, 'Eski12345');
    expect((await oldSession.get(`${API}/auth/me`)).status).toBe(200);
    // Kutish yo'q: tokenVersion tufayli AYNAN SHU SONIYADA berilgan token ham bekor bo'lishi kerak

    const user = await prisma.user.findUnique({ where: { email } });
    const token = crypto.randomBytes(32).toString('hex');
    await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60000) } });
    const r = await guest().post(`${API}/auth/reset-password`).send({ token, password: 'Yangi12345', confirmPassword: 'Yangi12345' });
    expect(r.status).toBe(200);

    expect((await oldSession.get(`${API}/auth/me`)).status).toBe(401);
    const fresh = await loginAs(email, 'Yangi12345');
    expect((await fresh.get(`${API}/auth/me`)).status).toBe(200);
  });

  it('parolni o\'zgartirgan qurilma tizimda qoladi, boshqa qurilma chiqib ketadi', async () => {
    const deviceA = await loginAs(email, 'Yangi12345');
    const deviceB = await loginAs(email, 'Yangi12345');
    const res = await deviceA.patch(`${API}/users/me/password`).send({
      currentPassword: 'Yangi12345', newPassword: 'Boshqa12345', confirmPassword: 'Boshqa12345',
    });
    expect(res.status).toBe(204);
    expect((await deviceA.get(`${API}/auth/me`)).status).toBe(200);
    expect((await deviceB.get(`${API}/auth/me`)).status).toBe(401);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
  });
});
