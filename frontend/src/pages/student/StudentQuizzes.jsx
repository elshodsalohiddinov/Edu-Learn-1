// Talaba: testlar ro'yxati va test topshirish sahifasi.
// Vaqt serverdagi "deadline" bo'yicha hisoblanadi; vaqt tugasa javoblar avtomatik yuboriladi.
// Sahifa yangilansa — ochiq urinish davom etadi (server o'sha urinishni qaytaradi).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import toast from 'react-hot-toast';
import { Award, CheckCircle2, ClipboardCheck, Clock, RotateCcw, XCircle } from 'lucide-react';
import { EmptyState, ErrorState, PageHeader, PageLoader, Spinner } from '../../components/ui';
import { useConfirm } from '../../components/Modal';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { quizApi } from '../../services/ultraApi';
import { cn } from '../../utils/format';

function quizState(q) {
  if (q.passed) return ['bg-emerald-50 text-emerald-700', "O'tilgan"];
  if (q.openAttemptId) return ['bg-sky-50 text-sky-700', 'Davom etmoqda'];
  if (q.attemptsLeft === 0) return ['bg-red-50 text-red-700', 'Urinishlar tugagan'];
  if (q.attemptsUsed) return ['bg-amber-50 text-amber-800', "O'tilmagan"];
  return ['bg-canvas text-muted', 'Topshirilmagan'];
}

