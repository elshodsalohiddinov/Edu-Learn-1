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

