// Talabaning o'qish faolligi: oxirgi 14 kunda tugatilgan darslar, ketma-ket kunlar, test va sertifikatlar.
// Ma'lumot /stats/student dan — bazadagi haqiqiy yozuvlar.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Award, CalendarCheck, ClipboardCheck, Flame } from 'lucide-react';
import { StatCard } from '../../components/ui';
import { CHART, ChartCard, ChartTooltip, axisProps } from '../../components/charts';
import { useFetch } from '../../hooks/useFetch';
import { statsApi } from '../../services/ultraApi';

export default function StudentActivity() {
  const { data: s, loading, error } = useFetch(() => statsApi.student(), []);
  if (error) return null; // asosiy progress jadvali baribir ko'rinadi
  const t = s?.totals;
  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_280px]">
      <ChartCard
        title="O'qish faolligi (oxirgi 14 kun)"
        subtitle="Har kuni tugatilgan darslar soni"
        data={s?.activityByDay || []}
        labelKey="day"
        valueKey="count"
        unit="ta dars"
        empty={loading ? 'Yuklanmoqda...' : "Oxirgi 14 kunda tugatilgan dars yo'q. Bitta darsni tugatsangiz, shu yerda ko'rinadi."}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={s?.activityByDay} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis dataKey="day" {...axisProps} interval="preserveStartEnd" minTickGap={12} />
            <YAxis allowDecimals={false} {...axisProps} />
            <Tooltip cursor={{ fill: CHART.cursor }} content={<ChartTooltip unit="ta dars" />} />
            <Bar dataKey="count" fill={CHART.bar} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-1">
        <StatCard icon={Flame} label="Ketma-ket kunlar" value={t ? `${t.streakDays} kun` : '—'} tone="amber" />
        <StatCard icon={CalendarCheck} label="Oxirgi 7 kunda" value={t ? `${t.last7Days} dars` : '—'} tone="blue" />
        <StatCard icon={ClipboardCheck} label="O'tilgan testlar" value={t ? t.quizzesPassed : '—'} tone="green" />
        <StatCard icon={Award} label="Sertifikatlar" value={t ? t.certificates : '—'} />
      </div>
    </div>
  );
}
