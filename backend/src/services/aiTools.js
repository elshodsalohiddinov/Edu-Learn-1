// AI ustoz uchun "asboblar" (Claude tool use). Model platforma bazasidan faqat O'QIYDI:
// nashr qilingan kurslar va darslarni qidiradi, kurs dasturini ko'radi, talabaning o'z progressini oladi.
// Hech qanday yozish/o'chirish yo'q. Har bir asbob joriy foydalanuvchi huquqlari bilan ishlaydi.
// Model bergan kirish ma'lumotlari ishonchsiz — har biri Zod bilan tekshiriladi.
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { escapeLike, searchTerms } = require('../utils/search');
const { buildWhere, toCard, CARD_INCLUDE, withRatings } = require('../controllers/courses.controller');
const clubsSvc = require('./clubs');

const LEVELS = { BEGINNER: "Boshlang'ich", INTERMEDIATE: "O'rta", ADVANCED: 'Yuqori' };

const TOOLS = [
  {
    name: 'kurslarni_qidirish',
    description:
      "EduLearn katalogidagi nashr qilingan kurslar va darslarni qidiradi (kurs nomi, tavsifi, kategoriyasi, o'qituvchisi va dars nomlari bo'yicha). "
      + "Foydalanuvchi biror mavzu, dasturlash tili, kasb yoki ko'nikma bo'yicha kurs yoki dars so'rasa, nimani o'qishni so'rasa "
      + "yoki tavsiya kerak bo'lsa — javob berishdan OLDIN shu asbobni chaqir. Kalit so'zlarni qisqa ber (masalan: \"python\", \"react\", \"ingliz tili\", \"sql join\"). "
      + "Bo'sh so'z — eng mashhur kurslar. Natijada har bir kurs uchun url va mos kelgan darslar bo'ladi.",
    input_schema: {
      type: 'object',
      properties: {
        soz: { type: 'string', description: "Qidiruv so'zlari, 0–6 so'z. Bo'sh qator — mashhur kurslar." },
        daraja: { type: 'string', enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'], description: 'Ixtiyoriy daraja filtri' },
      },
      required: ['soz'],
      additionalProperties: false,
    },
  },
  {
    name: 'kurs_darslari',
    description:
      "Bitta kursning to'liq dasturini qaytaradi: darslar nomi, tartibi, davomiyligi, videosi bor-yo'qligi va har bir darsga havola. "
      + "Foydalanuvchi aniq kurs ichidagi mavzu yoki darsni so'raganda, yoki qaysi darsdan boshlashni bilmoqchi bo'lsa ishlat.",
    input_schema: {
      type: 'object',
      properties: { slug: { type: 'string', description: "Kurs slug'i (kurslarni_qidirish natijasidagi 'slug')" } },
      required: ['slug'],
      additionalProperties: false,
    },
  },
  {
    name: 'togaraklarni_qidirish',
    description:
      "EduLearn'dagi nashr qilingan jonli to'garaklarni (muntazam mashg'ulotlar: robototexnika, dasturlash, til va h.k.) qidiradi: "
      + "nomi, tavsifi, format (onlayn/oflayn), jadval, yosh chegarasi, qabul holati va bo'sh joylar. "
      + "Foydalanuvchi to'garak, klub, jonli mashg'ulot so'rasa yoki \"qaysi to'garak mos\" desa ishlat. Bo'sh so'z — barcha ochiq to'garaklar. "
      + "Arizalar va shaxsiy ma'lumotlar bu yerda YO'Q.",
    input_schema: {
      type: 'object',
      properties: { soz: { type: 'string', description: "Qidiruv so'zlari (masalan: \"robototexnika\", \"ingliz\"). Bo'sh — hammasi." } },
      required: ['soz'],
      additionalProperties: false,
    },
  },
  {
    name: 'saytdan_qidirish',
    description:
      "Butun saytdan bitta so'z bo'yicha qidiradi: kurslar (va ulardagi darslar), to'garaklar va o'qituvchilar — hammasi havolasi bilan. "
      + "Mavzu ish doirasidan tashqari yoki noaniq ko'rinsa (masalan: \"futbol\", \"matematika\", \"biznes\", \"rasm chizish\") — rad etishdan OLDIN "
      + "shu asbob bilan saytda unga aloqador narsa bor-yo'qligini tekshir. Kalit so'zni qisqa ber (1–3 so'z).",
    input_schema: {
      type: 'object',
      properties: { soz: { type: 'string', description: "Qidiruv so'zi, 1–3 so'z (masalan: \"futbol\", \"matematika\")" } },
      required: ['soz'],
      additionalProperties: false,
    },
  },
  {
    name: 'platforma_haqida',
    description:
      "EduLearn haqidagi umumiy ma'lumot bazadan: yo'nalishlar (kategoriyalar) va har biridagi nashr qilingan kurslar, "
      + "o'qituvchilar (ismi, qisqa tavsifi, kurslari soni, sahifasi), to'garaklar soni va jami raqamlar. "
      + "\"Qanday yo'nalishlar bor?\", \"qaysi o'qituvchilar bor?\", \"nechta kurs bor?\", \"dizayn bo'yicha nima bor?\" kabi savollarda ishlat.",
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'mening_kurslarim',
    description:
      "Tizimga kirgan talabaning yozilgan kurslari, har birining progressi va keyingi o'qilishi kerak bo'lgan darsga havola. "
      + "\"Qayerda to'xtadim?\", \"endi nima o'qiy?\", \"progressim qanday?\" kabi savollarda ishlat. Talaba bo'lmasa xato qaytaradi.",
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

const searchInput = z.object({
  soz: z.string().max(120).default(''),
  daraja: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
});
const courseInput = z.object({ slug: z.string().trim().min(1).max(160).regex(/^[a-z0-9-]+$/) });

// Talaba yozilgan bo'lsa — dars sahifasiga, aks holda kurs sahifasiga havola
const lessonUrl = (course, lessonId, enrolled) => (enrolled ? `/student/learn/${course.id}/${lessonId}` : `/courses/${course.slug}`);

async function enrolledSet(user, courseIds) {
  if (user?.role !== 'STUDENT' || !courseIds.length) return new Set();
  const rows = await prisma.enrollment.findMany({ where: { studentId: user.id, courseId: { in: courseIds } }, select: { courseId: true } });
  return new Set(rows.map((r) => r.courseId));
}

