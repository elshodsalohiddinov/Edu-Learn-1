// Admin amallari tarixi (audit log): rol va holat o'zgarishlari shu yerga yoziladi.
// Har doim asosiy o'zgarish bilan BITTA tranzaksiya ichida chaqiriladi (`tx`),
// shunda o'zgarish bo'lib, tarix yozilmay qolishi (yoki aksincha) mumkin emas.
async function audit(tx, { actorId, targetUserId = null, action, oldValue = null, newValue = null }) {
  return tx.adminAuditLog.create({ data: { actorId, targetUserId, action, oldValue, newValue } });
}

module.exports = { audit };
