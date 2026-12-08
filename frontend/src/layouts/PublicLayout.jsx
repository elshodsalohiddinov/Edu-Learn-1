// Ommaviy sahifalar qolipi: header (telefonda ☰ menyu), sahifa, footer.
import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { ChevronDown, LayoutDashboard, LogIn, LogOut, Menu, UserPlus, UserRound, X } from 'lucide-react';
import toast from 'react-hot-toast';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import NotificationBell from '../components/NotificationBell';
import { Avatar, PageLoader } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { ROLES, cn } from '../utils/format';

const LINKS = [
  ['/', 'Bosh sahifa'],
  ['/courses', 'Kurslar'],
  ['/clubs', "To'garaklar"],
  ['/teachers', 'O\'qituvchilar'],
  ['/about', 'Biz haqimizda'],
  ['/contact', 'Bog\'lanish'],
];

const PROFILE_BY_ROLE = { STUDENT: '/student/profile', TEACHER: '/teacher/profile', SUPER_ADMIN: '/admin/profile' };

function UserMenu() {
  const { user, logout, homePath } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const onLogout = async () => {
    await logout();
    toast.success('Tizimdan chiqdingiz');
    navigate('/');
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="flex items-center gap-2.5 rounded-full p-1 pr-2 hover:bg-surface"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Avatar user={user} />
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-semibold">{user.firstName} {user.lastName}</span>
          <span className="text-xs font-semibold text-brand-600">{ROLES[user.role]}</span>
        </span>
        <ChevronDown className="hidden size-4 text-muted sm:block" aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="card absolute right-0 top-[calc(100%+8px)] z-50 w-56 p-1.5 shadow-pop">
          <Link role="menuitem" to={homePath} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm hover:bg-brand-50 hover:text-brand-700" onClick={() => setOpen(false)}>
            <LayoutDashboard className="size-4" /> Mening panelim
          </Link>
          <Link role="menuitem" to={PROFILE_BY_ROLE[user.role]} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm hover:bg-brand-50 hover:text-brand-700" onClick={() => setOpen(false)}>
            <UserRound className="size-4" /> Profil
          </Link>
          <ThemeToggle className="my-1" />
          <button role="menuitem" type="button" onClick={onLogout} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-red-600 hover:bg-red-50">
            <LogOut className="size-4" /> Chiqish
          </button>
        </div>
      )}
    </div>
  );
}