export function StudentQuizzes() {
  useTitle('Testlar');
  const list = useFetch(() => quizApi.myQuizzes(), []);
  return (
    <div>
      <PageHeader title="Testlar" subtitle="Yozilgan kurslaringizdagi testlar. Yakuniy testdan o'tish — sertifikat sharti." />
      {list.loading && <div className="grid gap-3">{[1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface" />)}</div>}
      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {list.data && (list.data.length ? (
        <ul className="grid gap-3">
          {list.data.map((q) => {
            const [cls, label] = quizState(q);
            const canStart = !q.passed && (q.attemptsLeft == null || q.attemptsLeft > 0 || q.openAttemptId);
            return (
              <li key={q.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><ClipboardCheck className="size-5" aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {q.title}
                    {q.isFinal && <span className="badge bg-amber-50 text-amber-800"><Award className="size-3.5" /> Yakuniy</span>}
                    <span className={cn('badge', cls)}>{label}</span>
                  </p>
                  <p className="text-sm text-muted">
                    {q.course.title} · {q.questionCount} savol · o'tish {q.passPercent}%{q.timeLimitMinutes ? ` · ${q.timeLimitMinutes} daqiqa` : ''}
                    {q.bestPercent != null && ` · eng yaxshi natija ${q.bestPercent}%`}
                    {q.attemptsLeft != null && ` · ${q.attemptsLeft} ta urinish qoldi`}
                  </p>
                </div>
                {canStart && <Link to={`/student/quizzes/${q.id}`} className="btn btn-primary btn-sm">{q.openAttemptId ? 'Davom ettirish' : q.attemptsUsed ? 'Qayta topshirish' : 'Boshlash'}</Link>}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="card"><EmptyState icon={ClipboardCheck} title="Hali test yo'q" text="O'qituvchilar kurslaringizga test qo'shganda shu yerda ko'rinadi." action={<Link to="/student/my-courses" className="btn btn-primary">Mening kurslarim</Link>} /></div>
      ))}
    </div>
  );
}

function Timer({ deadline, offset, onExpire }) {
  const [left, setLeft] = useState(() => new Date(deadline).getTime() - (Date.now() + offset));
  useEffect(() => {
    const t = setInterval(() => {
      const l = new Date(deadline).getTime() - (Date.now() + offset);
      setLeft(l);
      if (l <= 0) { clearInterval(t); onExpire(); }
    }, 500);
    return () => clearInterval(t);
  }, [deadline, offset, onExpire]);
  const s = Math.max(0, Math.ceil(left / 1000));
  const warn = s <= 60;
  return (
    <span className={cn('badge text-sm tabular-nums', warn ? 'bg-red-50 text-red-700' : 'bg-canvas text-ink')} role="timer" aria-live={warn ? 'assertive' : 'off'}>
      <Clock className="size-4" aria-hidden="true" /> {String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}
    </span>
  );
}

export function QuizTake() {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const sentRef = useRef(false);
  useTitle(data?.quiz.title || 'Test');

  const load = useCallback(() => {
    setError(null); setData(null); setResult(null); setAnswers({}); sentRef.current = false;
    quizApi.start(quizId).then(setData).catch(setError);
  }, [quizId]);
  useEffect(load, [load]);

  // Server va brauzer soatlari farqi — taymer server vaqtiga moslanadi
  const offset = useMemo(() => (data ? new Date(data.serverNow).getTime() - Date.now() : 0), [data]);

  const send = useCallback(async (auto = false) => {
    if (sentRef.current || !data) return;
    sentRef.current = true;
    setBusy(true);
    try {
      const r = await quizApi.submit(quizId, { attemptId: data.attemptId, answers: Object.entries(answers).map(([questionId, optionId]) => ({ questionId: Number(questionId), optionId })) });
      setResult(r);
      if (auto) toast('Vaqt tugadi — javoblaringiz yuborildi');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      sentRef.current = false;
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }, [answers, data, quizId]);

  const onExpire = useCallback(() => send(true), [send]);

  if (error) {
    return (
      <div>
        <PageHeader title="Test" />
        <ErrorState error={error} />
        <Link to="/student/quizzes" className="btn btn-outline mt-4">Testlar ro'yxatiga</Link>
      </div>
    );
  }
  if (!data) return <PageLoader />;

  const answered = Object.keys(answers).length;
  const total = data.questions.length;
  const reviewBy = new Map((result?.review || []).map((r) => [r.questionId, r]));

  const submit = async () => {
    if (answered < total && !(await confirm({ title: 'Testni yakunlash', message: `${total - answered} ta savolga javob bermadingiz. Baribir yuborasizmi?`, confirmText: 'Yuborish' }))) return;
    send(false);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/student/quizzes" className="mb-4 inline-flex text-sm font-medium text-muted hover:text-brand-700">← Testlar</Link>
      <div className="card sticky top-14 z-10 mb-4 flex flex-wrap items-center justify-between gap-3 p-4 lg:top-2">
        <div className="min-w-0">
          <h1 className="text-xl font-bold">{data.quiz.title}</h1>
          <p className="text-sm text-muted">{total} savol · o'tish {data.quiz.passPercent}%{!result && ` · javob berildi: ${answered}/${total}`}</p>
        </div>
        {!result && data.deadline && <Timer deadline={data.deadline} offset={offset} onExpire={onExpire} />}
      </div>

      {result && (
        <div role="status" className={cn('mb-5 rounded-2xl p-5', result.passed ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900')}>
          <p className="flex items-center gap-2 text-lg font-bold">{result.passed ? <CheckCircle2 className="size-6" /> : <XCircle className="size-6" />} {result.passed ? "Tabriklaymiz, testdan o'tdingiz!" : "Bu safar o'ta olmadingiz"}</p>
          <p className="mt-1">Natija: <b>{result.correct}/{result.total}</b> ({result.percent}%). O'tish uchun {result.passPercent}% kerak.{result.late && ' Vaqt tugaganidan keyin yuborilgani uchun javoblar hisobga olinmadi.'}</p>
          {!result.passed && result.attemptsLeft !== 0 && <p className="mt-1 text-sm">To'g'ri javoblar qolgan urinishlaringiz uchun yashirin. {result.attemptsLeft != null && `Qolgan urinishlar: ${result.attemptsLeft}.`}</p>}
          {result.certificate && <p className="mt-2 font-semibold">🎓 Sertifikat berildi: {result.certificate.code} — <Link to="/student/certificates" className="underline">Sertifikatlar</Link></p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/student/quizzes" className="btn btn-outline btn-sm">Testlar ro'yxati</Link>
            {!result.passed && result.attemptsLeft !== 0 && <button type="button" className="btn btn-primary btn-sm" onClick={load}><RotateCcw className="size-4" /> Qayta topshirish</button>}
          </div>
        </div>
      )}

      <ol className="grid gap-4">
        {data.questions.map((q, i) => {
          const r = reviewBy.get(q.id);
          return (
            <li key={q.id} className="card p-4 sm:p-5">
              <fieldset disabled={Boolean(result)}>
                <legend className="font-semibold"><span className="text-muted">{i + 1}.</span> <span className="whitespace-pre-line">{q.text}</span></legend>
                <div className="mt-3 grid gap-2">
                  {q.options.map((o) => {
                    const mine = answers[q.id] === o.id;
                    const isRight = r?.correctOptionId === o.id;
                    const wrongMine = r && mine && !r.correct;
                    return (
                      <label key={o.id} className={cn(
                        'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm transition',
                        isRight ? 'border-emerald-400 bg-emerald-50' : wrongMine ? 'border-red-300 bg-red-50' : mine ? 'border-brand-400 bg-brand-50' : 'border-line hover:border-brand-200',
                      )}>
                        <input type="radio" name={`q-${q.id}`} className="size-4 accent-brand-600" checked={mine} onChange={() => setAnswers((a) => ({ ...a, [q.id]: o.id }))} />
                        <span className="flex-1">{o.text}</span>
                        {isRight && <CheckCircle2 className="size-4 text-emerald-600" aria-label="To'g'ri javob" />}
                        {wrongMine && <XCircle className="size-4 text-red-600" aria-label="Noto'g'ri" />}
                      </label>
                    );
                  })}
                </div>
                {r && !('correctOptionId' in r) && <p className={cn('mt-2 text-sm font-semibold', r.correct ? 'text-emerald-700' : 'text-red-700')}>{r.correct ? "To'g'ri" : r.optionId ? "Noto'g'ri" : 'Javob berilmagan'}</p>}
              </fieldset>
            </li>
          );
        })}
      </ol>

      {!result && (
        <div className="mt-5 flex justify-end">
          <button type="button" className="btn btn-primary btn-lg" onClick={submit} disabled={busy}>{busy && <Spinner className="size-4" />} Testni yakunlash</button>
        </div>
      )}
      {result && <button type="button" className="btn btn-ghost mt-4" onClick={() => navigate('/student/quizzes')}>Orqaga</button>}
    </div>
  );
}
