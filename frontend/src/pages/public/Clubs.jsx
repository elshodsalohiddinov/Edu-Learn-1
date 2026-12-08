// To'garaklar: ochiq katalog (/clubs) va to'garak sahifasi (/clubs/:slug) yozilish formasi bilan.
// Filtrlar URL'da saqlanadi (Orqaga tugmasi ishlaydi). Faqat backend'dagi nashr qilingan to'garaklar ko'rsatiladi.
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { CalendarDays, Clock3, MapPin, MonitorSmartphone, Search, Sparkles, UserRound, Users } from 'lucide-react';
import ClubCard, { ClubCover, EnrollmentBadge } from '../../components/ClubCard';
import ClubApplicationForm from '../../components/ClubApplicationForm';
import { CourseGrid } from '../../components/CourseCard';
import { openAiTutor } from '../../components/AiWidget';
import { Avatar, Breadcrumbs, EmptyState, ErrorState, PageLoader, Pagination, SkeletonGrid } from '../../components/ui';
import { clubsApi } from '../../services/clubsApi';
import { useDebounce, useFetch, useTitle } from '../../hooks/useFetch';
import { useAuth } from '../../contexts/AuthContext';
import { APP_STATUS, MODES, ageText } from '../../utils/clubs';
import { cn, fullName } from '../../utils/format';

const MODE_FILTERS = [['', 'Hammasi'], ['OFFLINE', 'Oflayn'], ['ONLINE', 'Onlayn'], ['HYBRID', 'Aralash']];

export function ClubsCatalog() {
  useTitle("To'garaklar");
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const q = useDebounce(search, 300);
  const mode = params.get('mode') || '';
  const open = params.get('open') === '1';
  const page = Number(params.get('page')) || 1;

  const set = (patch) => setParams((p) => {
    const n = new URLSearchParams(p);
    for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k); }
    if (!('page' in patch)) n.delete('page');
    return n;
  }, { replace: true });
  useEffect(() => { if ((params.get('search') || '') !== q) set({ search: q }); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useFetch(() => clubsApi.list({ search: q || undefined, mode: mode || undefined, open: open ? '1' : undefined, page, limit: 12 }), [q, mode, open, page]);

  return (
    <div className="container-page pt-6 sm:pt-10">
      <header className="mb-5 sm:mb-7">
        <h1 className="text-[26px] font-extrabold leading-tight sm:text-4xl">To'garaklar</h1>
        <p className="mt-2 max-w-2xl text-muted">Muntazam jonli mashg'ulotlar: jadval, rahbar va joylar soni. Yoqqan to'garakka ism, familiya va telefon raqami bilan ariza qoldiring — akkaunt shart emas.</p>
      </header>

      <div className="card mb-5 grid gap-3 p-3 sm:p-4 lg:grid-cols-[1fr_auto] lg:items-center" role="search">
        <label className="relative">
          <span className="sr-only">To'garaklarni qidirish</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-11" placeholder="Masalan: robototexnika, ingliz tili" type="search" />
        </label>
        <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
          {MODE_FILTERS.map(([k, label]) => (
            <button key={k || 'all'} type="button" onClick={() => set({ mode: k })} aria-pressed={mode === k}
              className={cn('btn btn-sm shrink-0 rounded-full', mode === k ? 'btn-primary' : 'btn-outline')}>{label}</button>
          ))}
          <label className="btn btn-outline btn-sm shrink-0 cursor-pointer rounded-full has-[:checked]:border-emerald-400 has-[:checked]:bg-emerald-50 has-[:checked]:text-emerald-700">
            <input type="checkbox" className="size-4 accent-emerald-600" checked={open} onChange={(e) => set({ open: e.target.checked ? '1' : '' })} /> Faqat qabul ochiq
          </label>
        </div>
      </div>

