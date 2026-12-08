// Markaziy xato qayta ishlovchi: baza ishlamay qolsa — tushunarli 503 (umumiy 500 emas), ichki tafsilot chiqmaydi.
const { Prisma } = require('@prisma/client');
const { errorHandler } = require('../src/middleware/errorHandler');

const run = (err) => {
  const res = { status: vi.fn(() => res), json: vi.fn(() => res) };
  errorHandler(err, {}, res, () => {});
  return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] };
};

describe('errorHandler', () => {
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it("baza bilan aloqa yo'q (ECONNREFUSED) -> 503 DB_UNAVAILABLE", () => {
    const err = new Prisma.PrismaClientKnownRequestError('connect ECONNREFUSED 127.0.0.1:5433', { code: 'ECONNREFUSED', clientVersion: 'test' });
    const { status, body } = run(err);
    expect(status).toBe(503);
    expect(body.code).toBe('DB_UNAVAILABLE');
    expect(body.message).toMatch(/bazasi bilan aloqa yo'q/);
    expect(JSON.stringify(body)).not.toContain('5433');
  });

  it('P2002 -> 409, noma\'lum xato -> 500 (tafsilotsiz)', () => {
    expect(run(new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'test', meta: { target: ['email'] } })).status).toBe(409);
    const { status, body } = run(new Error('SELECT * FROM secret'));
    expect(status).toBe(500);
    expect(JSON.stringify(body)).not.toContain('secret');
  });
});
