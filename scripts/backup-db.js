// Migratsiyadan oldin lokal bazaning zaxira nusxasi (JSON). pg_dump o'rnatilmagan bo'lsa ham ishlaydi.
// Ishlatish: npm run db:backup  ->  backend/backups/edulearn-YYYY-MM-DD-HHMMSS.json
// backups/ papkasi .gitignore da: ichida parol hash'lari bor, repoga QO'SHILMAYDI.
const fs = require('node:fs');
const path = require('node:path');
const prisma = require('../src/lib/prisma');

async function main() {
  const tables = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations' ORDER BY tablename`;
  const dump = { createdAt: new Date().toISOString(), tables: {} };
  for (const { tablename } of tables) {
    // Jadval nomi faqat pg_tables dan olinadi (foydalanuvchi kiritmaydi), shuning uchun xavfsiz
    dump.tables[tablename] = await prisma.$queryRawUnsafe(`SELECT * FROM "${tablename}"`);
  }
  const dir = path.resolve(__dirname, '..', 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  const file = path.join(dir, `edulearn-${stamp}.json`);
  fs.writeFileSync(file, JSON.stringify(dump, (_k, v) => (typeof v === 'bigint' ? Number(v) : v), 2));
  const counts = Object.entries(dump.tables).map(([t, rows]) => `${t}: ${rows.length}`).join(', ');
  console.log(`Zaxira nusxa: ${file}\n${counts}`);
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
