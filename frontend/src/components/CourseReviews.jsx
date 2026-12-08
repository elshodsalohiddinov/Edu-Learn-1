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

