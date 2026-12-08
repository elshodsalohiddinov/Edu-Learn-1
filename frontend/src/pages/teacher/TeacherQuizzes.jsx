// O'qituvchi: testlar (yaratish, tahrirlash, nashr qilish, o'chirish).
// Har bir savolda 4 ta variant va aynan bitta to'g'ri javob (server ham tekshiradi).
// Talabalar topshirgan testning savollarini o'zgartirib bo'lmaydi — server 409 qaytaradi, biz buni tushuntiramiz.
import { useState } from 'react';
import toast from 'react-hot-toast';
import { ClipboardCheck, Eye, EyeOff, Pencil, Plus, Trash2, Award } from 'lucide-react';
import { EmptyState, ErrorState, PageHeader, Spinner } from '../../components/ui';
import { Modal, useConfirm } from '../../components/Modal';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { quizApi } from '../../services/ultraApi';
import { teacherApi } from '../../services/coursesApi';
import { cn } from '../../utils/format';

const emptyQuestion = () => ({ text: '', options: [0, 1, 2, 3].map((i) => ({ text: '', isCorrect: i === 0 })) });
const emptyQuiz = () => ({ title: '', description: '', passPercent: 70, maxAttempts: 3, timeLimitMinutes: '', isFinal: false, isPublished: false, questions: [emptyQuestion()] });

