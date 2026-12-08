// Admin: tizim holati. Faqat holat (sozlangan/ishlayapti) ko'rsatiladi — kalit, parol va manzillar HECH QACHON qaytarilmaydi.
// "configured" — kalit .env da bor; "verified" — shu so'rovda haqiqatan tekshirildi (masalan baza). Ikkalasi aralashtirilmaydi.
const fs = require('node:fs');
const prisma = require('../lib/prisma');
const config = require('../config/env');
const { sendSuccess } = require('../utils/http');
const ai = require('../services/ai');
const { UPLOAD_DIR } = require('./materials.controller');

async function status(_req, res) {
  const t0 = Date.now();
  let db = { ok: false };
  try {
    await prisma.$queryRaw`SELECT 1`;
    db = { ok: true, latencyMs: Date.now() - t0 };
  } catch (e) {
    db = { ok: false, error: 'Bazaga ulanib bo\'lmadi' };
  }
  let uploads = { ok: false };
  try {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    fs.accessSync(UPLOAD_DIR, fs.constants.W_OK);
    uploads = { ok: true };
  } catch { uploads = { ok: false, error: 'Yuklash papkasiga yozib bo\'lmaydi' }; }

  const [users, courses, lessons, videoLessons, quizzes, certificates, reviews, questions, unreadNotifications] = await Promise.all([
    prisma.user.count(), prisma.course.count(), prisma.lesson.count(), prisma.lesson.count({ where: { videoId: { not: null } } }),
    prisma.quiz.count(), prisma.certificate.count(), prisma.courseReview.count(), prisma.lessonQuestion.count(),
    prisma.notification.count({ where: { readAt: null } }),
  ]);

  sendSuccess(res, {
    environment: config.isProd ? 'production' : (config.isTest ? 'test' : 'development'),
    node: process.version,
    uptimeSeconds: Math.round(process.uptime()),
    checks: { database: db, uploads },
    integrations: {
      email: { configured: config.mail.enabled, note: config.mail.enabled ? 'SMTP sozlangan (yuborish shu yerda sinab ko\'rilmaydi)' : 'SMTP sozlanmagan — xatlar faqat development konsoliga chiqadi' },
      ai: { configured: ai.isConfigured(), model: config.ai.model, note: ai.isConfigured() ? 'AI_API_KEY bor (haqiqiy so\'rov shu yerda yuborilmaydi)' : 'AI_API_KEY yo\'q — AI yordamchi "sozlanmagan" deb ko\'rsatiladi' },
      googleOAuth: { configured: config.google.enabled },
      youtubeSearch: { configured: Boolean(config.youtubeApiKey), note: 'Video qidiruv uchun (ixtiyoriy). Video tekshiruvi (oEmbed) kalitsiz ishlaydi.' },
    },
    counts: { users, courses, lessons, videoLessons, quizzes, certificates, reviews, questions, unreadNotifications },
  });
}

module.exports = { status };
