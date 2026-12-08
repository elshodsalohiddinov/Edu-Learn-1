// To'garaklar marshrutlari. Har bir qatorda: autentifikatsiya -> rol -> (cheklov) -> validatsiya -> controller.
// O'qituvchi faqat o'ziga biriktirilgan to'garaklarni ko'radi (egalik controller/service ichida tekshiriladi).
const { Router } = require('express');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { clubApplyLimiter } = require('../middleware/rateLimit');
const v = require('../validators/clubs');
const c = require('../controllers/clubs.controller');

const r = Router();

// ---------- Ochiq ----------
r.get('/clubs', validate({ query: v.clubsQuery }), c.list);
r.get('/clubs/:slug', optionalAuth, validate({ params: v.slugParam }), c.getOne);
r.post('/clubs/:id/applications', optionalAuth, clubApplyLimiter, validate({ params: v.idParam, body: v.applicationBody }), c.apply);

// ---------- Talaba ----------
r.get('/my/club-applications', authenticate, requireRole('STUDENT'), c.myApplications);
r.post('/my/club-applications/:id/cancel', authenticate, requireRole('STUDENT'), validate({ params: v.idParam }), c.cancelMine);

// ---------- O'qituvchi ----------
r.get('/teacher/clubs', authenticate, requireRole('TEACHER'), c.teacherClubs);
r.patch('/teacher/clubs/:id', authenticate, requireRole('TEACHER'), validate({ params: v.idParam, body: v.teacherClubUpdate }), c.teacherUpdateClub);
r.get('/teacher/club-applications', authenticate, requireRole('TEACHER'), validate({ query: v.applicationsQuery }), c.teacherApplications);
r.patch('/teacher/club-applications/:id/status', authenticate, requireRole('TEACHER'), validate({ params: v.idParam, body: v.decisionBody }), c.teacherDecide);

// ---------- Super admin ----------
const admin = [authenticate, requireRole('SUPER_ADMIN')];
r.get('/admin/clubs/statistics', ...admin, c.adminStats);
r.get('/admin/clubs', ...admin, validate({ query: v.adminClubsQuery }), c.adminClubs);
r.post('/admin/clubs', ...admin, validate({ body: v.clubCreate }), c.adminCreateClub);
r.patch('/admin/clubs/:id', ...admin, validate({ params: v.idParam, body: v.clubUpdate }), c.adminUpdateClub);
r.delete('/admin/clubs/:id', ...admin, validate({ params: v.idParam }), c.adminDeleteClub);
r.get('/admin/club-applications', ...admin, validate({ query: v.applicationsQuery }), c.adminApplications);
r.patch('/admin/club-applications/:id/status', ...admin, validate({ params: v.idParam, body: v.decisionBody }), c.adminDecide);

module.exports = r;
