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

