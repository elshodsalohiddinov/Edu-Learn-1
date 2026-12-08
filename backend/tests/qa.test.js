// Savol-javob: rollar, egalik (IDOR), tahrirlash qoidalari, moderatsiya, bildirishnoma
const { API, guest, asStudent, asStudent2, asTeacher, asTeacher2, asAdmin } = require('./helpers');
const prisma = require('../src/lib/prisma');

let lesson;     // Sardorning kursidagi dars; talaba (talaba@) yozilgan
let otherLesson; // talaba yozilmagan kursdagi dars
let questionId;

beforeAll(async () => {
  const course = await prisma.course.findFirst({
    where: { status: 'PUBLISHED', teacher: { email: 'sardor@edulearn.uz' }, enrollments: { some: { student: { email: 'talaba@edulearn.uz' } } } },
    include: { lessons: { where: { isPublished: true }, take: 1 } },
  });
  lesson = course.lessons[0];
  const other = await prisma.course.findFirst({
    where: { status: 'PUBLISHED', enrollments: { none: { student: { email: 'talaba@edulearn.uz' } } } },
    include: { lessons: { where: { isPublished: true }, take: 1 } },
  });
  otherLesson = other.lessons[0];
});

