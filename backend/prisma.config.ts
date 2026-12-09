// Prisma 7 sozlamalari: sxema, migratsiyalar va seed qayerdaligi, bazaga ulanish manzili.
import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node prisma/seed.js',
  },
  datasource: {
    // Migratsiya (prisma migrate) uchun to'g'ridan-to'g'ri ulanish kerak: pooled (PgBouncer) ulanishda
    // "advisory lock" ishlamay, migratsiya yiqilishi mumkin. Neon/Vercel DATABASE_URL_UNPOOLED ni beradi;
    // u yo'q bo'lsa (lokal) — oddiy DATABASE_URL. Ilovaning o'zi doim DATABASE_URL bilan ishlaydi.
    url: process.env.DATABASE_URL_UNPOOLED || env('DATABASE_URL'),
  },
});
