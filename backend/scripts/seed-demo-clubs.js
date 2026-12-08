// Development uchun NAMUNA (DEMO) to'garaklar. Haqiqiy manzil, narx yoki jadval emas — UI'da "Namuna" yorlig'i chiqadi.
// - production'da ishlamaydi;
// - hech narsani o'chirmaydi; slug bo'yicha mavjud bo'lsa o'zgartirmaydi (qayta ishga tushirish xavfsiz);
// - rahbar sifatida mavjud birinchi faol o'qituvchi biriktiriladi (bo'lmasa — rahbarsiz).
// Ishga tushirish: npm run seed:demo-clubs --prefix backend
const prisma = require('../src/lib/prisma');

const CLUBS = [
  ['demo-dasturlash-togaragi', "Dasturlash to'garagi", 'dasturlash', 'HYBRID', 10, 16, 16,
    "Python va mantiqiy fikrlash: kichik o'yinlar va foydali dasturlar yozamiz.",
    "Boshlang'ich darajadagi o'quvchilar uchun. Har mashg'ulotda yangi tushuncha (o'zgaruvchi, shart, sikl, funksiya) amaliy topshiriq orqali o'rganiladi. Kurs oxirida har bir ishtirokchi o'z kichik loyihasini taqdim etadi."],
  ['demo-web-dasturlash', 'Web dasturlash', 'dasturlash', 'ONLINE', 14, 22, 20,
    "HTML, CSS va JavaScript bilan birinchi shaxsiy saytingizni yarating.",
    "Onlayn guruh mashg'ulotlari. Sahifa tuzilishi, chiroyli dizayn va interaktiv tugmalar. Har hafta uy vazifasi va kod sharhi. Kompyuter va internet kerak."],
  ['demo-robototexnika', 'Robototexnika', null, 'OFFLINE', 9, 15, 12,
    "Sensorlar va motorlar bilan robot yig'ish hamda dasturlash.",
    "Jamoaviy amaliy mashg'ulotlar: oddiy mexanizmlardan boshlab, chiziq bo'ylab yuruvchi robotgacha. Elektronika asoslari va xavfsizlik qoidalari o'rgatiladi."],
  ['demo-ingliz-tili', 'Ingliz tili (suhbat klubi)', null, 'HYBRID', 12, 25, 15,
    "Erkin gaplashishni mashq qiladigan suhbat klubi.",
    "Har mashg'ulot bitta mavzu atrofida: lug'at, qisqa o'yinlar va juftlikda suhbat. Daraja: A2 va undan yuqori."],
  ['demo-grafik-dizayn', 'Grafik dizayn', 'dizayn', 'ONLINE', 13, 30, 18,
    "Rang, kompozitsiya va shrift: ijtimoiy tarmoq uchun dizaynlar yaratamiz.",
    "Bepul dasturlarda amaliy ishlar: post, banner, logotip eskizi. Har hafta ishlaringiz guruhda muhokama qilinadi."],
  ['demo-matematika', "Matematika to'garagi", null, 'OFFLINE', 10, 17, 14,
    "Olimpiada masalalari va mantiqiy jumboqlar.",
    "Qiziqarli masalalar orqali mantiqiy fikrlashni rivojlantirish. Har mashg'ulotda yangi usul va mustaqil yechish uchun masalalar to'plami."],
];

async function main() {
  if (process.env.NODE_ENV === 'production') {
    console.error("Namuna to'garaklar production muhitida yaratilmaydi.");
    process.exit(1);
  }
  const teacher = await prisma.user.findFirst({ where: { role: 'TEACHER', isActive: true }, orderBy: { id: 'asc' }, select: { id: true } });
  let created = 0;
  for (const [slug, title, catSlug, mode, minAge, maxAge, capacity, shortDescription, description] of CLUBS) {
    // eslint-disable-next-line no-await-in-loop
    if (await prisma.club.findUnique({ where: { slug } })) continue;
    // eslint-disable-next-line no-await-in-loop
    const cat = catSlug ? await prisma.category.findUnique({ where: { slug: catSlug } }) : null;
    // eslint-disable-next-line no-await-in-loop
    await prisma.club.create({
      data: {
        slug, title, shortDescription, description, mode, minAge, maxAge, capacity,
        categoryId: cat?.id ?? null,
        teacherId: teacher?.id ?? null,
        scheduleText: "Namuna jadval — haqiqiy jadvalni o'qituvchi kiritadi",
        locationText: mode === 'ONLINE' ? null : "Namuna — manzil ko'rsatilmagan",
        status: 'PUBLISHED', enrollmentOpen: true, isDemo: true,
      },
    });
    created += 1;
  }
  console.log(`Namuna to'garaklar: ${created} ta yaratildi, ${CLUBS.length - created} tasi oldindan bor edi.`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
