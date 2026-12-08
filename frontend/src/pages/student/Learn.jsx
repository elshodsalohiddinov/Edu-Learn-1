// Dars sahifasi: video (bo'lsa), matn, "Tugallandi" tugmasi, oldingi/keyingi dars, darslar ro'yxati.
// Faqat kursga yozilgan talaba ochadi — server ham buni tekshiradi (yozilmaganga dars matni berilmaydi).
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Lock, Paperclip, PlayCircle, Sparkles } from 'lucide-react';
import LessonMaterials from '../../components/LessonMaterials';
import { openAiTutor } from '../../components/AiWidget';
import { ErrorState, PageLoader, ProgressBar } from '../../components/ui';
import { coursesApi, enrollmentApi, lessonsApi } from '../../services/coursesApi';
import { useFetch, useTitle } from '../../hooks/useFetch';
import VideoPlayer, { VideoAttribution } from '../../components/VideoPlayer';
import { cn } from '../../utils/format';

export default function Learn() {
  const { courseId, lessonId } = useParams();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const course = useFetch(() => coursesApi.get(courseId), [courseId]);
  const lessons = useFetch(() => lessonsApi.list(courseId), [courseId]);
  const progress = useFetch(() => enrollmentApi.progress(courseId), [courseId]);

  const list = lessons.data || [];
  const lesson = list.find((l) => String(l.id) === String(lessonId));
  useTitle(lesson?.title || 'Dars');

  if (course.loading || lessons.loading || progress.loading) return <PageLoader />;
  const err = course.error || lessons.error;
  if (err) return <ErrorState error={err} onRetry={() => { course.reload(); lessons.reload(); }} />;
  // Kursga yozilmagan bo'lsa — kurs sahifasiga (u yerda "Yozilish" tugmasi bor)
  if (progress.error?.status === 403 || !lessons.meta?.hasAccess) return <Navigate to={`/courses/${course.data.slug}`} replace />;
  if (!lesson) {
    if (list.length) return <Navigate to={`/student/learn/${courseId}/${list[0].id}`} replace />;
    return <ErrorState error={{ message: 'Bu kursda hali darslar yo\'q' }} />;
  }

  const done = new Set(progress.data?.completedLessonIds || []);
  const idx = list.indexOf(lesson);
  const prev = list[idx - 1];
  const next = list[idx + 1];
  const isDone = done.has(lesson.id);

  const toggle = async () => {
    setSaving(true);
    try {
      const p = await enrollmentApi.setLesson(lesson.id, !isDone);
      progress.setData(p);
      if (!isDone) {
        toast.success(p.isCompleted ? 'Tabriklaymiz! Kursni to\'liq yakunladingiz 🎉' : 'Dars tugatildi');
        if (next && !p.isCompleted) navigate(`/student/learn/${courseId}/${next.id}`);
      }
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const goPrev = () => navigate(`/student/learn/${courseId}/${prev.id}`);
  const goNext = () => navigate(`/student/learn/${courseId}/${next.id}`);

  return (
    <div>
      <Link to="/student/my-courses" className="mb-3 inline-flex min-h-11 items-center gap-1.5 font-medium text-muted hover:text-brand-700 sm:mb-4"><ArrowLeft className="size-4" /> Mening kurslarim</Link>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-6">
        <div className="grid min-w-0 gap-5 xl:gap-6">
          {/* Videopleer — har doim bitta, konteyner kengligida, 16:9 (ikki ustunga bo'linmaydi) */}
          {lesson.videoId && (
            <div className="min-w-0">
              <VideoPlayer key={lesson.id} provider={lesson.videoProvider} videoId={lesson.videoId} title={lesson.title} className="rounded-xl sm:rounded-2xl" />
              <VideoAttribution {...lesson} provider={lesson.videoProvider} className="mt-2" />
            </div>
          )}

          {/* Dars nomi, progress, boshqaruv tugmalari */}
          <div className="card p-4 sm:p-6">
            <Link to={`/courses/${course.data.slug}`} className="text-sm font-semibold text-brand-700 hover:underline">{course.data.title}</Link>
            <h1 className="mt-0.5 break-words text-xl font-bold leading-tight sm:text-3xl">{lesson.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="badge bg-brand-50 text-brand-700">{idx + 1}-dars · {lesson.durationMinutes} daqiqa</span>
              <div className="min-w-40 flex-1">
                <ProgressBar value={progress.data?.percent || 0} />
                <p className="mt-1 text-xs text-muted">{progress.data?.completed} / {progress.data?.total} dars tugatildi</p>
              </div>
            </div>
            {/* Telefonda: 3 tugma bitta qatorda (oldingi/keyingi faqat belgi), hech biri ekrandan chiqmaydi */}
            <div className="mt-4 grid grid-cols-[auto_1fr_auto] items-center gap-2 border-t border-line pt-4">
              <button type="button" className="btn btn-outline px-3 sm:px-5" disabled={!prev} onClick={goPrev} aria-label="Oldingi dars"><ArrowLeft /> <span className="hidden sm:inline">Oldingi dars</span></button>
              <button type="button" className={cn('btn min-w-0 px-3', isDone ? 'btn-soft' : 'btn-primary')} onClick={toggle} disabled={saving}>
                {isDone ? <><CheckCircle2 /> <span className="truncate">Tugatilgan<span className="hidden sm:inline"> (bekor qilish)</span></span></> : <><Check /> <span className="truncate">Tugatildi deb belgilash</span></>}
              </button>
              <button type="button" className="btn btn-outline px-3 sm:px-5" disabled={!next} onClick={goNext} aria-label="Keyingi dars"><span className="hidden sm:inline">Keyingi dars</span> <ArrowRight /></button>
            </div>
            {/* O'ng burchakdagi "AI ustoz" shu dars konteksti bilan ochiladi */}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-soft btn-sm" onClick={() => openAiTutor({ action: 'explain', message: 'Shu darsni tushuntirib bering' })}><Sparkles className="size-4" /> AI ustoz tushuntirsin</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => openAiTutor()}>AI ustozga savol berish</button>
            </div>
          </div>

          {/* Telefon va planshet: darslar plitkalari videodan keyin (2 ustun); kompyuterda — o'ng ustunda ro'yxat */}
          <section className="xl:hidden" aria-labelledby="lessons-tiles">
            <h2 id="lessons-tiles" className="mb-2.5 font-bold">Kurs darslari <span className="font-normal text-muted">({list.length})</span></h2>
            <LessonTiles list={list} currentId={lesson.id} done={done} courseId={courseId} />
          </section>

          {/* Dars matni — bitta o'qishga qulay ustun */}
          {lesson.content && (
            <article className="card p-4 sm:p-7">
              {/* Matn oddiy matn sifatida chiqariladi (HTML sifatida emas) — XSS xavfi yo'q */}
              <div className="max-w-[72ch] whitespace-pre-line break-words text-[15px] leading-7 text-ink/85 sm:text-[16px]">{lesson.content}</div>
            </article>
          )}

          {/* Dars materiallari. Savollar uchun — o'ng burchakdagi AI ustoz */}
          <section className="card p-4 sm:p-7" aria-labelledby="lesson-materials">
            <h2 id="lesson-materials" className="mb-4 flex items-center gap-2 font-bold"><Paperclip className="size-4 text-brand-600" aria-hidden="true" /> Dars materiallari</h2>
            <LessonMaterials key={lesson.id} lessonId={lesson.id} />
          </section>
        </div>

        <aside className="card hidden p-2 xl:sticky xl:top-6 xl:block">
          <h2 className="px-3 pb-2 pt-3 font-bold">Kurs darslari</h2>
          <ol className="max-h-[70vh] overflow-y-auto">
            {list.map((l, i) => (
              <li key={l.id}>
                <LessonLink l={l} courseId={courseId} className={cn('flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-150', l.id === lesson.id ? 'bg-brand-50' : 'hover:bg-canvas')} current={l.id === lesson.id}>
                  <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold', done.has(l.id) ? 'bg-emerald-500 text-white' : 'bg-canvas')}>
                    {done.has(l.id) ? <Check className="size-3.5" aria-label="Tugatilgan" /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-medium">{l.title}</span>
                  {l.hasVideo && !l.locked && <PlayCircle className="size-4 shrink-0 text-brand-600" aria-label="Videodars" />}
                  {l.locked && <Lock className="size-4 text-muted" aria-label="Yopiq" />}
                </LessonLink>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}

// Yopiq dars havola bo'lmaydi — talaba uni ochib bo'lmaydi
function LessonLink({ l, courseId, current, className, children }) {
  if (l.locked) return <div className={cn(className, 'cursor-not-allowed opacity-60')} aria-disabled="true">{children}</div>;
  return <Link to={`/student/learn/${courseId}/${l.id}`} aria-current={current ? 'page' : undefined} className={className}>{children}</Link>;
}

// Darslar plitkalari: telefonda 2 ustun (≈144px), kattaroq joyda 3–4 ustun. 8 tadan ko'p bo'lsa — "Barchasi" tugmasi
function LessonTiles({ list, currentId, done, courseId }) {
  const [all, setAll] = useState(false);
  const LIMIT = 8;
  const cur = list.findIndex((l) => l.id === currentId);
  // Qisqa ko'rinishda joriy dars ham ko'rinib tursin
  const start = all || list.length <= LIMIT ? 0 : Math.max(0, Math.min(cur - 2, list.length - LIMIT));
  const shown = all || list.length <= LIMIT ? list : list.slice(start, start + LIMIT);
  return (
    <>
      <div className="card-grid-wrap"><ol className="card-grid">
        {shown.map((l) => {
          const i = list.indexOf(l);
          const isCur = l.id === currentId;
          const isDone = done.has(l.id);
          return (
            <li key={l.id} className="min-w-0">
              <LessonLink
                l={l}
                courseId={courseId}
                current={isCur}
                className={cn(
                  'flex h-full min-h-[92px] flex-col gap-1.5 rounded-xl border p-2.5 transition duration-150 active:scale-[0.98]',
                  isCur ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/20' : 'border-line bg-surface hover:border-brand-200',
                )}
              >
                <span className="flex items-center justify-between gap-1">
                  <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold', isDone ? 'bg-emerald-500 text-white' : isCur ? 'bg-brand-600 text-white' : 'bg-canvas text-ink')}>
                    {isDone ? <Check className="size-3.5" aria-label="Tugatilgan" /> : i + 1}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-muted">
                    {l.locked ? <Lock className="size-3.5" aria-label="Yopiq" /> : l.hasVideo && <PlayCircle className="size-3.5 text-brand-600" aria-label="Videodars" />}
                    {l.durationMinutes ? `${l.durationMinutes} daq` : ''}
                  </span>
                </span>
                <span className={cn('line-clamp-2 break-words text-[13px] font-semibold leading-snug', isCur && 'text-brand-800')}>{l.title}</span>
                {isCur && <span className="mt-auto text-[11px] font-semibold text-brand-700">Hozir ochiq</span>}
              </LessonLink>
            </li>
          );
        })}
      </ol></div>
      {list.length > LIMIT && (
        <button type="button" className="btn btn-ghost btn-sm mt-2 w-full" onClick={() => setAll((a) => !a)} aria-expanded={all}>
          {all ? 'Kamroq ko\'rsatish' : `Barcha darslar (${list.length})`}
        </button>
      )}
    </>
  );
}