function Navbar() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);

  const linkCls = ({ isActive }) => cn(
    'whitespace-nowrap rounded-xl px-2.5 py-2 text-sm font-medium transition xl:px-3.5 xl:text-[15px]',
    isActive ? 'bg-brand-50 font-semibold text-brand-700' : 'text-ink/80 hover:text-brand-700',
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
      <div className="container-page flex h-14 items-center gap-2 sm:h-16 sm:gap-4 lg:h-[72px]">
        <Logo subtitle="xl" />
        <nav className="mx-auto hidden items-center gap-1 lg:flex" aria-label="Asosiy menyu">
          {/* 1024–1279px da joy tor: "Bosh sahifa" o'rniga logotip ishlaydi */}
          {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'} className={(a) => cn(linkCls(a), to === '/' && 'lg:max-xl:hidden')}>{label}</NavLink>)}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          {/* Telefonda mavzu tugmasi menyuga ko'chadi — sarlavhada joy tejaladi */}
          <span className="hidden sm:contents"><ThemeToggle variant="icon" /></span>
          {user && <NotificationBell />}
          {/* Telefonda mehmon uchun "Kirish" sarlavhada doim ko'rinadi (ro'yxatdan o'tish — menyuda) */}
          {!user && <Link to="/login" className="btn btn-primary btn-sm h-10 px-3.5 sm:hidden"><LogIn className="size-4" /> Kirish</Link>}
          {user ? <UserMenu /> : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link to="/login" className="btn btn-outline"><LogIn className="lg:max-xl:hidden" /> Kirish</Link>
              <Link to="/register" className="btn btn-primary"><UserPlus className="lg:max-xl:hidden" /> Ro'yxatdan o'tish</Link>
            </div>
          )}
          <button
            type="button"
            className="btn btn-outline btn-icon lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? 'Menyuni yopish' : 'Menyuni ochish'}
            aria-expanded={open}
            aria-controls="mobile-menu"
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" className="menu-in max-h-[calc(100dvh-56px)] overflow-y-auto border-t border-line bg-surface px-3 pb-4 pt-2 shadow-lg min-[360px]:px-4 lg:hidden" aria-label="Mobil menyu">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cn('block rounded-xl px-4 py-3 font-medium', isActive ? 'bg-brand-50 text-brand-700' : 'hover:bg-canvas')}>
              {label}
            </NavLink>
          ))}
          <div className="mt-2 border-t border-line pt-2 sm:hidden"><ThemeToggle /></div>
          {!user && (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:hidden">
              <Link to="/login" className="btn btn-outline"><LogIn className="lg:max-xl:hidden" /> Kirish</Link>
              <Link to="/register" className="btn btn-primary"><UserPlus className="lg:max-xl:hidden" /> Ro'yxatdan o'tish</Link>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}

// Footer: faqat ishlaydigan ichki havolalar. Tasdiqlanmagan email/telefon/manzil ko'rsatilmaydi —
// murojaat "Bog'lanish" formasi orqali (xabar admin panelidagi "Xabarlar"ga tushadi).
function Footer() {
  const { user, homePath } = useAuth();
  const fl = 'inline-flex min-h-9 items-center hover:text-brand-700';
  return (
    <footer className="mt-16 border-t border-line bg-surface sm:mt-20">
      <div className="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-6 text-muted">Onlayn videokurslar va jonli to'garaklar bitta platformada. Bilim oling, ko'nikmalaringizni rivojlantiring.</p>
        </div>
        <nav aria-label="Footer: sahifalar">
          <h2 className="mb-2 font-semibold">Sahifalar</h2>
          <ul className="grid grid-cols-2 gap-x-4 text-sm text-muted sm:grid-cols-1">
            {LINKS.map(([to, label]) => <li key={to}><Link to={to} className={fl}>{label}</Link></li>)}
          </ul>
        </nav>
        <nav aria-label="Footer: foydalanuvchilar uchun">
          <h2 className="mb-2 font-semibold">Foydalanuvchilar uchun</h2>
          <ul className="grid grid-cols-2 gap-x-4 text-sm text-muted sm:grid-cols-1">
            {user
              ? <li><Link to={homePath} className={fl}>Mening panelim</Link></li>
              : <><li><Link to="/login" className={fl}>Kirish</Link></li><li><Link to="/register" className={fl}>Ro'yxatdan o'tish</Link></li></>}
            <li><Link to="/contact" className={fl}>Murojaat yuborish</Link></li>
            <li><Link to="/privacy" className={fl}>Maxfiylik siyosati</Link></li>
            <li><Link to="/certificates/verify" className={fl}>Sertifikatni tekshirish</Link></li>
          </ul>
        </nav>
      </div>
      {/* Telefonda pastki chekka bo'sh — o'ng burchakdagi AI ustoz tugmasi matnni yopmaydi */}
      <div className="border-t border-line px-4 pb-24 pt-5 text-center text-sm text-muted sm:pb-5">© {new Date().getFullYear()} EduLearn · Web texnologiyalar fani yakuniy loyihasi</div>
    </footer>
  );
}

export default function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">
        Asosiy mazmunga o'tish
      </a>
      <Navbar />
      {/* Sahifa kodi yuklanayotganda sarlavha va footer joyida qoladi — faqat o'rta qism kutadi */}
      <main id="main" className="flex-1"><Suspense fallback={<PageLoader />}><Outlet /></Suspense></main>
      <Footer />
    </div>
  );
}
