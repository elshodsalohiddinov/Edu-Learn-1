// To'garaklar uchun umumiy yorliqlar va telefon formatlash
export const MODES = { ONLINE: 'Onlayn', OFFLINE: 'Joyida (oflayn)', HYBRID: 'Aralash' };
export const MODES_SHORT = { ONLINE: 'Onlayn', OFFLINE: 'Oflayn', HYBRID: 'Aralash' };
export const ENROLLMENT = {
  OPEN: ['Qabul ochiq', 'bg-emerald-50 text-emerald-700'],
  FULL: ["Joy qolmagan", 'bg-amber-50 text-amber-800'],
  CLOSED: ['Qabul yopilgan', 'bg-slate-100 text-slate-600'],
};
export const APP_STATUS = {
  PENDING: ["Ko'rib chiqilmoqda", 'bg-amber-50 text-amber-800'],
  APPROVED: ['Qabul qilindi', 'bg-emerald-50 text-emerald-700'],
  REJECTED: ['Rad etildi', 'bg-red-50 text-red-700'],
  CANCELLED: ['Bekor qilindi', 'bg-slate-100 text-slate-600'],
};
export const CLUB_STATUS = { DRAFT: 'Qoralama', PUBLISHED: 'Nashr qilingan', ARCHIVED: 'Arxivda' };

// "+998901234567" -> "+998 90 123 45 67"
export function formatPhone(p) {
  const m = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(p || '');
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : p || '';
}

// Yozish paytidagi niqob: "+998 " dan keyin 9 ta raqam "XX XXX XX XX" ko'rinishida.
// + bilan boshqa davlat kodi yozilsa (+7, +971 ...) — niqob qo'llanmaydi (xalqaro raqam).
// Kursor "+998" oldida turib yozilsa ham ("9+998 ") yoki 99 8.. operator kodi bo'lsa ham raqam buzilmaydi.
export function maskUzPhone(input) {
  const raw = String(input || '');
  const all = raw.replace(/\D/g, '');
  if (raw.trimStart().startsWith('+') && all && !'998'.startsWith(all.slice(0, 3))) return raw.replace(/[^\d+ ]/g, '').slice(0, 18);
  const hadPrefix = raw.includes('+998');
  let d = raw.replace('+998', '').replace(/\D/g, '');
  if (!hadPrefix && d.length > 9 && d.startsWith('998')) d = d.slice(3); // "998901234567" joylashtirilgan
  d = d.slice(0, 9);
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return `+998 ${parts.join(' ')}`;
}

export const ageText = (c) => (c.minAge || c.maxAge ? `${c.minAge ?? '?'}–${c.maxAge ?? '?'} yosh` : null);

// Server bilan bir xil qoida: "+998 90 123 45 67" / "90 123 45 67" / xalqaro "+..." (8–15 raqam)
export function isValidPhone(v) {
  const s = String(v || '').trim();
  const d = s.replace(/\D/g, '');
  if (/^998\d{9}$/.test(d)) return true;
  if (/^\d{9}$/.test(d) && !s.startsWith('+')) return true;
  return s.startsWith('+') && !d.startsWith('998') && /^[1-9]\d{7,14}$/.test(d);
}