function QuizEditor({ open, onClose, courses, initial, onSaved }) {
  const [courseId, setCourseId] = useState(initial?.courseId ? String(initial.courseId) : String(courses[0]?.id || ''));
  const [q, setQ] = useState(() => (initial ? {
    ...initial,
    timeLimitMinutes: initial.timeLimitMinutes ?? '',
    questions: initial.questions.map((x) => ({ text: x.text, options: x.options.map(({ text, isCorrect }) => ({ text, isCorrect })) })),
  } : emptyQuiz()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = initial?.attemptCount > 0;

  const set = (patch) => setQ((s) => ({ ...s, ...patch }));
  const setQuestion = (i, patch) => setQ((s) => ({ ...s, questions: s.questions.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const setOption = (i, k, patch) => setQuestion(i, { options: q.questions[i].options.map((o, j) => (j === k ? { ...o, ...patch } : o)) });
  const setCorrect = (i, k) => setQuestion(i, { options: q.questions[i].options.map((o, j) => ({ ...o, isCorrect: j === k })) });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const body = {
      title: q.title, description: q.description, passPercent: Number(q.passPercent), maxAttempts: Number(q.maxAttempts),
      timeLimitMinutes: q.timeLimitMinutes === '' ? null : Number(q.timeLimitMinutes), isFinal: q.isFinal, isPublished: q.isPublished,
      questions: q.questions,
    };
    setBusy(true);
    try {
      if (initial) await quizApi.update(initial.id, body); else await quizApi.create(Number(courseId), body);
      toast.success(initial ? 'Test saqlandi' : 'Test yaratildi');
      onSaved();
      onClose();
    } catch (err) {
      setError(err.errors?.length ? err.errors.map((x) => `${x.path || ''} ${x.message}`.trim()).slice(0, 4).join('; ') : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Testni tahrirlash' : 'Yangi test'} size="max-w-3xl">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {locked && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Bu testni talabalar topshirgan ({initial.attemptCount} urinish). Savollarni o'zgartirib bo'lmaydi — faqat sozlamalar.</p>}
        {!initial && (
          <label className="block">
            <span className="label">Kurs</span>
            <select className="input" value={courseId} onChange={(e) => setCourseId(e.target.value)} required>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2"><span className="label">Test nomi</span><input className="input" value={q.title} onChange={(e) => set({ title: e.target.value })} maxLength={150} required /></label>
          <label className="block sm:col-span-2"><span className="label">Tavsif (ixtiyoriy)</span><textarea className="input min-h-16" value={q.description} onChange={(e) => set({ description: e.target.value })} maxLength={1000} /></label>
          <label className="block"><span className="label">O'tish bali (%)</span><input className="input" type="number" min={1} max={100} value={q.passPercent} onChange={(e) => set({ passPercent: e.target.value })} /></label>
          <label className="block"><span className="label">Urinishlar soni (0 — cheksiz)</span><input className="input" type="number" min={0} max={20} value={q.maxAttempts} onChange={(e) => set({ maxAttempts: e.target.value })} /></label>
          <label className="block"><span className="label">Vaqt (daqiqa, bo'sh — cheklanmagan)</span><input className="input" type="number" min={1} max={180} value={q.timeLimitMinutes} onChange={(e) => set({ timeLimitMinutes: e.target.value })} /></label>
          <div className="grid content-end gap-2">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand-600" checked={q.isFinal} onChange={(e) => set({ isFinal: e.target.checked })} /> Yakuniy test (sertifikat uchun shart)</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand-600" checked={q.isPublished} onChange={(e) => set({ isPublished: e.target.checked })} /> Nashr qilingan (talabalarga ko'rinadi)</label>
          </div>
        </div>

        <fieldset disabled={locked} className="grid gap-3">
          <legend className="mb-2 font-bold">Savollar ({q.questions.length})</legend>
          {q.questions.map((x, i) => (
            <div key={i} className="rounded-2xl border border-line p-3 sm:p-4">
              <div className="flex items-start gap-2">
                <span className="mt-2.5 text-sm font-bold text-muted">{i + 1}.</span>
                <label className="block flex-1"><span className="sr-only">{i + 1}-savol matni</span>
                  <textarea className="input min-h-14" value={x.text} onChange={(e) => setQuestion(i, { text: e.target.value })} maxLength={1000} placeholder="Savol matni" required />
                </label>
                {q.questions.length > 1 && <button type="button" className="btn btn-ghost btn-sm btn-icon text-red-600" onClick={() => set({ questions: q.questions.filter((_, j) => j !== i) })} aria-label={`${i + 1}-savolni o'chirish`}><Trash2 className="size-4" /></button>}
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={`${i + 1}-savol variantlari`}>
                {x.options.map((o, k) => (
                  <div key={k} className={cn('flex items-center gap-2 rounded-xl border p-2', o.isCorrect ? 'border-emerald-300 bg-emerald-50' : 'border-line')}>
                    <input type="radio" name={`correct-${i}`} className="size-4 accent-emerald-600" checked={o.isCorrect} onChange={() => setCorrect(i, k)} aria-label={`${k + 1}-variant to'g'ri javob`} />
                    <input className="input h-9 flex-1 py-1" value={o.text} onChange={(e) => setOption(i, k, { text: e.target.value })} maxLength={300} placeholder={`${k + 1}-variant`} required />
                  </div>
                ))}
              </div>
            </div>
          ))}
          {q.questions.length < 50 && <button type="button" className="btn btn-outline btn-sm justify-self-start" onClick={() => set({ questions: [...q.questions, emptyQuestion()] })}><Plus className="size-4" /> Savol qo'shish</button>}
          <p className="text-xs text-muted">Yashil belgilangan variant — to'g'ri javob. U talabaga test topshirilmaguncha ko'rsatilmaydi.</p>
        </fieldset>

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <button type="button" className="btn btn-outline" onClick={onClose}>Bekor qilish</button>
          <button type="submit" className="btn btn-primary" disabled={busy || (!initial && !courseId)}>{busy && <Spinner className="size-4" />} Saqlash</button>
        </div>
      </form>
    </Modal>
  );
}

export default function TeacherQuizzes() {
  useTitle('Testlar');
  const confirm = useConfirm();
  const list = useFetch(() => quizApi.teacherList(), []);
  const courses = useFetch(() => teacherApi.courses(), []);
  const [editing, setEditing] = useState(null); // null | 'new' | quiz

