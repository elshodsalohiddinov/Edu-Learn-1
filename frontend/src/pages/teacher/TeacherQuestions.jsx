// O'qituvchi: barcha kurslaridagi talabalar savollari bir joyda ("Savol-javob").
// Standart filtr — javob kutayotganlar. Javob shu yerning o'zida yoziladi.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import toast from 'react-hot-toast';
import { CheckCircle2, MessageCircleQuestion, Send } from 'lucide-react';
import { Avatar, EmptyState, ErrorState, PageHeader, Pagination, Spinner } from '../../components/ui';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { qaApi } from '../../services/ultraApi';
import { cn, formatDateTime, fullName } from '../../utils/format';

const TABS = [['unanswered', 'Javob kutmoqda'], ['answered', 'Javob berilgan'], ['all', 'Barchasi']];

function AnswerBox({ q, onDone }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = text.trim().length >= 10;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await qaApi.answer(q.id, text.trim());
      toast.success('Javob yuborildi — talabaga bildirishnoma boradi');
      setText('');
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="mt-3 grid gap-2">
      <label className="sr-only" htmlFor={`ans-${q.id}`}>Javob</label>
      <textarea id={`ans-${q.id}`} className="input min-h-20" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Javobingiz (kamida 10 ta belgi)..." />
      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary btn-sm" disabled={!ok || busy}>{busy ? <Spinner className="size-4" /> : <Send className="size-4" />} Javob berish</button>
      </div>
    </form>
  );
}

export default function TeacherQuestions() {
  useTitle('Savol-javob');
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'unanswered';
  const page = Number(params.get('page')) || 1;
  const list = useFetch(() => qaApi.inbox({ status, page }), [status, page]);

  return (
    <div>
      <PageHeader title="Savol-javob" subtitle={`Kurslaringiz bo'yicha talabalar savollari${list.meta?.unanswered ? ` · ${list.meta.unanswered} ta javob kutmoqda` : ''}`} />
      <div className="mb-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Holat">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={status === k} className={cn('btn btn-sm', status === k ? 'btn-primary' : 'btn-outline')} onClick={() => setParams({ status: k })}>{label}</button>
        ))}
      </div>
      {list.loading && <div className="grid gap-3">{[1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-surface" />)}</div>}
      {!list.loading && list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {!list.loading && !list.error && (list.data?.length ? (
        <>
          <ul className="grid gap-3">
            {list.data.map((q) => (
              <li key={q.id} className="card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar user={q.author} size="size-9 text-xs" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{fullName(q.author)}</p>
                      <p className="text-xs text-muted">{formatDateTime(q.createdAt)}</p>
                    </div>
                  </div>
                  {q.answerCount > 0 ? <span className="badge bg-emerald-50 text-emerald-700"><CheckCircle2 className="size-3.5" /> Javob berilgan</span> : <span className="badge bg-amber-50 text-amber-800">Javob kutmoqda</span>}
                </div>
                {q.lesson && (
                  <p className="mt-2 text-sm text-muted">
                    <span className="font-medium text-ink/80">{q.lesson.courseTitle}</span> · {q.lesson.title}
                  </p>
                )}
                {q.status === 'HIDDEN' && <p className="mt-1 text-xs font-semibold text-amber-700">Yashirilgan</p>}
                <p className="mt-2 whitespace-pre-line break-words">{q.text}</p>
                {q.answers.map((a) => (
                  <div key={a.id} className="mt-3 rounded-xl bg-canvas p-3 text-sm">
                    <p className="text-xs font-semibold text-muted">{fullName(a.author)} · {formatDateTime(a.createdAt)}</p>
                    <p className="mt-1 whitespace-pre-line break-words">{a.text}</p>
                  </div>
                ))}
                <AnswerBox q={q} onDone={list.reload} />
                {q.lesson && <Link to={`/teacher/courses/${q.lesson.courseId}/lessons`} className="mt-2 inline-block text-sm font-semibold text-brand-700 hover:underline">Kurs darslariga o'tish</Link>}
              </li>
            ))}
          </ul>
          <Pagination meta={list.meta} onPage={(p) => setParams({ status, page: String(p) })} />
        </>
      ) : (
        <div className="card"><EmptyState icon={MessageCircleQuestion} title={status === 'unanswered' ? 'Javob kutayotgan savol yo\'q' : 'Savollar yo\'q'} text="Talabalar dars ostida savol berganda shu yerda ko'rinadi." /></div>
      ))}
    </div>
  );
}
