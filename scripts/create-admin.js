// Birinchi super adminni yaratish (bir martalik CLI buyruq):
//   npm run admin:create
// Mavjud admin parolini .env dagi yangi qiymatga almashtirish:
//   npm run admin:create -- --reset-password
// .env dagi ADMIN_EMAIL mavjud oddiy akkaunt bo'lsa, uni super admin qilish (faqat aniq buyruq bilan):
//   npm run admin:create -- --promote
// Email va parol backend/.env dagi ADMIN_EMAIL va ADMIN_PASSWORD dan olinadi — kodda yozilmaydi.
require('dotenv').config({ path: require('node:path').resolve(__dirname, '../.env'), quiet: true });
const prisma = require('../src/lib/prisma');
const { createSuperAdmin, resetSuperAdminPassword, promoteToSuperAdmin } = require('../src/services/adminAccount');

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  // ADMIN_EMAIL — loyiha egasining mavjud akkaunti bo'lsa: aniq ruxsat bilan super admin qilish
  if (process.argv.includes('--promote')) {
    const { promoted, user, oldRole } = await promoteToSuperAdmin({ email, password });
    console.log(promoted
      ? `${user.email}: ${oldRole} -> SUPER_ADMIN. Parol .env dagi ADMIN_PASSWORD. Kirish: /admin/login`
      : `${user.email} allaqachon super admin.`);
    return;
  }

  if (process.argv.includes('--reset-password')) {
    const user = await resetSuperAdminPassword({ email, password });
    console.log(`${user.email} paroli .env dagi ADMIN_PASSWORD ga almashtirildi.`);
    return;
  }

  const { created, user } = await createSuperAdmin({
    email,
    password,
    firstName: process.env.ADMIN_FIRST_NAME || 'Super',
    lastName: process.env.ADMIN_LAST_NAME || 'Admin',
  });
  if (created) console.log(`Super admin yaratildi: ${user.email}. Kirish sahifasi: /admin`);
  else console.log(`Super admin allaqachon mavjud: ${user.email}. Parolni yangilash: npm run admin:create -- --reset-password`);
}

main()
  .catch((e) => {
    console.error(`Xato: ${e.message}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
