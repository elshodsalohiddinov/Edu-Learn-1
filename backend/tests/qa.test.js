// Savol-javob: rollar, egalik (IDOR), tahrirlash qoidalari, moderatsiya, bildirishnoma
const { API, guest, asStudent, asStudent2, asTeacher, asTeacher2, asAdmin } = require('./helpers');
const prisma = require('../src/lib/prisma');

let lesson;     // Sardorning kursidagi dars; talaba (talaba@) yozilgan
let otherLesson; // talaba yozilmagan kursdagi dars
let questionId;

