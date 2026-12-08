// Sharhlar (faqat yozilgan talaba, bitta sharh, moderatsiya, o'rtacha baho) va bildirishnomalar (faqat o'ziniki, hooklar)
const { API, guest, asStudent, asStudent2, asTeacher, asTeacher2, asAdmin } = require('./helpers');
const prisma = require('../src/lib/prisma');

let course;
let me;
let teacher;

beforeAll(async () => {
  me = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
  teacher = await prisma.user.findUnique({ where: { email: 'sardor@edulearn.uz' } });
  course = await prisma.course.findFirst({ where: { status: 'PUBLISHED', teacherId: teacher.id, enrollments: { some: { studentId: me.id } } } });
});
afterAll(async () => {
  await prisma.courseReview.deleteMany({ where: { courseId: course.id, userId: me.id } });
  await prisma.lesson.deleteMany({ where: { courseId: course.id, title: 'Bildirishnoma uchun yangi dars' } });
});

