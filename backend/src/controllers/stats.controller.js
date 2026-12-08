// Talaba va o'qituvchi statistikasi. Hamma raqam bazadan hisoblanadi — taxminiy yoki "chiroyli" soxta qiymat yo'q.
// Ma'lumot bo'lmasa — nol va bo'sh ro'yxat qaytadi; frontend buni "hali ma'lumot yo'q" deb ko'rsatadi.
const prisma = require('../lib/prisma');
const { sendSuccess } = require('../utils/http');

const MONTHS = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
// O'zbekistonda yozgi vaqt yo'q — doimiy UTC+5. Kunlar Toshkent vaqti bo'yicha guruhlanadi.
const TZ_MS = 5 * 60 * 60 * 1000;
const dayKey = (d) => new Date(d.getTime() + TZ_MS).toISOString().slice(0, 10);
const monthKey = (d) => dayKey(d).slice(0, 7);

function lastDays(n) {
  const out = [];
  const today = new Date(Date.now() + TZ_MS);
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
    const key = d.toISOString().slice(0, 10);
    out.push({ key, label: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`, count: 0 });
  }
  return out;
}

function lastMonths(n) {
  const out = [];
  const now = new Date(Date.now() + TZ_MS);
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push({ key: d.toISOString().slice(0, 7), month: MONTHS[d.getUTCMonth()], count: 0 });
  }
  return out;
}

// Bugundan (yoki kechadan) orqaga ketma-ket faol kunlar soni
function streak(daySet) {
  const days = lastDays(366).reverse();
  let i = daySet.has(days[0].key) ? 0 : 1; // bugun hali o'qimagan bo'lsa ham kechagi seriya uzilmaydi
  let n = 0;
  for (; i < days.length && daySet.has(days[i].key); i++) n++;
  return n;
}

