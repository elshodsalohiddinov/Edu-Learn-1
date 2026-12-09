// Sertifikatlar: shartlarni ko'rish, olish, ro'yxat, PDF va ochiq tekshirish (kod bo'yicha).
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/http');
const { findVisibleCourse } = require('../services/courseAccess');
const { eligibility, tryIssueCertificate, toCert } = require('../services/certificates');
const { renderCertificate, loadPdfKit } = require('../services/certificatePdf');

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

// GET /api/v1/certificates/me
async function mine(req, res) {
  const rows = await prisma.certificate.findMany({ where: { userId: req.user.id }, orderBy: { issuedAt: 'desc' }, include: { course: { select: { slug: true } } } });
  sendSuccess(res, rows.map((c) => ({ ...toCert(c), courseSlug: c.course.slug })));
}

const CODE_RE = /^EL-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/;

// GET /api/v1/certificates/:code/pdf — egasi yoki admin
async function pdf(req, res) {
  const code = String(req.params.code || '').toUpperCase();
  if (!CODE_RE.test(code)) throw ApiError.notFound('Sertifikat topilmadi');
  const cert = await prisma.certificate.findUnique({ where: { code } });
  if (!cert || (cert.userId !== req.user.id && req.user.role !== 'SUPER_ADMIN')) throw ApiError.notFound('Sertifikat topilmadi');
  loadPdfKit(); // PDF kutubxonasi yuklanmasa — oddiy JSON xato qaytadi (yarim PDF fayl emas)
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="EduLearn-sertifikat-${cert.code}.pdf"`);
  res.setHeader('Cache-Control', 'private, no-store');
  renderCertificate(cert, res);
}

// GET /api/v1/certificates/verify/:code — ochiq: faqat ism, kurs va sana (email va boshqa ma'lumot yo'q)
async function verify(req, res) {
  const code = String(req.params.code || '').trim().toUpperCase();
  if (!CODE_RE.test(code)) throw ApiError.notFound('Bunday raqamli sertifikat topilmadi');
  const cert = await prisma.certificate.findUnique({ where: { code } });
  if (!cert) throw ApiError.notFound('Bunday raqamli sertifikat topilmadi');
  sendSuccess(res, { valid: true, ...toCert(cert) });
}

module.exports = { status, claim, mine, pdf, verify, CODE_RE };
