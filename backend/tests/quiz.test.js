// Testlar va sertifikatlar: to'g'ri javob oldindan sizmaydi, urinishlar/vaqt serverda, IDOR, sertifikat shartlari, PDF
const { API, guest, asStudent, asStudent2, asTeacher, asTeacher2 } = require('./helpers');
const prisma = require('../src/lib/prisma');

let course;
let quizId;
let finalQuizId;
const Q = (text, correct = 0) => ({ text, options: [0, 1, 2, 3].map((i) => ({ text: `${text} variant ${i + 1}`, isCorrect: i === correct })) });
const body = (extra = {}) => ({ title: 'Oraliq test', passPercent: 50, maxAttempts: 2, isPublished: true, questions: [Q('Birinchi savol', 1), Q('Ikkinchi savol', 2)], ...extra });

beforeAll(async () => {
  course = await prisma.course.findFirst({
    where: { status: 'PUBLISHED', teacher: { email: 'sardor@edulearn.uz' }, enrollments: { some: { student: { email: 'talaba@edulearn.uz' } } } },
    include: { lessons: { where: { isPublished: true } } },
  });
});

afterAll(async () => {
  const me = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
  await prisma.quiz.deleteMany({ where: { courseId: course.id, title: { in: ['Oraliq test', 'Yakuniy test', 'Vaqtli test'] } } });
  await prisma.certificate.deleteMany({ where: { userId: me.id, courseId: course.id } });
  await prisma.notification.deleteMany({ where: { userId: me.id, type: { in: ['QUIZ_GRADED', 'CERTIFICATE_ISSUED'] } } });
});

