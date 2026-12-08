// Sertifikat berish qoidasi (yagona joy):
//  1) talaba kursga yozilgan;
//  2) kursdagi BARCHA nashr qilingan darslar tugatilgan (kamida 1 ta dars bo'lishi shart);
//  3) kursda nashr qilingan yakuniy test (isFinal) bo'lsa — undan o'tilgan.
// Sertifikat bir marta beriladi (userId+courseId unikal); ism va kurs nomi berilgan paytdagisicha saqlanadi.
const crypto = require('node:crypto');
const prisma = require('../lib/prisma');
const { notifySafe } = require('./notify');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 0/O, 1/I chalkashmasin
function newCode() {
  const bytes = crypto.randomBytes(12);
  const chars = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('');
  return `EL-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

async function eligibility(userId, courseId) {
  const [enrolled, lessons, finals] = await Promise.all([
    prisma.enrollment.findUnique({ where: { studentId_courseId: { studentId: userId, courseId } }, select: { id: true } }),
    prisma.lesson.findMany({ where: { courseId, isPublished: true }, select: { id: true } }),
    prisma.quiz.findMany({ where: { courseId, isFinal: true, isPublished: true }, select: { id: true, title: true } }),
  ]);
  const completed = lessons.length
    ? await prisma.lessonProgress.count({ where: { studentId: userId, lessonId: { in: lessons.map((l) => l.id) } } })
    : 0;
  const passedFinal = finals.length
    ? await prisma.quizAttempt.findFirst({ where: { userId, quizId: { in: finals.map((q) => q.id) }, passed: true }, select: { id: true } })
    : null;
  const lessonsOk = lessons.length > 0 && completed >= lessons.length;
  const quizOk = !finals.length || Boolean(passedFinal);
  return {
    enrolled: Boolean(enrolled),
    eligible: Boolean(enrolled) && lessonsOk && quizOk,
    lessons: { completed, total: lessons.length },
    finalQuiz: { required: finals.length > 0, passed: Boolean(passedFinal), title: finals[0]?.title ?? null, quizId: finals[0]?.id ?? null },
  };
}

