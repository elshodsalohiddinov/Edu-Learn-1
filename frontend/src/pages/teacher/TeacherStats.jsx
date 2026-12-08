// O'qituvchi statistikasi: faqat o'z kurslari. Raqamlar /stats/teacher dan — bazadan hisoblangan.
import { Link } from 'react-router';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BookOpen, CheckCircle2, ClipboardCheck, MessageCircleQuestion, Star, TrendingUp, Users } from 'lucide-react';
import { EmptyState, ErrorState, PageHeader, PageLoader, ProgressBar, StatCard } from '../../components/ui';
import { CHART, ChartCard, ChartTooltip, axisProps } from '../../components/charts';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { statsApi } from '../../services/ultraApi';

const STATUS = { PUBLISHED: "Nashr qilingan", PENDING: 'Tekshiruvda', DRAFT: 'Qoralama', ARCHIVED: 'Arxiv' };

export default function TeacherStats() {
  useTitle('Statistika');
  const { data: s, loading, error, reload } = useFetch(() => statsApi.teacher(), []);
  if (loading) return <PageLoader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const t = s.totals;

  return (
    <div>
      <PageHeader title="Statistika" subtitle="Kurslaringiz bo'yicha haqiqiy ko'rsatkichlar — ma'lumotlar bazasidan jonli hisoblanadi." />
      <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={Users} label="Talabalar" value={t.students} />
        <StatCard icon={TrendingUp} label="O'rtacha progress" value={`${t.avgProgress}%`} tone="blue" />
        <StatCard icon={CheckCircle2} label="Kursni tugatganlar" value={t.completedStudents} tone="green" />
        <StatCard icon={MessageCircleQuestion} label="Javob kutayotgan savollar" value={t.unansweredQuestions} tone={t.unansweredQuestions ? 'amber' : 'brand'} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-4">
        <StatCard icon={ClipboardCheck} label="Testdan o'tish ulushi" value={t.quizPassRate == null ? "Hali urinish yo'q" : `${t.quizPassRate}% (${t.quizAttempts} urinish)`} tone="green" />
        <StatCard icon={Star} label="O'rtacha baho" value={t.avgRating == null ? "Hali baho yo'q" : `${t.avgRating} / 5 (${t.reviews})`} tone="amber" />
      </div>

      <div className="mt-6">
        <ChartCard
          title="Yozilishlar (oxirgi 6 oy)"
          subtitle="Kurslaringizga har oyda yozilgan talabalar soni"
          data={s.enrollmentsByMonth}
          labelKey="month"
          valueKey="count"
          unit="ta"
          empty="Oxirgi 6 oyda kurslaringizga yozilish bo'lmagan."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={s.enrollmentsByMonth} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={CHART.grid} />
              <XAxis dataKey="month" {...axisProps} />
              <YAxis allowDecimals={false} {...axisProps} />
              <Tooltip cursor={{ fill: CHART.cursor }} content={<ChartTooltip unit="ta yozilish" />} />
              <Bar dataKey="count" fill={CHART.bar} radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <section className="card mt-6 overflow-x-auto">
        <h2 className="px-5 pt-5 font-bold">Kurslar kesimida</h2>
        {s.courses.length ? (
          <table className="mt-3 w-full text-sm table-stack">
            <thead className="text-left text-muted">
              <tr className="border-b border-line">
                <th className="px-5 py-3 font-semibold">Kurs</th>
                <th className="px-4 py-3 font-semibold">Talabalar</th>
                <th className="px-4 py-3 font-semibold">Tugatganlar</th>
                <th className="w-1/4 px-4 py-3 font-semibold">O'rtacha progress</th>
                <th className="px-4 py-3 font-semibold">Baho</th>
              </tr>
            </thead>
            <tbody>
              {s.courses.map((c) => (
                <tr key={c.courseId} className="border-b border-line last:border-0">
                  <td data-label="" className="px-5 py-3">
                    <Link to={`/teacher/courses/${c.courseId}/lessons`} className="font-semibold hover:text-brand-700">{c.title}</Link>
                    <p className="text-xs text-muted">{STATUS[c.status] || c.status} · {c.lessons} ta nashr qilingan dars</p>
                  </td>
                  <td data-label="Talabalar" className="px-4 py-3 tabular-nums">{c.students}</td>
                  <td data-label="Tugatganlar" className="px-4 py-3 tabular-nums">{c.completedStudents}</td>
                  <td data-label="O'rtacha progress" className="px-4 py-3">{c.students ? <ProgressBar value={c.avgProgress} /> : <span className="text-muted">—</span>}</td>
                  <td data-label="Baho" className="px-4 py-3 tabular-nums">{c.rating == null ? <span className="text-muted">Hali baho yo'q</span> : <>{c.rating} <Star className="inline size-3.5 fill-amber-400 text-amber-400" aria-hidden="true" /> <span className="text-muted">({c.reviews})</span></>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState icon={BookOpen} title="Hali kurs yo'q" text="Birinchi kursingizni yarating — statistika shu yerda paydo bo'ladi." action={<Link to="/teacher/courses/new" className="btn btn-primary">Yangi kurs</Link>} />
        )}
      </section>
    </div>
  );
}
