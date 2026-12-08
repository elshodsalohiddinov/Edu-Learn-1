// Kurs qidiruvi va filtrlari
const { API, guest } = require('./helpers');
const { escapeLike, cyrToLat, searchTerms } = require('../src/utils/search');

const total = async (qs) => (await guest().get(`${API}/courses?${qs}`)).body.meta.total;

describe('qidiruv yordamchilari (unit)', () => {
  it('LIKE belgilari ekranlanadi', () => {
    const BS = String.fromCharCode(92); // teskari chiziq
    expect(escapeLike('50%_a')).toBe(`50${BS}%${BS}_a`);
    expect(escapeLike(`a${BS}b`)).toBe(`a${BS}${BS}b`);
  });
  it('kirill -> lotin', () => {
    expect(cyrToLat('Дизайн')).toBe('dizayn');
    expect(cyrToLat('ўқув')).toBe("o'quv");
  });
  it("so'zlarga ajratadi (ko'pi bilan 6)", () => {
    expect(searchTerms('  react   hook ')).toEqual([['react'], ['hook']]);
    expect(searchTerms('a b c d e f g h')).toHaveLength(6);
    expect(searchTerms('')).toEqual([]);
  });
});

describe('GET /courses qidiruv va filtrlar', () => {
  it('% va _ hamma kursni qaytarmaydi', async () => {
    // % endi oddiy belgi: "zz%zz" hech narsaga mos kelmaydi (ilgari % "istalgan matn" bo'lib hammasi chiqardi)
    expect(await total('search=zz%25zz')).toBe(0);
    expect(await total('search=a_b_c_d')).toBe(0);
  });

  it("bir nechta so'z — hammasi mos kelishi kerak (AND)", async () => {
    const one = await total('search=Python');
    const both = await total('search=Python%20xyzqwe');
    expect(one).toBeGreaterThan(0);
    expect(both).toBe(0);
  });

  it("o'qituvchi ismi va kategoriya nomi bo'yicha topadi", async () => {
    expect(await total('search=Sardor')).toBeGreaterThan(0);
    expect(await total('search=dizayn')).toBeGreaterThan(0);
  });

  it('kirill yozuvida ham topadi', async () => {
    expect(await total(`search=${encodeURIComponent('дизайн')}`)).toBe(await total('search=dizayn'));
  });

  it('filtrlar birga ishlaydi, faqat nashr qilingan kurslar', async () => {
    const res = await guest().get(`${API}/courses?level=BEGINNER&category=dasturlash&sort=title&limit=50`);
    expect(res.status).toBe(200);
    for (const c of res.body.data) {
      expect(c.level).toBe('BEGINNER');
      expect(c.category.slug).toBe('dasturlash');
      expect(c.status).toBe('PUBLISHED');
    }
    const titles = res.body.data.map((c) => c.title);
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })) || titles);
  });

  it('noto\'g\'ri parametrlar 422, juda uzun qidiruv 422', async () => {
    expect((await guest().get(`${API}/courses?hasVideo=ha`)).status).toBe(422);
    expect((await guest().get(`${API}/courses?sort=random`)).status).toBe(422);
    expect((await guest().get(`${API}/courses?search=${'a'.repeat(101)}`)).status).toBe(422);
  });

  it('sahifalash: limit va page', async () => {
    const res = await guest().get(`${API}/courses?limit=2&page=1`);
    expect(res.body.data.length).toBeLessThanOrEqual(2);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 2 });
  });

  it("natija yo'q — bo'sh ro'yxat (xato emas)", async () => {
    const res = await guest().get(`${API}/courses?search=zzzznotfound`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});
