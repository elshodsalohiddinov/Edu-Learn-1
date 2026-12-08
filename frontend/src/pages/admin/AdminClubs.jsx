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

      {list.loading && <SkeletonGrid count={3} className="h-20" />}
      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {list.data && (list.data.length === 0 ? (
        <EmptyState icon={Users} title="To'garaklar topilmadi" text="Yangi to'garak qo'shing yoki filtrni o'zgartiring." action={<button type="button" className="btn btn-primary" onClick={() => setEdit({})}><Plus /> Yangi to'garak</button>} />
      ) : (
        <div className="card table-wrap overflow-x-auto">
          <table className="table-stack w-full text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-3 font-semibold">To'garak</th>
                <th className="px-4 py-3 font-semibold">Rahbar</th>
                <th className="px-4 py-3 font-semibold">Holat</th>
                <th className="px-4 py-3 font-semibold">Joylar</th>
                <th className="px-4 py-3 font-semibold">Arizalar</th>
                <th className="px-4 py-3 text-right font-semibold">Amallar</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((c) => (
                <tr key={c.id} className="border-b border-line align-top last:border-0">
                  <td data-label="" className="px-4 py-3">
                    <p className="font-semibold">{c.title} {c.isDemo && <span className="badge ml-1 bg-amber-100 text-amber-800">Namuna</span>}</p>
                    <p className="text-xs text-muted">{MODES[c.mode]}{c.category ? ` · ${c.category.name}` : ''}</p>
                  </td>
                  <td data-label="Rahbar" className="px-4 py-3">{c.teacher ? fullName(c.teacher) : <span className="text-amber-700">Biriktirilmagan</span>}</td>
                  <td data-label="Holat" className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <span className={cn('badge', STATUS_TONE[c.status])}>{CLUB_STATUS[c.status]}</span>
                      {c.status === 'PUBLISHED' && <EnrollmentBadge state={c.enrollment} />}
                    </div>
                  </td>
                  <td data-label="Joylar" className="px-4 py-3 tabular-nums">{c.capacity != null ? `${c.capacity - c.seatsLeft} / ${c.capacity}` : 'Cheklanmagan'}</td>
                  <td data-label="Arizalar" className="px-4 py-3"><Link to={`/admin/club-applications?clubId=${c.id}`} className="font-semibold text-brand-700 hover:underline">{c.applicationCount} ta</Link></td>
                  <td data-label="Amallar" className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      {c.status === 'PUBLISHED' && <Link to={`/clubs/${c.slug}`} className="btn btn-ghost btn-sm" aria-label={`${c.title} sahifasi`} title="Sahifasi"><ExternalLink className="size-4" /></Link>}
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEdit(c)}><Pencil className="size-4" /> Tahrirlash</button>
                      {c.status !== 'ARCHIVED' || c.applicationCount === 0 ? (
                        <button type="button" className="btn btn-ghost btn-sm text-red-600 hover:bg-red-50" onClick={() => remove(c)} aria-label={`${c.title}ni o'chirish yoki arxivlash`} title={c.applicationCount ? 'Arxivlash' : "O'chirish"}><Archive className="size-4" /></button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <Pagination meta={list.meta} onPage={(p) => set({ page: String(p) })} />

      <Modal open={edit !== null} onClose={() => setEdit(null)} title={edit?.id ? "To'garakni tahrirlash" : "Yangi to'garak"} size="max-w-2xl">
        {edit !== null && <ClubEditor club={edit} teachers={teachers.data || []} categories={categories.data || []} onCancel={() => setEdit(null)} onSaved={() => { setEdit(null); refresh(); }} />}
      </Modal>
    </div>
  );
}

const EMPTY = { title: '', shortDescription: '', description: '', categoryId: '', teacherId: '', coverUrl: '', mode: 'OFFLINE', locationText: '', scheduleText: '', minAge: '', maxAge: '', capacity: '', status: 'DRAFT', enrollmentOpen: true };

function ClubEditor({ club, teachers, categories, onCancel, onSaved }) {
  const [v, setV] = useState(() => {
    const base = { ...EMPTY };
    for (const k of Object.keys(EMPTY)) if (club[k] != null) base[k] = club[k];
    return base;
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const ch = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const num = (x) => (x === '' || x == null ? null : Number(x));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setErrors({});
    const body = {
      ...v,
      categoryId: num(v.categoryId), teacherId: num(v.teacherId),
      minAge: num(v.minAge), maxAge: num(v.maxAge), capacity: num(v.capacity),
      coverUrl: v.coverUrl.trim() || null, locationText: v.locationText.trim() || null, scheduleText: v.scheduleText.trim() || null,
    };
    try {
      if (club.id) await clubsApi.adminUpdate(club.id, body); else await clubsApi.adminCreate(body);
      toast.success(club.id ? "O'zgarishlar saqlandi" : "To'garak yaratildi");
      onSaved();
    } catch (err) {
      setErrors(Object.fromEntries((err.errors || []).map((x) => [x.field, x.message])));
      toast.error(err.message);
    } finally { setSaving(false); }
  };

  const F = ({ k, label, children, className }) => (
    <div className={cn('mb-4', className)}>
      <label className="label" htmlFor={`ce-${k}`}>{label}</label>
      {children}
      {errors[k] && <p className="field-error" role="alert">{errors[k]}</p>}
    </div>
  );
  const inp = (k, props = {}) => <input id={`ce-${k}`} className="input" value={v[k] ?? ''} onChange={ch(k)} aria-invalid={errors[k] ? 'true' : 'false'} {...props} />;

  return (
    <form onSubmit={submit} noValidate>
      {F({ k: 'title', label: 'Nomi', children: inp('title', { maxLength: 120, required: true }) })}
      {F({ k: 'shortDescription', label: 'Qisqa tavsif (kartada ko\'rinadi)', children: inp('shortDescription', { maxLength: 220 }) })}
      {F({ k: 'description', label: "To'liq tavsif", children: <textarea id="ce-description" className="input" rows={5} maxLength={5000} value={v.description} onChange={ch('description')} aria-invalid={errors.description ? 'true' : 'false'} /> })}
      <div className="grid gap-x-4 sm:grid-cols-2">
        {F({ k: 'teacherId', label: "To'garak rahbari", children: (
          <select id="ce-teacherId" className="input" value={v.teacherId ?? ''} onChange={ch('teacherId')}>
            <option value="">— Biriktirilmagan —</option>
            {teachers.map((t) => <option key={t.id} value={t.id}>{fullName(t)}</option>)}
          </select>
        ) })}
        {F({ k: 'categoryId', label: 'Yo\'nalish', children: (
          <select id="ce-categoryId" className="input" value={v.categoryId ?? ''} onChange={ch('categoryId')}>
            <option value="">— Tanlanmagan —</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        ) })}
        {F({ k: 'mode', label: 'Format', children: (
          <select id="ce-mode" className="input" value={v.mode} onChange={ch('mode')}>
            {Object.entries(MODES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        ) })}
        {F({ k: 'status', label: 'Holat', children: (
          <select id="ce-status" className="input" value={v.status} onChange={ch('status')}>
            {Object.entries(CLUB_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        ) })}
        {F({ k: 'scheduleText', label: 'Jadval', children: inp('scheduleText', { maxLength: 200, placeholder: 'Masalan: Du, Chor, Ju — 16:00–17:30' }) })}
        {F({ k: 'locationText', label: 'Manzil', children: inp('locationText', { maxLength: 200, placeholder: 'Masalan: 2-bino, 204-xona' }) })}
      </div>
      <div className="grid grid-cols-3 gap-x-3">
        {F({ k: 'minAge', label: 'Yosh (dan)', children: inp('minAge', { type: 'number', inputMode: 'numeric', min: 3, max: 99 }) })}
        {F({ k: 'maxAge', label: 'Yosh (gacha)', children: inp('maxAge', { type: 'number', inputMode: 'numeric', min: 3, max: 99 }) })}
        {F({ k: 'capacity', label: 'Joylar soni', children: inp('capacity', { type: 'number', inputMode: 'numeric', min: 1, max: 1000, placeholder: '∞' }) })}
      </div>
      {F({ k: 'coverUrl', label: 'Muqova rasmi (https://, ixtiyoriy)', children: inp('coverUrl', { type: 'url', inputMode: 'url', maxLength: 500 }) })}
      <label className="mb-5 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line p-3 text-sm">
        <input type="checkbox" className="size-5 accent-brand-600" checked={v.enrollmentOpen} onChange={ch('enrollmentOpen')} />
        Qabul ochiq (arizalar qabul qilinadi)
      </label>
      <div className="flex justify-end gap-2 max-sm:[&>.btn]:flex-1">
        <button type="button" className="btn btn-outline" onClick={onCancel}>Bekor</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saqlanmoqda...' : 'Saqlash'}</button>
      </div>
    </form>
  );
}

export function AdminClubApplications() {
  useTitle("To'garak arizalari");
  const clubs = useFetch(() => clubsApi.adminClubs({ limit: 50 }), []);
  return (
    <div>
      <PageHeader title="To'garak arizalari" subtitle="Barcha to'garaklarga kelgan arizalar" actions={<Link to="/admin/clubs" className="btn btn-outline"><Users /> To'garaklar</Link>} />
      <ClubApplicationsBoard load={clubsApi.adminApplications} decide={clubsApi.adminDecide} clubs={clubs.data || []} />
    </div>
  );
}
