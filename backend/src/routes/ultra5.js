// ULTRA 5.0 marshrutlari: savol-javob, testlar, sertifikatlar, sharhlar, materiallar,
// bildirishnomalar, AI yordamchi, email tasdiqlash, statistika.
// Har bir qatorda: autentifikatsiya -> rol -> (cheklov) -> validatsiya -> controller.
// Resursga egalik (IDOR himoyasi) controller/service ichida tekshiriladi.
const { Router } = require('express');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { qaLimiter, aiChatLimiter } = require('../middleware/rateLimit');
const s = require('../validators/schemas');
const u = require('../validators/ultra5');
const qa = require('../controllers/qa.controller');
const materials = require('../controllers/materials.controller');
const stats = require('../controllers/stats.controller');
const ai = require('../controllers/ai.controller');
const quiz = require('../controllers/quiz.controller');
const certs = require('../controllers/certificates.controller');
const reviews = require('../controllers/reviews.controller');
const notes = require('../controllers/notifications.controller');

const STUDENT = 'STUDENT';
const TEACHER = 'TEACHER';
const ADMIN = 'SUPER_ADMIN';

const r = Router();

// ---------- SAVOL-JAVOB ----------
r.get('/lessons/:lessonId/questions', authenticate, validate({ params: s.lessonIdParam, query: u.questionQuery }), qa.list);
r.post('/lessons/:lessonId/questions', authenticate, requireRole(STUDENT), qaLimiter, validate({ params: s.lessonIdParam, body: u.questionBody }), qa.ask);
r.patch('/questions/:questionId', authenticate, qaLimiter, validate({ params: u.questionIdParam, body: u.questionBody }), qa.editQuestion);
r.delete('/questions/:questionId', authenticate, validate({ params: u.questionIdParam }), qa.deleteQuestion);
r.patch('/questions/:questionId/status', authenticate, requireRole(TEACHER, ADMIN), validate({ params: u.questionIdParam, body: u.moderation }), qa.moderateQuestion);
r.post('/questions/:questionId/answers', authenticate, requireRole(TEACHER, ADMIN), qaLimiter, validate({ params: u.questionIdParam, body: u.questionBody }), qa.answer);
r.patch('/answers/:answerId', authenticate, requireRole(TEACHER, ADMIN), validate({ params: u.answerIdParam, body: u.questionBody }), qa.editAnswer);
r.delete('/answers/:answerId', authenticate, requireRole(TEACHER, ADMIN), validate({ params: u.answerIdParam }), qa.deleteAnswer);
r.patch('/answers/:answerId/status', authenticate, requireRole(TEACHER, ADMIN), validate({ params: u.answerIdParam, body: u.moderation }), qa.moderateAnswer);
r.get('/teacher/questions', authenticate, requireRole(TEACHER, ADMIN), validate({ query: u.inboxQuery }), qa.inbox);

// ---------- DARS MATERIALLARI ----------
r.get('/lessons/:lessonId/materials', authenticate, validate({ params: s.lessonIdParam }), materials.list);
r.post('/lessons/:lessonId/materials/link', authenticate, requireRole(TEACHER, ADMIN), validate({ params: s.lessonIdParam, body: u.materialLink }), materials.addLink);
r.post('/lessons/:lessonId/materials/file', authenticate, requireRole(TEACHER, ADMIN), materials.uploadMiddleware, validate({ params: s.lessonIdParam }), materials.addFile);
r.delete('/materials/:materialId', authenticate, requireRole(TEACHER, ADMIN), validate({ params: u.materialIdParam }), materials.remove);
r.get('/materials/:materialId/download', authenticate, validate({ params: u.materialIdParam }), materials.download);

// ---------- STATISTIKA ----------
// Admin statistikasi: GET /admin/stats (mavjud). Bu yerda talaba va o'qituvchi uchun.
r.get('/stats/student', authenticate, requireRole(STUDENT), stats.student);
r.get('/stats/teacher', authenticate, requireRole(TEACHER, ADMIN), stats.teacher);

// ---------- TESTLAR ----------
r.get('/courses/:courseId/quizzes', authenticate, validate({ params: s.courseIdParam }), quiz.listForCourse);
r.post('/courses/:courseId/quizzes', authenticate, requireRole(TEACHER, ADMIN), validate({ params: s.courseIdParam, body: u.quizBody }), quiz.create);
r.get('/students/me/quizzes', authenticate, requireRole(STUDENT), quiz.mine);
r.get('/teacher/quizzes', authenticate, requireRole(TEACHER, ADMIN), quiz.teacherList);
r.get('/quizzes/:quizId/manage', authenticate, requireRole(TEACHER, ADMIN), validate({ params: u.quizIdParam }), quiz.manageOne);
r.put('/quizzes/:quizId', authenticate, requireRole(TEACHER, ADMIN), validate({ params: u.quizIdParam, body: u.quizBody }), quiz.update);
r.delete('/quizzes/:quizId', authenticate, requireRole(TEACHER, ADMIN), validate({ params: u.quizIdParam }), quiz.remove);
r.post('/quizzes/:quizId/start', authenticate, requireRole(STUDENT), validate({ params: u.quizIdParam }), quiz.start);
r.post('/quizzes/:quizId/submit', authenticate, requireRole(STUDENT), validate({ params: u.quizIdParam, body: u.quizSubmit }), quiz.submit);

// ---------- SERTIFIKATLAR ----------
r.get('/certificates/me', authenticate, requireRole(STUDENT), certs.mine);
r.get('/certificates/verify/:code', certs.verify); // ochiq tekshirish
r.get('/certificates/:code/pdf', authenticate, certs.pdf);
r.get('/courses/:courseId/certificate', authenticate, requireRole(STUDENT), validate({ params: s.courseIdParam }), certs.status);
r.post('/courses/:courseId/certificate', authenticate, requireRole(STUDENT), validate({ params: s.courseIdParam }), certs.claim);

// ---------- BAHOLAR VA SHARHLAR ----------
r.get('/courses/:courseId/reviews', optionalAuth, validate({ params: s.courseIdParam, query: u.reviewQuery }), reviews.list);
r.put('/courses/:courseId/review', authenticate, requireRole(STUDENT), qaLimiter, validate({ params: s.courseIdParam, body: u.reviewBody }), reviews.save);
r.delete('/courses/:courseId/review', authenticate, requireRole(STUDENT), validate({ params: s.courseIdParam }), reviews.removeMine);
r.patch('/reviews/:reviewId/status', authenticate, requireRole(TEACHER, ADMIN), validate({ params: u.reviewIdParam, body: u.moderation }), reviews.moderate);

// ---------- BILDIRISHNOMALAR ----------
r.get('/notifications', authenticate, validate({ query: u.notificationQuery }), notes.list);
r.get('/notifications/unread-count', authenticate, notes.unreadCount);
r.patch('/notifications/:notificationId/read', authenticate, validate({ params: u.notificationIdParam }), notes.markRead);
r.post('/notifications/read-all', authenticate, notes.readAll);

// ---------- AI YORDAMCHI ----------
// AI ustoz — sayt bo'ylab, mehmon ham (mehmonga qattiqroq limit, dars matni faqat kirish huquqi bo'lsa)
r.get('/ai/status', ai.status);
r.post('/ai/chat', optionalAuth, aiChatLimiter, validate({ body: u.aiChat }), ai.chat);
// Xuddi shu, lekin javob yozilayotgan paytdayoq bo'laklab keladi (SSE) — vidjet shuni ishlatadi
r.post('/ai/chat/stream', optionalAuth, aiChatLimiter, validate({ body: u.aiChat }), ai.chatStream);

module.exports = r;
