// Admin tizim holati: faqat admin; javobda maxfiy qiymatlar (kalit, parol, baza manzili) yo'q
const { API, asAdmin, asStudent, asTeacher } = require('./helpers');

describe('Tizim holati', () => {
  it('talaba va o\'qituvchi 403', async () => {
    expect((await (await asStudent()).get(`${API}/admin/system`)).status).toBe(403);
    expect((await (await asTeacher()).get(`${API}/admin/system`)).status).toBe(403);
  });
  it('admin: baza tekshiruvi ishlaydi, integratsiyalar holati, maxfiy qiymat yo\'q', async () => {
    const r = await (await asAdmin()).get(`${API}/admin/system`);
    expect(r.status).toBe(200);
    expect(r.body.data.checks.database.ok).toBe(true);
    expect(r.body.data.integrations.ai.configured).toBe(false);
    const text = JSON.stringify(r.body);
    for (const k of ['DATABASE_URL', 'JWT_SECRET', 'SMTP_PASS', 'ADMIN_PASSWORD', 'AI_API_KEY']) {
      const v = process.env[k];
      if (v && v.length > 3) expect(text).not.toContain(v);
    }
    expect(text).not.toMatch(/postgres(ql)?:\/\//);
  });
});
