// Bosh sahifa (landing): hero, qidiruv, mashhur kurslar, to'garaklar, raqamlar, o'qituvchilar, afzalliklar.
import { Link, useNavigate } from 'react-router';
import {
  ArrowRight, Award, BarChart3, BookOpen, CalendarClock, HelpCircle, Infinity as InfinityIcon, PlayCircle, Search, Shapes,
  Sparkles, UserPlus, Users,
} from 'lucide-react';
import CourseCard, { CourseGrid } from '../../components/CourseCard';
import ClubCard from '../../components/ClubCard';
import HeroIllustration from '../../components/HeroIllustration';
import { Avatar, ErrorState, SkeletonGrid } from '../../components/ui';
import { categoriesApi, coursesApi, publicApi } from '../../services/coursesApi';
import { clubsApi } from '../../services/clubsApi';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { useAuth } from '../../contexts/AuthContext';
import { LEVELS, categoryStyle, fullName } from '../../utils/format';

function SectionHead({ icon: Icon, title, subtitle, link }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2.5 text-2xl font-bold"><Icon className="size-6 text-brand-600" aria-hidden="true" />{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {link}
    </div>
  );
}

export default function Home() {
  useTitle('');
  const { user, homePath } = useAuth();
  const navigate = useNavigate();
  const popular = useFetch(() => coursesApi.list({ sort: 'popular', limit: 8 }), []);
  const cats = useFetch(() => categoriesApi.list(), []);
  const stats = useFetch(() => publicApi.stats(), []);
  const teachers = useFetch(() => publicApi.teachers(), []);
  const clubs = useFetch(() => clubsApi.list({ limit: 4 }), []);

  const onSearch = (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const qs = new URLSearchParams([...form].filter(([, v]) => v));
    navigate(`/courses?${qs}`);
  };

  return (
    <>
      <section className="hero-bg pt-6 sm:pt-14">
        <div className="container-page grid items-center gap-6 sm:gap-10 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 sm:px-3.5 sm:py-1.5 sm:text-sm">
              <Sparkles className="size-4" aria-hidden="true" /> Zamonaviy onlayn ta'lim platformasi
            </span>
            <h1 className="mt-4 text-[28px] font-extrabold leading-[1.12] min-[375px]:text-[32px] sm:mt-5 sm:text-5xl lg:text-[58px]">
              Bilim oling. <span className="text-brand-600">Kelajagingizni</span> yarating.
            </h1>
            <p className="mt-3 max-w-xl text-base text-muted sm:mt-5 sm:text-lg">
              Dasturlash, dizayn, marketing va boshqa yo'nalishlarda o'zingizga mos kursni toping.
            </p>
            {/* Telefonda ikki asosiy tugma ustma-ust; qo'shimchasi katta ekranda */}
            <div className="mt-6 grid gap-3 sm:mt-8 sm:flex sm:flex-wrap">
              <Link to="/courses" className="btn btn-primary btn-lg w-full sm:w-auto"><PlayCircle /> Kurslarni ko'rish</Link>
              <Link to="/clubs" className="btn btn-outline btn-lg w-full sm:w-auto"><Shapes /> To'garaklarni ko'rish</Link>
              <a href="#qanday-ishlaydi" className="btn btn-ghost btn-lg hidden lg:inline-flex"><HelpCircle /> Qanday ishlaydi?</a>
              {user && <Link to={homePath} className="btn btn-ghost btn-lg hidden sm:inline-flex">Mening panelim</Link>}
            </div>
          </div>
          <HeroIllustration />
        </div>

        <div className="container-page relative z-10 mt-6 pb-2 sm:mt-10">
          <form onSubmit={onSearch} className="card grid gap-3 p-3 sm:p-4 md:grid-cols-[1fr_200px_200px_auto]" role="search">
            <label className="relative">
              <span className="sr-only">Kurslarni qidirish</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input name="search" className="input pl-11" placeholder="Qaysi kursni qidiryapsiz?" />
            </label>
            <label>
              <span className="sr-only">Kategoriya</span>
              <select name="category" className="input" defaultValue="">
                <option value="">Barcha yo'nalishlar</option>
                {(cats.data || []).map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
              </select>
            </label>
            <label>
              <span className="sr-only">Daraja</span>
              <select name="level" className="input" defaultValue="">
                <option value="">Barcha darajalar</option>
                {Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <button type="submit" className="btn btn-primary"><Search /> Qidirish</button>
          </form>
        </div>
      </section>

      <section className="container-page mt-10 sm:mt-14">
        <SectionHead
          icon={Award}
          title="Mashhur kurslar"
          subtitle="Eng ko'p talaba yozilgan kurslar"
          link={<Link to="/courses" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700">Barcha kurslar <ArrowRight className="size-4" /></Link>}
        />
        {popular.loading && <SkeletonGrid variant="course" count={4} />}
        {popular.error && <ErrorState error={popular.error} onRetry={popular.reload} />}
        {popular.data && (
          <CourseGrid>
            {popular.data.map((c) => <CourseCard key={c.id} course={c} />)}
          </CourseGrid>
        )}
      </section>

      {/* To'garaklar: nashr qilingan to'garak bo'lsagina ko'rinadi (bo'sh blok ko'rsatilmaydi) */}
      {clubs.data?.length > 0 && (
        <section className="container-page mt-10 sm:mt-16" aria-labelledby="home-clubs">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="home-clubs" className="flex items-center gap-2.5 text-2xl font-bold"><Shapes className="size-6 text-brand-600" aria-hidden="true" />To'garaklar</h2>
              <p className="mt-1 text-sm text-muted">Jonli mashg'ulotlar: jadval, rahbar va joylar soni. Ariza qoldirish bir daqiqa.</p>
            </div>
            <Link to="/clubs" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700">Barcha to'garaklar <ArrowRight className="size-4" /></Link>
          </div>
          <CourseGrid>{clubs.data.map((c) => <ClubCard key={c.id} club={c} />)}</CourseGrid>
        </section>
      )}

      <section id="qanday-ishlaydi" className="container-page mt-10 scroll-mt-20 sm:mt-16">
        <SectionHead icon={HelpCircle} title="Qanday ishlaydi?" subtitle="Uch qadamda o'qishni boshlang" />
        <ol className="grid gap-4 md:grid-cols-3">
          {[
            [UserPlus, "Akkaunt oching", "Bepul ro'yxatdan o'ting — bir daqiqa vaqt oladi. Hisobingiz talaba sifatida ochiladi."],
            [Search, "Kursni tanlang", "Katalogdan yo'nalish va daraja bo'yicha o'zingizga mos kursni toping va yoziling."],
            [PlayCircle, "Darsni boshlang", "Darslarni o'qing, «Tugallandi» deb belgilang va progressingiz foizda o'sib borishini kuzating."],
          ].map(([Icon, t, d], i) => (
            <li key={t} className="card relative p-6">
              <span className="absolute right-5 top-4 text-5xl font-extrabold text-brand-50" aria-hidden="true">{i + 1}</span>
              <span className="grid size-12 place-items-center rounded-xl bg-brand-600 text-white"><Icon className="size-6" aria-hidden="true" /></span>
              <h3 className="mt-4 text-lg font-bold">{i + 1}. {t}</h3>
              <p className="mt-1.5 text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="container-page mt-10 grid gap-8 sm:mt-16 sm:gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <SectionHead icon={BookOpen} title="Yo'nalishlar" subtitle="O'zingizga mos yo'nalishni tanlang" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {(cats.data || []).map((c) => {
              const { icon: Icon } = categoryStyle(c.slug);
              return (
                <Link key={c.id} to={`/courses?category=${c.slug}`} className="card flex flex-col items-start gap-2 p-3.5 transition hover:-translate-y-0.5 hover:border-brand-300 sm:flex-row sm:items-center sm:gap-3 sm:p-4">
                  <span className="grid size-10 shrink-0 sm:size-11 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="size-5" aria-hidden="true" /></span>
                  <span className="min-w-0"><span className="block truncate font-semibold leading-tight">{c.name}</span><span className="text-sm text-muted">{c.courseCount} ta kurs</span></span>
                </Link>
              );
            })}
          </div>
        </div>
        <div>
          <SectionHead icon={BarChart3} title="Platforma raqamlarda" subtitle="Ma'lumotlar bazasidan jonli olinadi" />
          <div className="grid grid-cols-2 gap-3">
            {[
              ['Talabalar', stats.data?.students, Users, 'bg-brand-50 text-brand-600'],
              ['Kurslar', stats.data?.courses, BookOpen, 'bg-sky-50 text-sky-600'],
              ['O\'qituvchilar', stats.data?.teachers, Award, 'bg-emerald-50 text-emerald-600'],
              ['Darslar', stats.data?.lessons, PlayCircle, 'bg-amber-50 text-amber-600'],
            ].map(([label, n, Icon, cls]) => (
              <div key={label} className={`flex items-center gap-3 rounded-2xl p-4 ${cls}`}>
                <span className="grid size-11 place-items-center rounded-full bg-surface/80"><Icon className="size-5" aria-hidden="true" /></span>
                <span><span className="block text-2xl font-bold text-ink tabular-nums">{n ?? '—'}</span><span className="text-sm text-ink/70">{label}</span></span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page mt-10 sm:mt-16">
        <SectionHead
          icon={Users}
          title="Bizning o'qituvchilar"
          subtitle="O'z sohasining mutaxassislari"
          link={<Link to="/teachers" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700">Barchasi <ArrowRight className="size-4" /></Link>}
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(teachers.data || []).slice(0, 3).map((t) => (
            <Link key={t.id} to={`/teachers/${t.id}`} className="card flex items-center gap-4 p-5 transition hover:-translate-y-0.5">
              <Avatar user={t} size="size-16 text-xl" />
              <div className="min-w-0">
                <p className="font-bold">{fullName(t)}</p>
                <p className="line-clamp-2 text-sm text-muted">{t.bio}</p>
                <p className="mt-1.5 text-sm text-ink/70">{t.courseCount} kurs · {t.studentCount} talaba</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="container-page mt-10 sm:mt-16">
        <SectionHead icon={Sparkles} title="Nega aynan EduLearn?" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [CalendarClock, 'Moslashuvchan ta\'lim', 'O\'zingizga qulay vaqtda, istalgan joyda o\'qing.'],
            [BarChart3, 'Progress kuzatuvi', 'Har bir kurs bo\'yicha natijangiz foizda ko\'rinadi.'],
            [Users, 'Tajribali o\'qituvchilar', 'Kurslarni amaliyotchi mutaxassislar tayyorlaydi.'],
            [InfinityIcon, 'Cheksiz kirish', 'Yozilgan kurs materiallari doim siz bilan.'],
          ].map(([Icon, t, d]) => (
            <div key={t} className="card flex gap-4 p-5">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="size-6" aria-hidden="true" /></span>
              <div><h3 className="font-bold">{t}</h3><p className="mt-1 text-sm text-muted">{d}</p></div>
            </div>
          ))}
        </div>
      </section>

      {!user && (
        <section className="container-page mt-16">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-gradient-to-br from-brand-700 via-brand-600 to-brand-400 p-8 text-white sm:flex-row sm:items-center sm:p-10">
            <div>
              <h2 className="text-2xl font-bold sm:text-3xl">O'qishni bugun boshlang</h2>
              <p className="mt-2 text-white/80">Ro'yxatdan o'ting va birinchi kursingizga bir daqiqada yoziling.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/register" className="btn btn-lg bg-white text-brand-700 hover:bg-brand-50"><UserPlus /> Ro'yxatdan o'tish</Link>
              <Link to="/login" className="btn btn-lg border-white/40 text-white hover:bg-white/10"><LogIn /> Kirish</Link>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
