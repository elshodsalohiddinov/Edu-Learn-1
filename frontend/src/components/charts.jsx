// Umumiy grafik bo'laklari (Recharts). Ranglar CSS o'zgaruvchilaridan — yorug' va qorong'i mavzuda alohida
// tekshirilgan (dataviz validator: #4F46E5 oq fonda, #818CF8 qorong'i fonda — kontrast >= 3:1).
// Har bir grafik ostida "Jadval ko'rinishi" bor — rangni ko'ra olmaydiganlar va ekran o'quvchilar uchun.
export const CHART = {
  bar: 'var(--chart-1)',
  grid: 'var(--color-line)',
  muted: 'var(--color-muted)',
  cursor: 'var(--chart-cursor)',
};

export const axisProps = { tickLine: false, axisLine: false, tick: { fill: CHART.muted, fontSize: 12 } };

export function ChartTooltip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-sm shadow-pop">
      <p className="font-semibold text-ink">{label}</p>
      <p className="text-muted">{payload[0].value} {unit}</p>
    </div>
  );
}

export function ChartCard({ title, subtitle, data, labelKey, valueKey, unit, empty, children, height = 'h-64' }) {
  const isEmpty = !data?.length || data.every((d) => !d[valueKey]);
  return (
    <section className="card p-5">
      <h2 className="font-bold">{title}</h2>
      {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      {isEmpty && empty ? (
        <div className={`mt-4 grid ${height} place-items-center rounded-xl bg-canvas p-4 text-center text-sm text-muted`}>{empty}</div>
      ) : (
        <>
          <div className={`mt-4 ${height}`}>{children}</div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-muted hover:text-brand-700">Jadval ko'rinishi</summary>
            <table className="mt-2 w-full">
              <tbody>
                {data.map((d) => (
                  <tr key={d[labelKey]} className="border-b border-line last:border-0">
                    <td className="py-1.5">{d[labelKey]}</td>
                    <td className="py-1.5 text-right font-semibold tabular-nums">{d[valueKey]} {unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}
