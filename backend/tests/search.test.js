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

