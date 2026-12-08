// Qo'ng'iroqcha: o'qilmagan bildirishnomalar soni (har 30 soniyada, faqat sahifa ko'rinib turganda yangilanadi)
// va oxirgi xabarlar ro'yxati. Bosilganda — o'qilgan deb belgilanadi va tegishli sahifaga o'tadi.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Bell, CheckCheck } from 'lucide-react';
import { notificationsApi } from '../services/ultraApi';
import { useAuth } from '../contexts/AuthContext';
import { Spinner } from './ui';
import { cn, formatDateTime } from '../utils/format';

const POLL_MS = 30000;
export const NOTES_PATH = { STUDENT: '/student/notifications', TEACHER: '/teacher/notifications', SUPER_ADMIN: '/admin/notifications' };

// Ichki havola bo'lsagina o'tamiz (bildirishnoma matni bazadan, lekin baribir ehtiyot)
const safeLink = (l) => (typeof l === 'string' && l.startsWith('/') && !l.startsWith('//') ? l : null);

export default function NotificationBell({ className = '' }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const ref = useRef(null);

  const refresh = useCallback(() => {
    notificationsApi.count().then((d) => setCount(d.unread)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    refresh();
    const t = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, POLL_MS);
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [user, refresh]);

  useEffect(() => {
    if (!open) return undefined;
    setItems(null);
    notificationsApi.list({ limit: 8 }).then((r) => { setItems(r.data); setCount(r.meta.unread); }).catch(() => setItems([]));
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  if (!user) return null;

  const openNote = async (n) => {
    setOpen(false);
    if (!n.readAt) { notificationsApi.read(n.id).then(refresh).catch(() => {}); }
    const l = safeLink(n.link);
    if (l) navigate(l);
  };
  const readAll = async () => {
    await notificationsApi.readAll().catch(() => {});
    setItems((xs) => xs?.map((x) => ({ ...x, readAt: x.readAt || new Date().toISOString() })));
    setCount(0);
  };

  return (
    <div className={cn('relative', className)} ref={ref}>
      <button type="button" className="btn btn-ghost btn-icon btn-sm relative" onClick={() => setOpen((o) => !o)} aria-haspopup="true" aria-expanded={open} aria-label={`Bildirishnomalar${count ? `: ${count} ta o'qilmagan` : ''}`}>
        <Bell className="size-5" aria-hidden="true" />
        {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-5 text-white">{count > 99 ? '99+' : count}</span>}
      </button>
      {open && (
        <div className="card fixed inset-x-2 top-14 z-50 max-h-[70dvh] overflow-hidden p-0 shadow-pop sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-96">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-bold">Bildirishnomalar</p>
            {count > 0 && <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline" onClick={readAll}><CheckCheck className="size-4" /> Hammasini o'qildi</button>}
          </div>
          <div className="max-h-[50dvh] overflow-y-auto">
            {items === null ? <div className="grid place-items-center py-8"><Spinner /></div> : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">Hozircha bildirishnoma yo'q</p>
            ) : (
              <ul>
                {items.map((n) => (
                  <li key={n.id}>
                    <button type="button" onClick={() => openNote(n)} className={cn('flex w-full gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-canvas', !n.readAt && 'bg-brand-50/50')}>
                      <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-brand-600')} aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{n.title}</span>
                        {n.body && <span className="block text-sm text-muted">{n.body}</span>}
                        <span className="mt-0.5 block text-xs text-muted">{formatDateTime(n.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link to={NOTES_PATH[user.role]} onClick={() => setOpen(false)} className="block border-t border-line px-4 py-3 text-center text-sm font-semibold text-brand-700 hover:bg-canvas">Barchasini ko'rish</Link>
        </div>
      )}
    </div>
  );
}
