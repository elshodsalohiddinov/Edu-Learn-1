// "Sevimlilar" sahifasi: talaba saqlagan kurslar (serverdan, sahifalab).
// Yurakcha bosilib kurs olib tashlansa, karta sahifa yangilanmasdan yumshoq yo'qoladi.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Heart, Search } from 'lucide-react';
import CourseCard, { CourseGrid } from '../../components/CourseCard';
import { EmptyState, ErrorState, PageHeader, Pagination, SkeletonGrid } from '../../components/ui';
import { favoritesApi } from '../../services/coursesApi';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { cn } from '../../utils/format';

const SORTS = [['newest', 'Oxirgi saqlanganlar'], ['oldest', 'Avval saqlanganlar'], ['title', 'Nomi bo\'yicha (A–Z)']];

export default function Favorites() {
  useTitle('Sevimlilar');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const { overrides } = useFavorites();
  const { data, meta, loading, error, reload } = useFetch(() => favoritesApi.list({ sort, page, limit: 12 }), [sort, page]);

  // Olib tashlangan kurslar: avval 200ms "yo'qolish" animatsiyasi, keyin ro'yxatdan chiqariladi
  const [hidden, setHidden] = useState(() => new Set());
  const removedIds = Object.entries(overrides).filter(([, v]) => v === false).map(([k]) => Number(k));
  useEffect(() => {
    const fresh = removedIds.filter((id) => !hidden.has(id));
    if (!fresh.length) return undefined;
    const t = setTimeout(() => setHidden((h) => new Set([...h, ...fresh])), 200);
    return () => clearTimeout(t);
  }, [removedIds.join(','), hidden]); // eslint-disable-line react-hooks/exhaustive-deps

  // Qayta qo'shilgan kurs (masalan, xato sababli rollback) yana ko'rinadi
  const items = (data || []).filter((c) => !(hidden.has(c.id) && overrides[c.id] === false));
  const removedCount = (data || []).length - items.length;
  const total = meta ? Math.max(0, meta.total - removedCount) : 0;

  return (
    <div>
      <PageHeader
        title="Sevimlilar"
        subtitle={meta && total > 0 ? `${total} ta saqlangan kurs` : 'Yoqqan kurslaringizni saqlab qo\'ying va keyin tez toping'}
        actions={(
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted">Saralash:</span>
            <select className="input h-10 w-auto" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
              {SORTS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        )}
      />

      {loading && <SkeletonGrid variant="course" count={4} />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && !loading && (items.length ? (
        <>
          <CourseGrid>
            {items.map((c) => (
              <CourseCard key={c.id} course={c} className={cn(overrides[c.id] === false && 'card-leave')} />
            ))}
          </CourseGrid>
          <Pagination meta={meta} onPage={setPage} />
        </>
      ) : (
        <div className="card">
          <EmptyState
            icon={Heart}
            title="Hozircha saqlangan kurslar yo'q"
            text="Kurs kartasidagi yurakcha belgisini bosing — kurs shu yerda saqlanadi va istalgan qurilmadan ko'rinadi."
            action={<Link to="/student/courses" className="btn btn-primary"><Search /> Kurslarni ko'rish</Link>}
          />
        </div>
      ))}
    </div>
  );
}
