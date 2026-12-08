// Sayt ichidagi bildirishnomalarni yaratish (bitta joy).
// dedupeKey — bitta hodisa uchun bir foydalanuvchiga ikki marta xabar bormasin
// (masalan, dars qayta-qayta nashr/qoralama qilinsa ham "yangi dars" xabari bitta bo'ladi).
const prisma = require('../lib/prisma');

async function notify(userIds, { type, title, body = '', link = null, dedupeKey = null }) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return 0;
  const res = await prisma.notification.createMany({
    data: ids.map((userId) => ({
      userId, type, title: title.slice(0, 200), body: body.slice(0, 500), link, dedupeKey,
    })),
    skipDuplicates: true, // (userId, dedupeKey) unikal — takror yaratilmaydi
  });
  return res.count;
}

// Bildirishnoma xatosi asosiy amalni (masalan javob yozishni) buzmasligi kerak
function notifySafe(userIds, payload) {
  return notify(userIds, payload).catch((e) => {
    console.error('Bildirishnoma yaratilmadi:', e.message);
    return 0;
  });
}

module.exports = { notify, notifySafe };
