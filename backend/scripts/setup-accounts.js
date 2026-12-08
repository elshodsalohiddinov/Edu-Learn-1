// Loyiha egasi uchun bitta buyruq:  npm run accounts:setup
// backend/.env dagi qiymatlardan:
//   1) super admin  — ADMIN_EMAIL, ADMIN_PASSWORD                 -> kirish: /admin/login
//   2) o'qituvchi   — TEACHER_EMAIL, TEACHER_PASSWORD,
//                     TEACHER_FIRST_NAME, TEACHER_LAST_NAME       -> kirish: /teacher/login
//   3) barcha "Namuna" kurslar va to'garaklar shu o'qituvchiga biriktiriladi.
// Akkaunt bor bo'lsa — roli to'g'rilanadi va paroli .env dagiga almashadi (eski sessiyalar bekor bo'ladi).
// Oldin bazaning zaxira nusxasi olinadi (backend/backups/). Parollar ekranga chiqarilmaydi.
// Buyruqni qayta ishga tushirish xavfsiz: parolni o'zgartirsangiz — shunchaki qayta ishga tushiring.
require('dotenv').config({ path: require('node:path').resolve(__dirname, '../.env'), quiet: true });
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const prisma = require('../src/lib/prisma');
const { readAccountEnv, setupAccounts } = require('../src/services/accountSetup');

async function main() {
  const accounts = readAccountEnv(process.env); // avval tekshiruv — bazaga hali tegilmaydi

  // Zaxira nusxa; muvaffaqiyatsiz bo'lsa davom etmaymiz
  execFileSync(process.execPath, [path.join(__dirname, 'backup-db.js')], { stdio: 'inherit' });

  const r = await prisma.$transaction((tx) => setupAccounts(tx, accounts), { timeout: 30000 });

  console.log('');
  console.log(`Super admin: ${r.admin.user.email} — ${r.admin.action}. Kirish: /admin/login`);
  console.log(`O'qituvchi:  ${r.teacher.user.email} (${r.teacher.user.firstName} ${r.teacher.user.lastName}) — ${r.teacher.action}. Kirish: /teacher/login`);
  console.log(`O'qituvchiga biriktirildi: ${r.courses} ta namuna kurs, ${r.clubs} ta namuna to'garak.`);
  if (r.clubs) console.log("To'garaklar jadvali va manzilini o'qituvchi panelidagi \"To'garaklarim\" sahifasida kiriting.");
}

main()
  .catch((e) => {
    console.error(`Xato: ${e.message}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
