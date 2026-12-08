// Barcha bildirishnomalar (talaba, o'qituvchi, admin uchun bitta sahifa).
import { Link, useSearchParams } from 'react-router';
import { Bell, CheckCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { EmptyState, ErrorState, PageHeader, Pagination } from '../components/ui';
import { useFetch, useTitle } from '../hooks/useFetch';
import { notificationsApi } from '../services/ultraApi';
import { cn, formatDateTime } from '../utils/format';

const safeLink = (l) => (typeof l === 'string' && l.startsWith('/') && !l.startsWith('//') ? l : null);

export default function NotificationsPage() {
  useTitle('Bildirishnomalar');
  const [params, setParams] = useSearchParams();
  const unread = params.get('unread') === 'true';
  const page = Number(params.get('page')) || 1;
  const list = useFetch(() => notificationsApi.list({ unread: unread ? 'true' : undefined, page }), [unread, page]);

  const readAll = async () => {
    try { await notificationsApi.readAll(); toast.success("Hammasi o'qilgan deb belgilandi"); list.reload(); } catch (e) { toast.error(e.message); }
  };
  const mark = (n) => { if (!n.readAt) notificationsApi.read(n.id).then(list.reload).catch(() => {}); };

  return (
    <div>
      <PageHeader
        title="Bildirishnomalar"
        subtitle={list.meta?.unread ? `${list.meta.unread} ta o'qilmagan` : "Barcha xabarlar o'qilgan"}
        actions={list.meta?.unread > 0 && <button type="button" className="btn btn-outline" onClick={readAll}><CheckCheck /> Hammasini o'qildi</button>}
      />
      <div className="mb-4 flex gap-1.5" role="tablist" aria-label="Filtr">
        <button type="button" role="tab" aria-selected={!unread} className={cn('btn btn-sm', !unread ? 'btn-primary' : 'btn-outline')} onClick={() => setParams({})}>Barchasi</button>
        <button type="button" role="tab" aria-selected={unread} className={cn('btn btn-sm', unread ? 'btn-primary' : 'btn-outline')} onClick={() => setParams({ unread: 'true' })}>O'qilmagan</button>
      </div>
      {list.loading && <div className="h-48 animate-pulse rounded-2xl bg-surface" />}
      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {!list.loading && !list.error && (list.data?.length ? (
        <>
          <ul className="card divide-y divide-line overflow-hidden p-0">
            {list.data.map((n) => {
              const l = safeLink(n.link);
              const inner = (
                <>
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-brand-600')} aria-label={n.readAt ? undefined : "O'qilmagan"} />
                  <span className="min-w-0">
                    <span className="block font-semibold">{n.title}</span>
                    {n.body && <span className="block text-sm text-muted">{n.body}</span>}
                    <span className="mt-0.5 block text-xs text-muted">{formatDateTime(n.createdAt)}</span>
                  </span>
                </>
              );
              return (
                <li key={n.id} className={cn(!n.readAt && 'bg-brand-50/40')}>
                  {l ? <Link to={l} onClick={() => mark(n)} className="flex gap-3 p-4 hover:bg-canvas">{inner}</Link> : <button type="button" onClick={() => mark(n)} className="flex w-full gap-3 p-4 text-left hover:bg-canvas">{inner}</button>}
                </li>
              );
            })}
          </ul>
          <Pagination meta={list.meta} onPage={(p) => setParams({ ...(unread ? { unread: 'true' } : {}), page: String(p) })} />
        </>
      ) : (
        <div className="card"><EmptyState icon={Bell} title="Bildirishnoma yo'q" text="Yangi dars, javob, test natijasi va boshqa hodisalar shu yerda ko'rinadi." /></div>
      ))}
    </div>
  );
}
