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

