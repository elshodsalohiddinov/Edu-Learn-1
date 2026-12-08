// To'garak arizalari paneli (o'qituvchi va admin uchun umumiy): holat bo'yicha vkladkalar, qidiruv, to'garak filtri,
// "Qabul qilish" / "Rad etish" / "Bekor qilish". Kompyuterda jadval, tor joyda — kartalar (.table-stack).
// Server har bir amalda ruxsat, egalik, holat o'tishi va joylar sonini qayta tekshiradi.
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { Check, Phone, Search, Undo2, X } from 'lucide-react';
import { Modal, useConfirm } from './Modal';
import { EmptyState, ErrorState, Pagination, SkeletonGrid } from './ui';
import { useDebounce, useFetch } from '../hooks/useFetch';
import { APP_STATUS, formatPhone } from '../utils/clubs';
import { cn } from '../utils/format';

const TABS = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];
const fmtDate = (d) => new Date(d).toLocaleString('uz-UZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function ClubApplicationsBoard({ load, decide, clubs = [] }) {
  const [params, setParams] = useSearchParams();
  const status = TABS.includes(params.get('status')) ? params.get('status') : 'PENDING';
  const clubId = params.get('clubId') || '';
  const page = Number(params.get('page')) || 1;
  const [search, setSearch] = useState('');
  const q = useDebounce(search, 300);
  const set = (patch) => setParams((p) => { const n = new URLSearchParams(p); for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k); } if (!('page' in patch)) n.delete('page'); return n; }, { replace: true });

  const list = useFetch(() => load({ status, clubId: clubId || undefined, search: q || undefined, page }), [status, clubId, q, page]);
  const confirm = useConfirm();
  const [reject, setReject] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(null);

  const act = async (app, next, decisionNote) => {
    setBusy(app.id);
    try {
      await decide(app.id, { status: next, note: decisionNote || null });
      toast.success({ APPROVED: 'Ariza qabul qilindi', REJECTED: 'Ariza rad etildi', CANCELLED: 'Ariza bekor qilindi' }[next]);
      list.reload();
    } catch (e) {
      toast.error(e.message);
      list.reload();
    } finally {
      setBusy(null);
    }
  };
  const approve = async (a) => { if (await confirm({ title: 'Arizani qabul qilish', message: `${a.firstName} ${a.lastName} — «${a.club.title}». Qabul qilinsinmi?`, confirmText: 'Qabul qilish' })) act(a, 'APPROVED'); };
  const cancel = async (a) => { if (await confirm({ title: 'Qabulni bekor qilish', message: `${a.firstName} ${a.lastName} ishtirokchilar ro'yxatidan chiqariladi (joy bo'shaydi).`, confirmText: 'Qabulni bekor qilish', danger: true })) act(a, 'CANCELLED'); };
  const counts = list.meta?.byStatus || {};

  return (
    <>
      <div className="-mx-1 mb-4 flex gap-1 overflow-x-auto border-b border-line px-1" role="tablist" aria-label="Ariza holatlari">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={status === t} onClick={() => set({ status: t })}
            className={cn('-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-semibold transition', status === t ? 'border-brand-600 text-brand-700' : 'border-transparent text-muted hover:text-ink')}>
            {APP_STATUS[t][0]} <span className="rounded-full bg-canvas px-2 py-0.5 text-xs tabular-nums">{counts[t] ?? 0}</span>
          </button>
        ))}
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_260px]">
        <label className="relative">
          <span className="sr-only">Qidirish</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input type="search" className="input pl-11" placeholder="Ism, familiya, ariza raqami yoki telefon" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        {clubs.length > 0 && (
          <label>
            <span className="sr-only">To'garak</span>
            <select className="input" value={clubId} onChange={(e) => set({ clubId: e.target.value })}>
              <option value="">Barcha to'garaklar</option>
              {clubs.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
        )}
      </div>

