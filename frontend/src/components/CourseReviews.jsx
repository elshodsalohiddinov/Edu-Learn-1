// Kurs sahifasidagi "Baholar va sharhlar": o'rtacha baho, taqsimot, sharhlar ro'yxati,
// kursga yozilgan talaba uchun baho qo'yish/tahrirlash, kurs egasi uchun yashirish.
import { useState } from 'react';
import toast from 'react-hot-toast';
import { EyeOff, Eye, Star, Trash2 } from 'lucide-react';
import { Avatar, Pagination, Spinner } from './ui';
import { useConfirm } from './Modal';
import { useFetch } from '../hooks/useFetch';
import { reviewsApi } from '../services/ultraApi';
import { cn, formatDate, fullName } from '../utils/format';

export function Stars({ value, size = 'size-4' }) {
  return (
    <span className="inline-flex" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn(size, n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-line')} aria-hidden="true" />)}
    </span>
  );
}

function ReviewForm({ courseId, mine, onSaved }) {
  const confirm = useConfirm();
  const [rating, setRating] = useState(mine?.rating || 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(mine?.comment || '');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!rating) { toast.error('Yulduzcha tanlang (1–5)'); return; }
    setBusy(true);
    try { await reviewsApi.save(courseId, { rating, comment }); toast.success(mine ? 'Sharh yangilandi' : 'Rahmat! Bahoingiz saqlandi'); onSaved(); } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await confirm({ title: "Sharhni o'chirish", message: "Bahoingiz va sharhingiz o'chiriladi.", confirmText: "O'chirish", danger: true }))) return;
    try { await reviewsApi.removeMine(courseId); toast.success("Sharh o'chirildi"); setRating(0); setComment(''); onSaved(); } catch (err) { toast.error(err.message); }
  };
  return (
    <form onSubmit={submit} className="rounded-2xl border border-line p-4">
      <p className="font-semibold">{mine ? 'Sizning bahoingiz' : 'Kursni baholang'}</p>
      {mine?.status === 'HIDDEN' && <p className="mt-1 text-xs font-semibold text-amber-700">Sharhingiz moderator tomonidan yashirilgan — boshqalarga ko'rinmaydi.</p>}
      <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Baho" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} yulduz`} className="grid size-10 place-items-center rounded-lg hover:bg-canvas" onMouseEnter={() => setHover(n)} onClick={() => setRating(n)}>
            <Star className={cn('size-7', n <= (hover || rating) ? 'fill-amber-400 text-amber-400' : 'text-line')} />
          </button>
        ))}
      </div>
      <label className="mt-2 block">
        <span className="sr-only">Sharh</span>
        <textarea className="input min-h-20" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} placeholder="Kurs haqida fikringiz (ixtiyoriy)" />
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy && <Spinner className="size-4" />} {mine ? 'Yangilash' : 'Yuborish'}</button>
        {mine && <button type="button" className="btn btn-ghost btn-sm text-red-600" onClick={remove}><Trash2 className="size-4" /> O'chirish</button>}
      </div>
    </form>
  );
}

export default function CourseReviews({ courseId }) {
  const [page, setPage] = useState(1);
  const list = useFetch(() => reviewsApi.list(courseId, { page }), [courseId, page]);
  const meta = list.meta;
  const s = meta?.summary;

  const moderate = async (r) => {
    try { await reviewsApi.moderate(r.id, r.status === 'HIDDEN' ? 'VISIBLE' : 'HIDDEN'); toast.success(r.status === 'HIDDEN' ? "Sharh ko'rsatildi" : 'Sharh yashirildi'); list.reload(); } catch (e) { toast.error(e.message); }
  };

  return (
    <section className="card mt-6 p-5 sm:p-6" aria-labelledby="reviews-h">
      <h2 id="reviews-h" className="text-xl font-bold">Baholar va sharhlar</h2>
      {list.loading && !list.data ? <div className="mt-4 h-24 animate-pulse rounded-xl bg-canvas" /> : list.error ? <p className="mt-3 text-sm text-muted">Sharhlarni yuklab bo'lmadi.</p> : (
        <div className="mt-4 grid gap-6 lg:grid-cols-[260px_1fr]">
          <div>
            {s?.count ? (
              <>
                <p className="text-4xl font-bold">{s.average}<span className="text-lg text-muted"> / 5</span></p>
                <Stars value={s.average} size="size-5" />
                <p className="mt-1 text-sm text-muted">{s.count} ta baho</p>
                <ul className="mt-3 grid gap-1.5">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <li key={n} className="flex items-center gap-2 text-xs">
                      <span className="w-3 tabular-nums">{n}</span><Star className="size-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-canvas"><span className="block h-full rounded-full bg-amber-400" style={{ width: `${s.count ? (s.distribution[n] / s.count) * 100 : 0}%` }} /></span>
                      <span className="w-6 text-right tabular-nums text-muted">{s.distribution[n]}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : <p className="text-muted">Hali baho yo'q</p>}
            {meta?.canReview && <div className="mt-4"><ReviewForm key={meta.mine?.updatedAt || 'new'} courseId={courseId} mine={meta.mine} onSaved={list.reload} /></div>}
          </div>
          <div>
            {list.data?.length ? (
              <ul className="grid gap-3">
                {list.data.map((r) => (
                  <li key={r.id} className={cn('rounded-2xl border border-line p-4', r.status === 'HIDDEN' && 'opacity-60')}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar user={r.author} size="size-9 text-xs" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{fullName(r.author)}</p>
                          <p className="flex items-center gap-2 text-xs text-muted"><Stars value={r.rating} size="size-3.5" /> {formatDate(r.createdAt)}</p>
                        </div>
                      </div>
                      {meta.canModerate && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => moderate(r)}>{r.status === 'HIDDEN' ? <><Eye className="size-4" /> Ko'rsatish</> : <><EyeOff className="size-4" /> Yashirish</>}</button>
                      )}
                    </div>
                    {r.comment && <p className="mt-2 whitespace-pre-line break-words text-sm">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">Hali sharh yozilmagan. {meta?.canReview ? 'Birinchi bo\'lib fikr bildiring!' : ''}</p>}
            <Pagination meta={meta} onPage={setPage} />
          </div>
        </div>
      )}
    </section>
  );
}
