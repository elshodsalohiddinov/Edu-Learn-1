// Sevimli kurslar va parol o'zgarganda eski sessiyalarni bekor qilish testlari
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { API, guest, loginAs, asStudent, asStudent2, asTeacher, asAdmin } = require('./helpers');
const prisma = require('../src/lib/prisma');

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

let published;
let draft;
beforeAll(async () => {
  published = await prisma.course.findMany({ where: { status: 'PUBLISHED' }, orderBy: { id: 'asc' }, take: 3 });
  draft = await prisma.course.findFirst({ where: { status: 'DRAFT' } });
});

