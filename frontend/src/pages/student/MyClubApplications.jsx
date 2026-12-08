// Talaba: "Arizalarim" — to'garaklarga yuborilgan arizalar va ularning holati. Faqat o'z arizalari (server tekshiradi).
import { Link } from 'react-router';
import toast from 'react-hot-toast';
import { CalendarDays, ClipboardList, Users } from 'lucide-react';
import { EmptyState, ErrorState, PageHeader, SkeletonGrid } from '../../components/ui';
import { useConfirm } from '../../components/Modal';
import { clubsApi } from '../../services/clubsApi';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { APP_STATUS, MODES, formatPhone } from '../../utils/clubs';
import { cn } from '../../utils/format';

export default function MyClubApplications() {
  useTitle('Arizalarim');
  const list = useFetch(() => clubsApi.mine(), []);
  const confirm = useConfirm();
  const cancel = async (a) => {
    if (!(await confirm({ title: 'Arizani bekor qilish', message: `«${a.club.title}» to'garagiga arizangiz bekor qilinsinmi?`, confirmText: 'Arizani bekor qilish', danger: true }))) return;
    try {
      const row = await clubsApi.cancelMine(a.id);
      list.setData((d) => d.map((x) => (x.id === a.id ? row : x)));
      toast.success('Ariza bekor qilindi');
    } catch (e) { toast.error(e.message); }
  };
  return (
    <div>
      <PageHeader title="Arizalarim" subtitle="To'garaklarga yuborgan arizalaringiz va ularning holati" actions={<Link to="/clubs" className="btn btn-primary"><Users /> To'garaklar</Link>} />
      {list.loading && <SkeletonGrid count={3} className="h-32" />}
      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {list.data && (list.data.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Hali ariza yubormagansiz" text="To'garaklar katalogidan o'zingizga mosini tanlang va ariza qoldiring." action={<Link to="/clubs" className="btn btn-primary">To'garaklarni ko'rish</Link>} />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {list.data.map((a) => (
            <li key={a.id} className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link to={`/clubs/${a.club.slug}`} className="break-words font-bold hover:text-brand-700">{a.club.title}</Link>
                  <p className="font-mono text-xs text-muted">{a.code} · {new Date(a.createdAt).toLocaleDateString('uz-UZ')}</p>
                </div>
                <span className={cn('badge', APP_STATUS[a.status][1])}>{APP_STATUS[a.status][0]}</span>
              </div>
              <dl className="mt-3 grid gap-1 text-sm text-ink/80">
                <div className="flex gap-2"><dt className="text-muted">Arizachi:</dt><dd>{a.firstName} {a.lastName}, {formatPhone(a.phone)}</dd></div>
                <div className="flex gap-2"><dt className="text-muted">Format:</dt><dd>{MODES[a.club.mode]}</dd></div>
                {a.club.scheduleText && <div className="flex gap-2"><dt className="sr-only">Jadval</dt><dd className="inline-flex items-center gap-1.5"><CalendarDays className="size-4 text-brand-600" aria-hidden="true" />{a.club.scheduleText}</dd></div>}
              </dl>
              {a.decisionNote && <p className="mt-3 rounded-xl bg-canvas px-3 py-2 text-sm">Izoh: {a.decisionNote}</p>}
              {a.status === 'PENDING' && <p className="mt-3 text-sm text-muted">Ariza ko'rib chiqilmoqda. Rahbar telefon orqali bog'lanadi.</p>}
              {['PENDING', 'APPROVED'].includes(a.status) && <button type="button" className="btn btn-ghost btn-sm mt-2 text-red-600 hover:bg-red-50" onClick={() => cancel(a)}>Arizani bekor qilish</button>}
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
