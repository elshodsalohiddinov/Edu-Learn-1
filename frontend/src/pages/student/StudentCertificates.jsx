// Talaba: olingan sertifikatlar (PDF yuklab olish, tekshirish havolasi) va har bir kurs bo'yicha shartlar holati.
import { useState } from 'react';
import { Link } from 'react-router';
import toast from 'react-hot-toast';
import { Award, CheckCircle2, Circle, Download, ExternalLink } from 'lucide-react';
import { EmptyState, ErrorState, PageHeader, ProgressBar, Spinner } from '../../components/ui';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { certificatesApi } from '../../services/ultraApi';
import { enrollmentApi } from '../../services/coursesApi';
import { formatDate } from '../../utils/format';

function Req({ ok, children }) {
  return <li className="flex items-center gap-2 text-sm">{ok ? <CheckCircle2 className="size-4 text-emerald-600" aria-label="Bajarilgan" /> : <Circle className="size-4 text-muted" aria-label="Bajarilmagan" />}<span className={ok ? '' : 'text-muted'}>{children}</span></li>;
}

function CourseStatus({ course, onIssued }) {
  const st = useFetch(() => certificatesApi.status(course.id), [course.id]);
  const [busy, setBusy] = useState(false);
  if (st.loading) return <li className="card h-28 animate-pulse" />;
  if (st.error || st.data?.certificate) return null;
  const s = st.data;
  const claim = async () => {
    setBusy(true);
    try { await certificatesApi.claim(course.id); toast.success('Sertifikat berildi!'); onIssued(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <li className="card p-4 sm:p-5">
      <p className="font-semibold">{course.title}</p>
      <ul className="mt-2 grid gap-1">
        <Req ok={s.lessons.total > 0 && s.lessons.completed >= s.lessons.total}>Barcha darslar tugatilgan ({s.lessons.completed}/{s.lessons.total})</Req>
        {s.finalQuiz.required && <Req ok={s.finalQuiz.passed}>Yakuniy testdan o'tilgan: {s.finalQuiz.title}{!s.finalQuiz.passed && <> — <Link className="font-semibold text-brand-700 hover:underline" to={`/student/quizzes/${s.finalQuiz.quizId}`}>topshirish</Link></>}</Req>}
      </ul>
      <div className="mt-3 max-w-sm"><ProgressBar value={s.lessons.total ? Math.round((s.lessons.completed / s.lessons.total) * 100) : 0} /></div>
      {s.eligible && <button type="button" className="btn btn-primary btn-sm mt-3" onClick={claim} disabled={busy}>{busy ? <Spinner className="size-4" /> : <Award className="size-4" />} Sertifikatni olish</button>}
    </li>
  );
}

export default function StudentCertificates() {
  useTitle('Sertifikatlar');
  const certs = useFetch(() => certificatesApi.mine(), []);
  const enrolled = useFetch(() => enrollmentApi.mine(), []);
  const have = new Set((certs.data || []).map((c) => c.courseId));
  const pending = (enrolled.data || []).map((e) => e.course).filter((c) => !have.has(c.id));

  return (
    <div>
      <PageHeader title="Sertifikatlar" subtitle="Kursni to'liq tugatib (va yakuniy test bo'lsa — undan o'tib) sertifikat oling." />
      {certs.error && <ErrorState error={certs.error} onRetry={certs.reload} />}
      {certs.loading ? <div className="h-32 animate-pulse rounded-2xl bg-surface" /> : certs.data?.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {certs.data.map((c) => (
            <li key={c.code} className="card relative overflow-hidden p-5">
              <Award className="absolute -right-4 -top-4 size-24 text-brand-100" aria-hidden="true" />
              <p className="relative text-xs font-semibold uppercase tracking-wide text-brand-700">Sertifikat</p>
              <p className="relative mt-1 text-lg font-bold">{c.courseTitle}</p>
              <p className="relative text-sm text-muted">{c.fullName} · {formatDate(c.issuedAt)}</p>
              <p className="relative mt-1 font-mono text-sm">{c.code}</p>
              <div className="relative mt-3 flex flex-wrap gap-2">
                <a href={certificatesApi.pdfUrl(c.code)} className="btn btn-primary btn-sm" download><Download className="size-4" /> PDF yuklab olish</a>
                <Link to={`/certificates/verify/${c.code}`} className="btn btn-outline btn-sm"><ExternalLink className="size-4" /> Tekshirish sahifasi</Link>
              </div>
            </li>
          ))}
        </ul>
      ) : !certs.error && (
        <div className="card"><EmptyState icon={Award} title="Hali sertifikat yo'q" text="Quyidagi kurslardagi shartlarni bajaring — sertifikat shu yerda paydo bo'ladi." /></div>
      )}

      {pending.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-lg font-bold">Kurslar bo'yicha holat</h2>
          <ul className="grid gap-3">
            {pending.map((c) => <CourseStatus key={c.id} course={c} onIssued={() => { certs.reload(); }} />)}
          </ul>
        </>
      )}
    </div>
  );
}
