// Sertifikatlar: shartlarni ko'rish, olish, ro'yxat, PDF va ochiq tekshirish (kod bo'yicha).
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/http');
const { findVisibleCourse } = require('../services/courseAccess');
const { eligibility, tryIssueCertificate, toCert } = require('../services/certificates');
const { renderCertificate } = require('../services/certificatePdf');

// GET /api/v1/courses/:courseId/certificate — holat: shartlar va (bo'lsa) sertifikat
async function status(req, res) {
  const course = await findVisibleCourse(req.user, req.valid.params.courseId);
  const [e, cert] = await Promise.all([
    eligibility(req.user.id, course.id),
    prisma.certificate.findUnique({ where: { userId_courseId: { userId: req.user.id, courseId: course.id } } }),
  ]);
  sendSuccess(res, { ...e, certificate: cert ? toCert(cert) : null });
}

// POST /api/v1/courses/:courseId/certificate — shartlar bajarilgan bo'lsa beriladi
async function claim(req, res) {
  const course = await findVisibleCourse(req.user, req.valid.params.courseId);
  const e = await eligibility(req.user.id, course.id);
  if (!e.enrolled) throw ApiError.forbidden('Avval kursga yoziling');
  const cert = await tryIssueCertificate(req.user.id, course.id);
  if (!cert) {
    const reasons = [];
    if (e.lessons.completed < e.lessons.total || !e.lessons.total) reasons.push(`Barcha darslarni tugating (${e.lessons.completed}/${e.lessons.total})`);
    if (e.finalQuiz.required && !e.finalQuiz.passed) reasons.push(`Yakuniy testdan o'ting: ${e.finalQuiz.title}`);
    throw new ApiError(422, `Sertifikat shartlari hali bajarilmagan: ${reasons.join('; ')}`, undefined, 'CERT_NOT_ELIGIBLE');
  }
  sendSuccess(res, cert, { status: 201 });
}

