// Dars materiallari: fayl turi tekshiruvi, ruxsatlar, yuklab olish
const fs = require('node:fs');
const path = require('node:path');
const { API, guest, asStudent, asStudent2, asTeacher, asTeacher2 } = require('./helpers');
const prisma = require('../src/lib/prisma');
const { UPLOAD_DIR } = require('../src/controllers/materials.controller');

let lesson;
const created = [];
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

beforeAll(async () => {
  const course = await prisma.course.findFirst({
    where: { status: 'PUBLISHED', teacher: { email: 'sardor@edulearn.uz' }, enrollments: { some: { student: { email: 'talaba@edulearn.uz' } } } },
    include: { lessons: { where: { isPublished: true }, take: 1 } },
  });
  lesson = course.lessons[0];
});

afterAll(async () => {
  const rows = await prisma.lessonMaterial.findMany({ where: { id: { in: created } } });
  for (const m of rows) if (m.storedName) fs.rmSync(path.join(UPLOAD_DIR, m.storedName), { force: true });
  await prisma.lessonMaterial.deleteMany({ where: { id: { in: created } } });
});

