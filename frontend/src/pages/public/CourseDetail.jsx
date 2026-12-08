// Kurs sahifasi: tavsif, o'qituvchi, darslar ro'yxati (syllabus), yozilish / davom ettirish.
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import toast from 'react-hot-toast';
import {
  BookOpen, CheckCircle2, Clock, Eye, LayoutGrid, List, Lock, LogIn, PlayCircle, Settings, Signal, Users,
} from 'lucide-react';
import { CourseThumb } from '../../components/CourseCard';
import { Modal, useConfirm } from '../../components/Modal';
import { Avatar, Breadcrumbs, ErrorState, PageLoader, ProgressBar, StatusBadge } from '../../components/ui';
import { coursesApi, enrollmentApi, lessonsApi } from '../../services/coursesApi';
import FavoriteButton from '../../components/FavoriteButton';
import VideoPlayer, { VideoAttribution } from '../../components/VideoPlayer';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { useAuth } from '../../contexts/AuthContext';
import { LEVELS, cn, fullName, minutesLabel } from '../../utils/format';
import NotFound from './NotFound';
import CourseReviews from '../../components/CourseReviews';

export default function CourseDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  // Kurs dasturi ko'rinishi: kartalar (standart) yoki ro'yxat — tanlov eslab qolinadi
  const [view, setViewState] = useState(() => (localStorage.getItem('edulearn-lessons-view') === 'list' ? 'list' : 'grid'));
  const setView = (v) => { setViewState(v); localStorage.setItem('edulearn-lessons-view', v); };

  const course = useFetch(() => coursesApi.get(slug), [slug, user?.id]);
  const lessons = useFetch(() => (course.data ? lessonsApi.list(course.data.id) : Promise.resolve({ data: [], meta: null })), [course.data?.id, course.data?.viewer?.isEnrolled]);
  useTitle(course.data?.title || 'Kurs');

  if (course.loading) return <PageLoader />;
  if (course.error?.status === 404) return <NotFound />;
  if (course.error) return <div className="container-page pt-10"><ErrorState error={course.error} onRetry={course.reload} /></div>;

  const c = course.data;
  const { viewer } = c;
  const learnUrl = (lessonId) => `/student/learn/${c.id}/${lessonId || viewer.progress?.nextLessonId || c.lessons[0]?.id}`;

  const enroll = async () => {
    setBusy(true);
    try {
      await enrollmentApi.enroll(c.id);
      toast.success('Kursga muvaffaqiyatli yozildingiz!');
      if (c.lessons.length) navigate(learnUrl(c.lessons[0].id));
      else course.reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const unenroll = async () => {
    const ok = await confirm({ title: 'Kursdan chiqish', message: 'Kursdan chiqsangiz, shu kursdagi progressingiz o\'chadi. Davom etasizmi?', confirmText: 'Chiqish', danger: true });
    if (!ok) return;
    try {
      await enrollmentApi.unenroll(c.id);
      toast.success('Kursdan chiqdingiz');
      course.reload();
    } catch (e) { toast.error(e.message); }
  };

  const manageUrl = user?.role === 'SUPER_ADMIN' ? '/admin/courses' : `/teacher/courses/${c.id}/lessons`;

  let action;
  if (viewer.canManage) {
    action = <Link to={manageUrl} className="btn btn-primary btn-lg"><Settings /> Kursni boshqarish</Link>;
  } else if (viewer.isEnrolled) {
    action = (
      <div className="w-full max-w-md space-y-3">
        <ProgressBar value={viewer.progress.percent} />
        <p className="text-sm text-muted">{viewer.progress.completed} / {viewer.progress.total} dars tugatildi</p>
        <div className="flex flex-wrap gap-2">
          {c.lessons.length > 0 && <Link to={learnUrl()} className="btn btn-primary"><PlayCircle /> {viewer.progress.completed ? 'Davom ettirish' : 'O\'qishni boshlash'}</Link>}
          <button type="button" className="btn btn-outline" onClick={unenroll}>Kursdan chiqish</button>
        </div>
      </div>
    );
  } else if (!user) {
    action = <Link to="/login" state={{ from: location.pathname }} className="btn btn-primary btn-lg"><LogIn /> Yozilish uchun tizimga kiring</Link>;
  } else if (viewer.canEnroll) {
    action = <button type="button" className="btn btn-primary btn-lg" onClick={enroll} disabled={busy}><CheckCircle2 /> {busy ? 'Yozilmoqda...' : 'Kursga yozilish — bepul'}</button>;
  } else {
    action = <p className="rounded-xl bg-canvas px-4 py-3 text-sm text-muted">Kursga faqat talaba akkaunti bilan yozilish mumkin.</p>;
  }

  return (
    <div className="container-page pt-4 sm:pt-8">
      <Breadcrumbs items={[["Bosh sahifa", "/"], ["Kurslar", "/courses"], [c.category.name, `/courses?category=${c.category.slug}`], [c.title]]} />

      <section className="card grid gap-4 overflow-hidden p-3 sm:gap-6 sm:p-5 md:grid-cols-[320px_minmax(0,1fr)] md:p-6 [&>*]:min-w-0">
        <CourseThumb course={c} className="aspect-video rounded-xl md:self-start" iconSize="size-20" />
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/courses?category=${c.category.slug}`} className="badge bg-brand-50 text-brand-700 hover:bg-brand-100">{c.category.name}</Link>
            {c.status !== 'PUBLISHED' && <StatusBadge status={c.status} />}
          </div>
          <h1 className="mt-2 break-words text-2xl font-bold leading-tight sm:mt-3 sm:text-3xl">{c.title}</h1>
          <p className="mt-2 max-w-3xl whitespace-pre-line break-words text-[15px] text-ink/75 sm:mt-3 sm:text-base">{c.description}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink/75 sm:mt-5 sm:gap-x-5">
            <Link to={`/teachers/${c.teacher.id}`} className="inline-flex items-center gap-2 font-medium hover:text-brand-700">
              <Avatar user={c.teacher} size="size-7 text-[11px]" /> {fullName(c.teacher)}
            </Link>
            <span className="inline-flex items-center gap-1.5"><BookOpen className="size-4" />{c.lessons.length} dars</span>
            <span className="inline-flex items-center gap-1.5"><Clock className="size-4" />{minutesLabel(c.totalMinutes)}</span>
            <span className="inline-flex items-center gap-1.5"><Signal className="size-4" />{LEVELS[c.level]}</span>
            <span className="inline-flex items-center gap-1.5"><Users className="size-4" />{c.studentCount} talaba</span>
            <span className="font-bold text-emerald-600">Bepul</span>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3 sm:mt-6 [&>.btn]:max-sm:h-auto [&>.btn]:max-sm:min-h-11 [&>.btn]:max-sm:w-full [&>.btn]:max-sm:whitespace-normal [&>.btn]:max-sm:py-2.5">
            {action}
            {(viewer.canFavorite || !user) && c.status === 'PUBLISHED' && (
              <FavoriteButton course={{ id: c.id, isFavorite: viewer.isFavorite }} withLabel className="h-11" />
            )}
          </div>
        </div>
      </section>

      <section className="card mt-5 p-3 sm:mt-6 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="text-lg font-bold sm:text-xl">Kurs dasturi <span className="text-sm font-normal text-muted">· {c.lessons.length} ta dars</span></h2>
          {c.lessons.length > 0 && (
            <div className="inline-flex rounded-xl bg-canvas p-1" role="group" aria-label="Ko'rinish">
              {[['grid', 'Kartalar', LayoutGrid], ['list', "Ro'yxat", List]].map(([k, label, Icon]) => (
                <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}
                  className={cn('inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition', view === k ? 'bg-surface text-brand-700 shadow-sm' : 'text-muted hover:text-ink')}>
                  <Icon className="size-4" aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
          )}
        </div>
        {!c.lessons.length && <p className="px-1 pb-2 text-muted">Bu kursga hali dars qo'shilmagan.</p>}
        {/* Kartalar: telefonda 2 ustun; Ro'yxat: bitta ustun, batafsil */}
        <div className={view === 'grid' ? 'card-grid-wrap' : ''}>
          <ol className={view === 'grid' ? 'card-grid' : 'grid gap-1'}>
            {(lessons.data || c.lessons).map((l, i) => {
              const done = viewer.progress?.completedLessonIds?.includes(l.id);
              const open = viewer.isEnrolled || viewer.canManage;
              // Bitta amal: o'qish (yozilgan talaba), ochiq darsni ko'rish (preview) yoki yopiq
              const act = open && user?.role === 'STUDENT' ? 'learn' : l.isPreview && l.content ? 'preview' : !open ? 'locked' : null;
              const num = (
                <span className={cn('grid shrink-0 place-items-center rounded-full font-bold', view === 'grid' ? 'size-6 text-[11px]' : 'size-8 text-sm', done ? 'bg-emerald-500 text-white' : 'bg-canvas')}>
                  {done ? <CheckCircle2 className="size-4" aria-label="Tugatilgan" /> : i + 1}
                </span>
              );
              const meta = (
                <span className="flex items-center gap-1 whitespace-nowrap text-[11px] text-muted sm:text-xs">
                  {l.hasVideo && <PlayCircle className="size-3.5 text-brand-600" aria-label="Videodars" />}
                  {l.durationMinutes} daq
                  {act === 'locked' && view === 'list' && <Lock className="ml-0.5 size-3.5" aria-label="Yopiq dars" />}
                </span>
              );
              if (view === 'grid') {
                const tileCls = cn('flex h-full min-h-[104px] w-full flex-col gap-1.5 rounded-xl border border-line bg-surface p-2.5 text-left transition duration-150',
                  act === 'learn' || act === 'preview' ? 'hover:border-brand-300 hover:shadow-card active:scale-[0.98]' : 'opacity-80');
                const inner = (
                  <>
                    <span className="flex items-center justify-between gap-1">{num}{meta}</span>
                    <span className="line-clamp-2 break-words text-[13px] font-semibold leading-snug">{l.title}</span>
                    <span className={cn('mt-auto text-[11px] font-semibold', act === 'locked' ? 'text-muted' : 'text-brand-700')}>
                      {act === 'learn' ? 'Ochish →' : act === 'preview' ? "Bepul ko'rish →" : act === 'locked' ? <span className="inline-flex items-center gap-1"><Lock className="size-3" aria-hidden="true" /> Yozilgach ochiladi</span> : ''}
                    </span>
                  </>
                );
                return (
                  <li key={l.id} className="min-w-0">
                    {act === 'learn' ? <Link to={learnUrl(l.id)} className={tileCls}>{inner}</Link>
                      : act === 'preview' ? <button type="button" className={tileCls} onClick={() => setPreview(l)}>{inner}</button>
                      : <div className={tileCls}>{inner}</div>}
                  </li>
                );
              }
              return (
                <li key={l.id} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-canvas sm:px-3">
                  {num}
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-medium">{l.title}</span>
                    {meta}
                  </span>
                  {act === 'learn' ? <Link to={learnUrl(l.id)} className="btn btn-soft btn-sm">Ochish</Link>
                    : act === 'preview' ? <button type="button" className="btn btn-soft btn-sm" onClick={() => setPreview(l)}><Eye /> Ko'rish</button>
                    : null}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {c.status === 'PUBLISHED' && <CourseReviews courseId={c.id} />}

      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.title} size="max-w-3xl">
        {/* Ochiq (preview) dars videosi — kursga yozilmasdan ham shu yerning o'zida ko'rish mumkin */}
        {preview?.videoId && (
          <div className="mb-4">
            <VideoPlayer provider={preview.videoProvider} videoId={preview.videoId} title={preview.title} />
            <VideoAttribution {...preview} provider={preview.videoProvider} className="mt-2" />
          </div>
        )}
        <p className="whitespace-pre-line text-ink/80">{preview?.content}</p>
        {!user && <Link to="/register" className="btn btn-primary mt-6">Ro'yxatdan o'tib davom eting</Link>}
      </Modal>
    </div>
  );
}
