// Email tasdiqlash: token bir martalik, muddati bor, noto'g'ri token rad etiladi, qayta yuborishda kutish vaqti
const crypto = require('node:crypto');
const { API, app, request, guest } = require('./helpers');
const prisma = require('../src/lib/prisma');

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
const email = `verify.${Date.now()}@example.com`;
const password = 'Verify!2026pass';
let agent;
let user;

beforeAll(async () => {
  agent = request.agent(app);
  const r = await agent.post(`${API}/auth/register`).send({ firstName: 'Ver', lastName: 'Ify', email, password, confirmPassword: password });
  expect(r.status).toBe(201);
  // SMTP testda sozlanmagan — javob buni halol aytadi
  expect(r.body.data.verification).toEqual({ sent: false, mode: 'development' });
  expect(r.body.data.user.emailVerified).toBe(false);
  user = await prisma.user.findUnique({ where: { email } });
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
});

async function makeToken(extra = {}) {
  const raw = crypto.randomBytes(32).toString('hex');
  await prisma.emailVerificationToken.create({ data: { userId: user.id, tokenHash: sha256(raw), expiresAt: new Date(Date.now() + 3600e3), ...extra } });
  return raw;
}

describe('Email tasdiqlash', () => {
  it('ro\'yxatdan o\'tishda token yaratiladi (bazada faqat hash)', async () => {
    const rows = await prisma.emailVerificationToken.findMany({ where: { userId: user.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('tasdiqlanmagan talaba savol bera olmaydi — 403 EMAIL_NOT_VERIFIED', async () => {
    const lesson = await prisma.lesson.findFirst({ where: { isPublished: true, isPreview: true, course: { status: 'PUBLISHED' } } });
    await agent.post(`${API}/courses/${lesson.courseId}/enroll`);
    const r = await agent.post(`${API}/lessons/${lesson.id}/questions`).send({ text: 'Bu savol tasdiqlanmagan akkauntdan' });
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('noto\'g\'ri format 422, mavjud bo\'lmagan token 400', async () => {
    expect((await guest().post(`${API}/auth/verify-email`).send({ token: 'abc' })).status).toBe(422);
    const r = await guest().post(`${API}/auth/verify-email`).send({ token: 'a'.repeat(64) });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VERIFY_TOKEN_INVALID');
  });

  it('muddati o\'tgan token rad etiladi', async () => {
    const raw = await makeToken({ expiresAt: new Date(Date.now() - 1000) });
    expect((await guest().post(`${API}/auth/verify-email`).send({ token: raw })).status).toBe(400);
    expect((await prisma.user.findUnique({ where: { id: user.id } })).emailVerified).toBe(false);
  });

  it('qayta yuborish: 60 soniya ichida 429 RESEND_COOLDOWN', async () => {
    await makeToken(); // hozir yaratilgan
    const r = await agent.post(`${API}/auth/resend-verification`);
    expect(r.status).toBe(429);
    expect(r.body.code).toBe('RESEND_COOLDOWN');
    expect(Number(r.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('kutish o\'tgach — yangi token, eskilari bekor', async () => {
    await prisma.emailVerificationToken.updateMany({ where: { userId: user.id }, data: { createdAt: new Date(Date.now() - 120e3) } });
    const r = await agent.post(`${API}/auth/resend-verification`);
    expect(r.status).toBe(200);
    expect(r.body.data.verification.sent).toBe(false);
    expect(await prisma.emailVerificationToken.count({ where: { userId: user.id, usedAt: null } })).toBe(1);
  });

  it('to\'g\'ri token — tasdiqlanadi; ikkinchi marta ishlatib bo\'lmaydi; endi qayta yuborish 400', async () => {
    await prisma.emailVerificationToken.deleteMany({ where: { userId: user.id } });
    const raw = await makeToken();
    const ok = await guest().post(`${API}/auth/verify-email`).send({ token: raw });
    expect(ok.status).toBe(200);
    expect((await prisma.user.findUnique({ where: { id: user.id } })).emailVerified).toBe(true);
    expect((await guest().post(`${API}/auth/verify-email`).send({ token: raw })).status).toBe(400);
    const again = await agent.post(`${API}/auth/resend-verification`);
    expect(again.status).toBe(400);
    expect(again.body.code).toBe('ALREADY_VERIFIED');
  });

  it('mehmon qayta yubora olmaydi — 401', async () => {
    expect((await guest().post(`${API}/auth/resend-verification`)).status).toBe(401);
  });
});
