// Qidiruv yordamchilari: so'zlarga ajratish, LIKE belgilarini ekranlash, kirill -> lotin.

// Prisma `contains` PostgreSQL'da LIKE '%...%' ga aylanadi va foydalanuvchi yozgan % yoki _ ni
// ekranlamaydi — "%" deb qidirilsa hamma narsa chiqib qolardi. Shuning uchun ularni ekranlaymiz.
const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

// O'zbek kirill yozuvi -> lotin (foydalanuvchi "питон" yoki "дизайн" deb yozsa ham topilsin)
const MAP = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh',
  ъ: "'", ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: "o'", қ: 'q', ғ: "g'", ҳ: 'h',
};
function cyrToLat(s) {
  return s.toLowerCase().split('').map((ch) => (MAP[ch] !== undefined ? MAP[ch] : ch)).join('');
}

// "react  хук" -> [['react'], ['хук', 'xuk']] — har bir so'z uchun variantlar (ko'pi bilan 6 so'z)
function searchTerms(raw) {
  return String(raw || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .map((w) => {
      const lat = cyrToLat(w);
      return [...new Set([w, lat].filter((x) => x.length > 0))];
    });
}

module.exports = { escapeLike, cyrToLat, searchTerms };
