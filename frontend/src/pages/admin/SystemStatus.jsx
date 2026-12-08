// Admin: tizim holati — baza, fayl papkasi, integratsiyalar (sozlangan/yo'q) va asosiy sonlar.
// Kalitlar va parollar hech qachon ko'rsatilmaydi; "sozlangan" — "ishlayapti" degani emas (bu ochiq yozilgan).
import { Activity, CheckCircle2, CircleAlert, RefreshCw, XCircle } from 'lucide-react';
import { ErrorState, PageHeader, PageLoader } from '../../components/ui';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { api, dataOf } from '../../services/api';

const NAMES = { email: 'Email (SMTP)', ai: 'AI yordamchi', googleOAuth: 'Google orqali kirish', youtubeSearch: 'YouTube qidiruv' };
const COUNTS = { users: 'Foydalanuvchilar', courses: 'Kurslar', lessons: 'Darslar', videoLessons: 'Videodarslar', quizzes: 'Testlar', certificates: 'Sertifikatlar', reviews: 'Sharhlar', questions: 'Savollar', unreadNotifications: "O'qilmagan bildirishnomalar" };

function Row({ ok, warn, title, children }) {
  const Icon = ok ? CheckCircle2 : warn ? CircleAlert : XCircle;
  return (
    <li className="flex gap-3 p-4">
      <Icon className={ok ? 'size-5 shrink-0 text-emerald-600' : warn ? 'size-5 shrink-0 text-amber-600' : 'size-5 shrink-0 text-red-600'} aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-semibold">{title} <span className="sr-only">{ok ? '— ishlayapti' : warn ? '— sozlanmagan' : '— xato'}</span></p>
        {children && <p className="text-sm text-muted">{children}</p>}
      </div>
    </li>
  );
}

export default function SystemStatus() {
  useTitle('Tizim holati');
  const s = useFetch(() => api.get('/admin/system').then(dataOf), []);
  if (s.loading) return <PageLoader />;
  if (s.error) return <ErrorState error={s.error} onRetry={s.reload} />;
  const d = s.data;
  const h = Math.floor(d.uptimeSeconds / 3600);
  const m = Math.floor((d.uptimeSeconds % 3600) / 60);
  return (
    <div>
      <PageHeader title="Tizim holati" subtitle={`Muhit: ${d.environment} · Node ${d.node} · ishlash vaqti ${h} soat ${m} daqiqa`} actions={<button type="button" className="btn btn-outline" onClick={s.reload}><RefreshCw /> Yangilash</button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card overflow-hidden p-0">
          <h2 className="flex items-center gap-2 border-b border-line px-4 py-3 font-bold"><Activity className="size-5 text-brand-600" /> Tekshiruvlar (hozir bajarildi)</h2>
          <ul className="divide-y divide-line">
            <Row ok={d.checks.database.ok} title="Ma'lumotlar bazasi">{d.checks.database.ok ? `Javob vaqti ${d.checks.database.latencyMs} ms` : d.checks.database.error}</Row>
            <Row ok={d.checks.uploads.ok} title="Materiallar papkasi">{d.checks.uploads.ok ? 'Yozish mumkin' : d.checks.uploads.error}</Row>
          </ul>
        </section>
        <section className="card overflow-hidden p-0">
          <h2 className="border-b border-line px-4 py-3 font-bold">Integratsiyalar (sozlanganmi)</h2>
          <ul className="divide-y divide-line">
            {Object.entries(d.integrations).map(([k, v]) => (
              <Row key={k} ok={v.configured} warn={!v.configured} title={`${NAMES[k] || k}: ${v.configured ? 'sozlangan' : 'sozlanmagan'}`}>{v.note}{v.model ? ` · model: ${v.model}` : ''}</Row>
            ))}
          </ul>
        </section>
      </div>
      <section className="card mt-6 p-5">
        <h2 className="font-bold">Ma'lumotlar</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Object.entries(d.counts).map(([k, v]) => (
            <div key={k} className="rounded-xl bg-canvas p-3"><dt className="text-xs text-muted">{COUNTS[k] || k}</dt><dd className="text-xl font-bold tabular-nums">{v}</dd></div>
          ))}
        </dl>
      </section>
    </div>
  );
}
