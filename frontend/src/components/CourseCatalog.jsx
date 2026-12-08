// Kurslar katalogi: qidiruv, kategoriya, daraja, "faqat videodarsli", saralash, sahifalash.
// Filtrlar URL'da saqlanadi (?search=react&page=2): havolani ulashsa ham shu natija ochiladi,
// brauzerning "Orqaga/Oldinga" tugmalari esa oldingi filtrga qaytaradi.
// Telefonda filtrlar pastdan chiqadigan panelda (bottom sheet), kompyuterda — qidiruv yonida.
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PlayCircle, Search, SearchX, SlidersHorizontal, X } from 'lucide-react';
import CourseCard, { CourseGrid } from './CourseCard';
import { EmptyState, ErrorState, Pagination, SkeletonGrid } from './ui';
import { coursesApi, categoriesApi } from '../services/coursesApi';
import { useDebounce, useFetch } from '../hooks/useFetch';
import { LEVELS, cn } from '../utils/format';

const SORTS = [
  ['newest', 'Eng yangilari'],
  ['popular', 'Eng ommaboplari'],
  ['title', "Nomi bo'yicha (A-Z)"],
  ['oldest', 'Eng eskilari'],
];

function Filters({ query, update, idPrefix }) {
  return (
    <>
      <label className="block">
        <span className="label md:sr-only" id={`${idPrefix}-level`}>Daraja</span>
        <select className="input" aria-labelledby={`${idPrefix}-level`} value={query.level || ''} onChange={(e) => update({ level: e.target.value })}>
          <option value="">Barcha darajalar</option>
          {Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="label md:sr-only" id={`${idPrefix}-sort`}>Saralash</span>
        <select className="input" aria-labelledby={`${idPrefix}-sort`} value={query.sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}>
          {SORTS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-1 text-sm font-medium md:whitespace-nowrap">
        <input type="checkbox" className="size-4 accent-brand-600" checked={query.hasVideo === 'true'} onChange={(e) => update({ hasVideo: e.target.checked ? 'true' : '' })} />
        <PlayCircle className="size-4 text-brand-600" aria-hidden="true" /> Faqat videodarsli
      </label>
    </>
  );
}

export default function CourseCatalog() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const [sheet, setSheet] = useState(false);
  const debounced = useDebounce(search.trim(), 300);
  const sheetClose = useRef(null);

  const query = {
    search: params.get('search') || undefined,
    category: params.get('category') || undefined,
    level: params.get('level') || undefined,
    hasVideo: params.get('hasVideo') || undefined,
    sort: params.get('sort') || 'newest',
    page: Number(params.get('page')) || 1,
    limit: 9,
  };
  const activeCount = ['level', 'hasVideo', 'sort'].filter((k) => params.get(k)).length;
  const anyFilter = activeCount > 0 || params.get('search') || params.get('category');

  // replace=true — yozish paytida tarix to'lib ketmasin; filtr tanlash esa tarixga yoziladi (Orqaga ishlaydi)
  const update = (patch, { replace = false } = {}) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v); else next.delete(k);
    }
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace });
  };

  // Yozish to'xtagach 300ms dan keyin qidiradi (har harfda so'rov yubormaslik uchun)
  useEffect(() => {
    if (debounced !== (params.get('search') || '')) update({ search: debounced }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  // Orqaga/Oldinga bosilganda qidiruv maydoni ham URL bilan bir xil bo'ladi
  useEffect(() => {
    const fromUrl = params.get('search') || '';
    // Yozilayotgan matndagi oxirgi bo'sh joyni o'chirib yubormaslik uchun faqat haqiqiy farq bo'lsa
    setSearch((cur) => (cur.trim() === fromUrl ? cur : fromUrl));
  }, [params]);

  useEffect(() => {
    if (!sheet) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setSheet(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    sheetClose.current?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [sheet]);

  const cats = useFetch(() => categoriesApi.list(), []);
  const courses = useFetch(() => coursesApi.list(query), [params.toString()]);
  const reset = () => { setSearch(''); setParams({}); setSheet(false); };

  return (
    <div>
      <form className="card flex flex-col gap-3 p-3 sm:p-4 md:flex-row md:items-center lg:p-5" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="flex gap-2 md:flex-1">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Kurslarni qidirish</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              className="input pl-11"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              maxLength={100}
              placeholder="Kurs, mavzu, o'qituvchi yoki kanal..."
            />
          </label>
          {/* Telefon: filtrlar tugmasi (faol filtrlar soni bilan) */}
          <button type="button" className="btn btn-outline relative shrink-0 md:hidden" onClick={() => setSheet(true)} aria-label="Filtrlar" aria-expanded={sheet}>
            <SlidersHorizontal />
            {activeCount > 0 && <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-brand-600 text-[11px] font-bold text-white">{activeCount}</span>}
          </button>
        </div>
        <div className="hidden items-center gap-3 md:flex [&>label]:w-44 [&>label:last-child]:w-auto">
          <Filters query={query} update={update} idPrefix="d" />
        </div>
      </form>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="Kategoriyalar">
        {[{ slug: '', name: 'Barchasi' }, ...(cats.data || [])].map((c) => {
          const active = (query.category || '') === c.slug;
          return (
            <button
              key={c.slug || 'all'}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => update({ category: c.slug })}
              className={cn('min-h-10 shrink-0 rounded-xl px-4 py-2 text-sm font-medium transition duration-150', active ? 'bg-brand-600 text-white' : 'bg-surface text-ink/80 ring-1 ring-line hover:text-brand-700')}
            >
              {c.name}{c.courseCount !== undefined && <span className="ml-1.5 opacity-70">{c.courseCount}</span>}
            </button>
          );
        })}
      </div>

      <div className="mt-5">
        {courses.loading && <SkeletonGrid variant="course" count={8} />}
        {!courses.loading && courses.error && <ErrorState error={courses.error} onRetry={courses.reload} />}
        {!courses.loading && !courses.error && (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted" aria-live="polite">{courses.meta?.total ?? 0} ta kurs topildi</p>
              {anyFilter && <button type="button" className="btn btn-ghost btn-sm" onClick={reset}><X className="size-4" /> Filtrlarni tozalash</button>}
            </div>
            {courses.data?.length ? (
              <CourseGrid>
                {courses.data.map((c) => <CourseCard key={c.id} course={c} />)}
              </CourseGrid>
            ) : (
              <div className="card">
                <EmptyState
                  icon={SearchX}
                  title="Kurs topilmadi"
                  text="Boshqa so'z bilan qidirib ko'ring yoki filtrlarni tozalang."
                  action={<button type="button" className="btn btn-outline" onClick={reset}>Filtrlarni tozalash</button>}
                />
              </div>
            )}
            <Pagination meta={courses.meta} onPage={(p) => { update({ page: String(p) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
          </>
        )}
      </div>

      {/* Telefon: pastdan chiqadigan filtrlar paneli */}
      <div className={cn('fixed inset-0 z-50 md:hidden', !sheet && 'pointer-events-none')} aria-hidden={!sheet}>
        <div className={cn('absolute inset-0 bg-slate-950/50 transition-opacity duration-200', sheet ? 'opacity-100' : 'opacity-0')} onClick={() => setSheet(false)} />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filtrlar"
          className={cn('absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-surface p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl transition-[transform,visibility] duration-[240ms] ease-out min-[360px]:p-5', sheet ? 'visible translate-y-0' : 'invisible translate-y-full')}
        >
          <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-line" aria-hidden="true" />
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">Filtrlar</h2>
            <button ref={sheetClose} type="button" className="btn btn-ghost btn-icon" onClick={() => setSheet(false)} aria-label="Yopish" tabIndex={sheet ? 0 : -1}><X /></button>
          </div>
          {sheet && (
            <div className="grid gap-4">
              <Filters query={query} update={update} idPrefix="m" />
            </div>
          )}
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" className="btn btn-outline" onClick={reset} tabIndex={sheet ? 0 : -1}>Tozalash</button>
            <button type="button" className="btn btn-primary" onClick={() => setSheet(false)} tabIndex={sheet ? 0 : -1}>{courses.meta?.total ?? 0} ta natija</button>
          </div>
        </div>
      </div>
    </div>
  );
}
