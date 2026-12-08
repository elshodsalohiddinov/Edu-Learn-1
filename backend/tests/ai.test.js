// AI yordamchi: kalit yo'q bo'lsa halol 503; kirish huquqi AI'dan oldin tekshiriladi;
// soxta mijoz orqali — modelga ketadigan so'rov shakli va javobni qayta ishlash. Haqiqiy API chaqirilmaydi.
const { API, guest, asStudent, asStudent2, asTeacher } = require('./helpers');
const prisma = require('../src/lib/prisma');
const ai = require('../src/services/ai');
const config = require('../src/config/env');

let lesson;
let otherLesson;
const calls = [];
const fake = (reply) => ({
  beta: { messages: { create: async (body) => { calls.push(body); return reply(body); } } },
});

