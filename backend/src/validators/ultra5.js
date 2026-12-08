// ULTRA 5.0 funksiyalari uchun validatsiya sxemalari: savol-javob, test, sharh, material,
// bildirishnoma, AI yordamchi, email tasdiqlash.
const { z, id, pagination } = require('./common');

// Foydalanuvchi matni: boshqaruv belgilari olib tashlanadi, 3 tadan ortiq bo'sh qator qisqartiriladi.
// HTML saqlanmaydi va hech qachon HTML sifatida chiqarilmaydi (React matnni o'zi ekranlaydi).
const cleanText = (min, max, label) => z
  .string({ message: `${label} majburiy` })
  // eslint-disable-next-line no-control-regex
  .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\n{4,}/g, '\n\n\n').trim())
  .pipe(z.string()
    .min(min, { message: `${label} kamida ${min} ta belgidan iborat bo'lsin` })
    .max(max, { message: `${label} ko'pi bilan ${max} ta belgi` }));

// ---------- Savol-javob ----------
const qaText = cleanText(10, 2000, 'Matn');
const questionBody = z.object({ text: qaText });
const questionQuery = z.object({
  filter: z.enum(['all', 'mine', 'unanswered'], { message: "Filtr noto'g'ri" }).default('all'),
  ...pagination,
  limit: z.coerce.number().int().min(1).max(30).default(10),
});
const inboxQuery = z.object({
  status: z.enum(['unanswered', 'answered', 'all'], { message: "Holat noto'g'ri" }).default('unanswered'),
  ...pagination,
});
const moderation = z.object({ status: z.enum(['VISIBLE', 'HIDDEN'], { message: "Holat noto'g'ri" }) });
const questionIdParam = z.object({ questionId: id });
const answerIdParam = z.object({ answerId: id });

// ---------- Test (quiz) ----------
const option = z.object({
  text: cleanText(1, 300, 'Variant'),
  isCorrect: z.boolean({ message: 'true yoki false' }),
});
const quizQuestion = z.object({
  text: cleanText(3, 1000, 'Savol'),
  // MVP: aynan 4 ta variant, bittasi to'g'ri
  options: z.array(option).length(4, { message: 'Har bir savolda 4 ta variant bo\'lishi kerak' })
    .refine((o) => o.filter((x) => x.isCorrect).length === 1, { message: 'Aynan bitta to\'g\'ri javob belgilang' }),
});
const quizFields = {
  title: cleanText(3, 150, 'Test nomi'),
  description: z.string().trim().max(1000).default(''),
  passPercent: z.coerce.number().int().min(1).max(100).default(70),
  maxAttempts: z.coerce.number().int().min(0).max(20).default(3),
  timeLimitMinutes: z.union([z.null(), z.coerce.number().int().min(1).max(180)]).default(null),
  isFinal: z.boolean().default(false),
  isPublished: z.boolean().default(false),
  questions: z.array(quizQuestion).min(1, { message: 'Kamida bitta savol' }).max(50, { message: "Ko'pi bilan 50 ta savol" }),
};
const quizBody = z.object(quizFields);
const quizIdParam = z.object({ quizId: id });
const quizSubmit = z.object({
  attemptId: id,
  answers: z.array(z.object({ questionId: id, optionId: id })).max(50),
});

// ---------- Sharh ----------
const reviewBody = z.object({
  rating: z.coerce.number().int().min(1, { message: '1 dan 5 gacha' }).max(5, { message: '1 dan 5 gacha' }),
  comment: z.string().trim().max(1000, { message: "Ko'pi bilan 1000 ta belgi" }).default('')
    // eslint-disable-next-line no-control-regex
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')),
});
const reviewIdParam = z.object({ reviewId: id });
const reviewQuery = z.object({ ...pagination, limit: z.coerce.number().int().min(1).max(30).default(10) });

// ---------- Material ----------
const materialLink = z.object({
  title: cleanText(2, 150, 'Material nomi'),
  url: z.url({ protocol: /^https$/, message: 'Faqat https:// bilan boshlanadigan havola' }).max(500),
});
const materialIdParam = z.object({ materialId: id });

// ---------- Bildirishnomalar ----------
const notificationQuery = z.object({
  unread: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
  ...pagination,
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
const notificationIdParam = z.object({ notificationId: id });

// ---------- AI yordamchi ----------
const aiMessage = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().max(4000),
});
const aiChat = z.object({
  // Kontekst: qaysi kurs/dars haqida gaplashilyapti (ixtiyoriy)
  courseId: id.optional(),
  lessonId: id.optional(),
  // Sayt bo'ylab vidjet: kurs sahifasidagi slug va joriy sahifa manzili (faqat kontekst uchun)
  courseSlug: z.string().trim().max(160).regex(/^[a-z0-9-]+$/).optional(),
  clubSlug: z.string().trim().max(140).regex(/^[a-z0-9-]+$/).optional(),
  page: z.string().trim().max(200).regex(/^\/(?!\/)[\w\-/.%?=&]*$/).optional(),
  action: z.enum(['chat', 'explain', 'quiz', 'plan', 'example', 'recommend']).default('chat'),
  message: cleanText(1, 1500, 'Xabar'),
  // Oldingi xabarlar (faqat brauzerda saqlanadi) — ko'pi bilan oxirgi 12 tasi (suhbat mazmuni eslab qolinsin)
  history: z.array(aiMessage).max(12).default([]),
});

// ---------- Email tasdiqlash ----------
const verifyEmail = z.object({
  token: z.string({ message: "Havola noto'g'ri" }).trim().regex(/^[a-f0-9]{64}$/, { message: "Havola noto'g'ri yoki buzilgan" }),
});

module.exports = {
  questionBody, questionQuery, inboxQuery, moderation, questionIdParam, answerIdParam,
  quizBody, quizIdParam, quizSubmit,
  reviewBody, reviewIdParam, reviewQuery,
  materialLink, materialIdParam,
  notificationQuery, notificationIdParam,
  aiChat, verifyEmail,
};
