// O'qituvchilar uchun alohida kirish: /auth/teacher/login faqat TEACHER ni qabul qiladi.
const { API, ADMIN, guest } = require('./helpers');

const DEMO = process.env.SEED_DEMO_PASSWORD;
const post = (body) => guest().post(`${API}/auth/teacher/login`).send(body);

describe('/auth/teacher/login', () => {
  it("o'qituvchi kiradi va cookie oladi", async () => {
    const res = await post({ email: 'sardor@edulearn.uz', password: DEMO });
    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('TEACHER');
    expect(res.headers['set-cookie']?.join(';')).toMatch(/HttpOnly/i);
  });

  it("talaba va admin — umumiy 401 xabar, cookie yo'q (kim o'qituvchi ekanini bilib bo'lmaydi)", async () => {
    for (const body of [{ email: 'talaba@edulearn.uz', password: DEMO }, { email: ADMIN.email, password: ADMIN.password }, { email: 'sardor@edulearn.uz', password: 'NotoGri12345' }]) {
      const res = await post(body);
      expect(res.status).toBe(401);
      expect(res.body.message).toBe("Email yoki parol noto'g'ri");
      expect(res.headers['set-cookie']).toBeUndefined();
    }
  });

  it("o'qituvchi oddiy /auth/login orqali ham kira oladi (eski yo'l buzilmagan)", async () => {
    const res = await guest().post(`${API}/auth/login`).send({ email: 'sardor@edulearn.uz', password: DEMO });
    expect(res.status).toBe(200);
  });

  it("noto'g'ri ma'lumot — 422", async () => {
    expect((await post({ email: 'x' })).status).toBe(422);
  });
});
