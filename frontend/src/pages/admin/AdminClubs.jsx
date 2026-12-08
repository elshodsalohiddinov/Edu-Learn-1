// Admin: to'garaklarni yaratish/tahrirlash/arxivlash, rahbar biriktirish, statistikalar va barcha arizalar.
// Barcha tekshiruvlar serverda ham bor (Zod + RBAC + audit). Arizasi bor to'garak o'chirilmaydi — arxivlanadi.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { Archive, CheckCircle2, ClipboardList, ExternalLink, Hourglass, Pencil, Percent, Plus, Search, Users } from 'lucide-react';
import { EmptyState, ErrorState, PageHeader, Pagination, SkeletonGrid, StatCard } from '../../components/ui';
import { Modal, useConfirm } from '../../components/Modal';
import ClubApplicationsBoard from '../../components/ClubApplicationsBoard';
import { EnrollmentBadge } from '../../components/ClubCard';
import { clubsApi } from '../../services/clubsApi';
import { adminApi, categoriesApi } from '../../services/coursesApi';
import { useDebounce, useFetch, useTitle } from '../../hooks/useFetch';
import { CLUB_STATUS, MODES } from '../../utils/clubs';
import { cn, fullName } from '../../utils/format';

const STATUS_TONE = { DRAFT: 'bg-slate-100 text-slate-700', PUBLISHED: 'bg-emerald-100 text-emerald-800', ARCHIVED: 'bg-amber-100 text-amber-800' };

export function AdminClubs() {
  useTitle("To'garaklar");
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const page = Number(params.get('page')) || 1;
  const [search, setSearch] = useState('');
  const q = useDebounce(search, 300);
  const list = useFetch(() => clubsApi.adminClubs({ status: status || undefined, search: q || undefined, page }), [status, q, page]);
  const stats = useFetch(() => clubsApi.adminStats(), []);
  const teachers = useFetch(() => adminApi.teachers({ status: 'active', limit: 50 }), []);
  const categories = useFetch(() => categoriesApi.list(), []);
  const confirm = useConfirm();
  const [edit, setEdit] = useState(null); // null | {} (yangi) | club
  const set = (patch) => setParams((p) => { const n = new URLSearchParams(p); for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k); } if (!('page' in patch)) n.delete('page'); return n; }, { replace: true });
  const refresh = () => { list.reload(); stats.reload(); };

  const remove = async (c) => {
    const hasApps = c.applicationCount > 0;
    if (!(await confirm({
      title: hasApps ? 'To\'garakni arxivlash' : "To'garakni o'chirish",
      message: hasApps ? `«${c.title}» da ${c.applicationCount} ta ariza bor, shuning uchun u o'chirilmaydi — arxivga o'tkaziladi (arizalar saqlanadi).` : `«${c.title}» butunlay o'chirilsinmi?`,
      confirmText: hasApps ? 'Arxivlash' : "O'chirish", danger: true,
    }))) return;
    try {
      const r = await clubsApi.adminRemove(c.id);
      toast.success(r?.archived ? "To'garak arxivlandi" : "To'garak o'chirildi");
      refresh();
    } catch (e) { toast.error(e.message); }
  };

  const s = stats.data;
  return (
    <div>
      <PageHeader title="To'garaklar" subtitle="Yaratish, rahbar biriktirish, nashr qilish va qabulni boshqarish"
        actions={<><Link to="/admin/club-applications" className="btn btn-outline"><ClipboardList /> Arizalar</Link><button type="button" className="btn btn-primary" onClick={() => setEdit({})}><Plus /> Yangi to'garak</button></>} />

      {s && (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard icon={Users} label="Nashr qilingan" value={s.clubs.PUBLISHED || 0} />
          <StatCard icon={Hourglass} label="Yangi arizalar" value={s.applications.PENDING || 0} tone="amber" />
          <StatCard icon={CheckCircle2} label="Qabul qilingan" value={s.applications.APPROVED || 0} tone="green" />
          <StatCard icon={Percent} label="Qabul ulushi" value={s.approvalRate == null ? '—' : `${s.approvalRate}%`} tone="blue" />
        </div>
      )}

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_220px]">
        <label className="relative">
          <span className="sr-only">Qidirish</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input type="search" className="input pl-11" placeholder="To'garak nomi" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label>
          <span className="sr-only">Holat</span>
          <select className="input" value={status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">Barcha holatlar</option>
            {Object.entries(CLUB_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>

