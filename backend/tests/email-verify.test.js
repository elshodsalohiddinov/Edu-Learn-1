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

