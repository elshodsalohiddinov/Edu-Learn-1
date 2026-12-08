// Talaba va o'qituvchi statistikasi: raqamlar bazadagi haqiqiy yozuvlarga mos, ruxsatlar to'g'ri
const { API, guest, asStudent, asTeacher, asTeacher2, asAdmin } = require('./helpers');
const prisma = require('../src/lib/prisma');
const { _internal } = require('../src/controllers/stats.controller');

describe('Statistika', () => {
  it('ruxsatlar: mehmon 401, o\'qituvchi talaba statistikasini ololmaydi, talaba o\'qituvchinikini ololmaydi', async () => {
    expect((await guest().get(`${API}/stats/student`)).status).toBe(401);
    expect((await (await asTeacher()).get(`${API}/stats/student`)).status).toBe(403);
    expect((await (await asStudent()).get(`${API}/stats/teacher`)).status).toBe(403);
  });

  it('talaba: yozilgan kurslar va tugatgan darslar soni bazaga mos', async () => {
    const s = await asStudent();
    const r = await s.get(`${API}/stats/student`);
    expect(r.status).toBe(200);
    const me = await prisma.user.findUnique({ where: { email: 'talaba@edulearn.uz' } });
    const enrolled = await prisma.enrollment.count({ where: { studentId: me.id } });
    const done = await prisma.lessonProgress.count({ where: { studentId: me.id, lesson: { isPublished: true, course: { enrollments: { some: { studentId: me.id } } } } } });
    expect(r.body.data.totals.courses).toBe(enrolled);
    expect(r.body.data.totals.lessonsCompleted).toBe(done);
    expect(r.body.data.activityByDay).toHaveLength(14);
    for (const c of r.body.data.courses) expect(c.percent).toBe(c.total ? Math.round((c.completed / c.total) * 100) : 0);
  });

  it('o\'qituvchi: faqat o\'z kurslari; yozilishlar soni bazaga mos', async () => {
    const t = await asTeacher();
    const r = await t.get(`${API}/stats/teacher`);
    expect(r.status).toBe(200);
    const me = await prisma.user.findUnique({ where: { email: 'sardor@edulearn.uz' } });
    const own = await prisma.course.count({ where: { teacherId: me.id } });
    const enr = await prisma.enrollment.count({ where: { course: { teacherId: me.id } } });
    expect(r.body.data.totals.courses).toBe(own);
    expect(r.body.data.totals.enrollments).toBe(enr);
    expect(r.body.data.enrollmentsByMonth).toHaveLength(6);
    const other = await (await asTeacher2()).get(`${API}/stats/teacher`);
    const mine = new Set(r.body.data.courses.map((c) => c.courseId));
    expect(other.body.data.courses.some((c) => mine.has(c.courseId))).toBe(false);
  });

  it('admin barcha kurslarni ko\'radi', async () => {
    const a = await asAdmin();
    const r = await a.get(`${API}/stats/teacher`);
    expect(r.status).toBe(200);
    expect(r.body.data.totals.courses).toBe(await prisma.course.count());
  });

  it('ketma-ket kunlar (streak) va Toshkent vaqti bo\'yicha kun', () => {
    const days = _internal.lastDays(5).map((d) => d.key);
    expect(_internal.streak(new Set(days))).toBe(5);
    expect(_internal.streak(new Set(days.slice(0, 4)))).toBe(4); // bugun hali o'qimagan — kechagi seriya saqlanadi
    expect(_internal.streak(new Set())).toBe(0);
    expect(_internal.dayKey(new Date('2026-01-01T20:00:00Z'))).toBe('2026-01-02'); // 01:00 Toshkent
  });
});
