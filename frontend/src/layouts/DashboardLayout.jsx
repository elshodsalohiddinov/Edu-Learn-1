// Talaba / o'qituvchi / admin panellari qolipi: chapda sidebar (telefonda yuqorida suriladigan qator).
// Uch rolning ko'rinishi ataylab farqlanadi (THEMES): talaba — oq, o'qituvchi — och indigo, admin — to'q "Control Center".
import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import {
  ArrowLeft, BarChart3, BookOpen, ChevronDown, FolderTree, Heart, GraduationCap, History, Home, Layers, LayoutDashboard,
  Activity, Award, Bell, ClipboardCheck, ClipboardList, Shapes, LogOut, Mail, Menu, MessageCircleQuestion, PlusCircle, Presentation, ShieldCheck, UserCheck, UserRound, Users, X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Logo, { LogoMark } from '../components/Logo';
import { Avatar, PageLoader } from '../components/ui';
import ThemeToggle from '../components/ThemeToggle';
import EmailVerifyBanner from '../components/EmailVerifyBanner';
import NotificationBell from '../components/NotificationBell';
import { useAuth } from '../contexts/AuthContext';
import { ROLES, cn } from '../utils/format';

// Har bir rolning menyusi. Faqat ishlaydigan sahifalar — bo'sh "keyinroq" bo'limlar yo'q.
export const MENUS = {
  STUDENT: [
    ['/student/dashboard', LayoutDashboard, 'Bosh sahifa'],
    ['/student/courses', BookOpen, 'Kurslar'],
    ['/student/my-courses', Layers, 'Mening kurslarim'],
    ['/student/favorites', Heart, 'Sevimlilar'],
    ['/student/progress', BarChart3, 'Progress'],
    ['/student/quizzes', ClipboardCheck, 'Testlar'],
    ['/student/certificates', Award, 'Sertifikatlar'],
    ['/student/club-applications', Shapes, "To'garak arizalarim"],
    ['/student/notifications', Bell, 'Bildirishnomalar'],
    ['/student/profile', UserRound, 'Profil'],
  ],
  TEACHER: [
    ['/teacher/dashboard', LayoutDashboard, 'Dashboard'],
    ['/teacher/courses', BookOpen, 'Mening kurslarim'],
    ['/teacher/courses/new', PlusCircle, 'Yangi kurs'],
    ['/teacher/students', Users, 'Talabalar'],
    ['/teacher/questions', MessageCircleQuestion, 'Savol-javob'],
    ['/teacher/quizzes', ClipboardCheck, 'Testlar'],
    ['/teacher/clubs', Shapes, "To'garaklarim"],
    ['/teacher/club-applications', ClipboardList, "To'garak arizalari"],
    ['/teacher/stats', BarChart3, 'Statistika'],
    ['/teacher/profile', UserRound, 'Profil'],
  ],
  SUPER_ADMIN: [
    ['/admin/dashboard', LayoutDashboard, 'Umumiy ko\'rinish'],
    ['/admin/users', Users, 'Foydalanuvchilar'],
    ['/admin/teachers', Presentation, 'O\'qituvchilar'],
    ['/admin/teacher-requests', UserCheck, 'O\'qituvchi so\'rovlari'],
    ['/admin/courses', GraduationCap, 'Barcha kurslar'],
    ['/admin/categories', FolderTree, 'Kategoriyalar'],
    ['/admin/clubs', Shapes, "To'garaklar"],
    ['/admin/club-applications', ClipboardList, "To'garak arizalari"],
    ['/admin/stats', BarChart3, 'Statistika'],
    ['/admin/messages', Mail, 'Xabarlar'],
    ['/admin/audit-log', History, 'Amallar tarixi'],
    ['/admin/system', Activity, 'Tizim holati'],
    ['/admin/profile', UserRound, 'Profil'],
  ],
};

// Har bir rol paneli uchun ranglar (asosiy rang hammasida #4F46E5)
const THEMES = {
  STUDENT: {
    aside: 'bg-surface border-line', title: 'Talaba paneli', link: 'text-ink/80 hover:bg-brand-50 hover:text-brand-700',
    footer: 'border-line', main: 'bg-canvas',
  },
  TEACHER: {
    aside: 'bg-brand-50/60 border-brand-100', title: 'O\'qituvchi paneli', link: 'text-ink/80 hover:bg-surface hover:text-brand-700',
    footer: 'border-brand-100', main: 'bg-surface',
  },
  SUPER_ADMIN: {
    aside: 'bg-slate-950 border-slate-800', title: 'Control Center', link: 'text-slate-300 hover:bg-slate-800 hover:text-white',
    footer: 'border-slate-800', main: 'bg-slate-50', dark: true,
  },
};

const PROFILE = { STUDENT: '/student/profile', TEACHER: '/teacher/profile', SUPER_ADMIN: '/admin/profile' };

// Talaba uchun telefondagi pastki menyu — eng ko'p ishlatiladigan 5 bo'lim (qolganlari chap menyuda)
const BOTTOM_NAV = [
  ['/student/dashboard', LayoutDashboard, 'Bosh sahifa'],
  ['/student/courses', BookOpen, 'Kurslar'],
  ['/student/favorites', Heart, 'Sevimlilar'],
  ['/student/my-courses', Layers, 'Kurslarim'],
  ['/student/profile', UserRound, 'Profil'],
];

// Klaviatura ochiq (matn maydoni fokusda) — pastki menyu yashiriladi, yozish maydonini yopmasin
function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (el) => el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range', 'file'].includes(el.type)));
    const onIn = (e) => setTyping(isField(e.target));
    const onOut = () => setTyping(false);
    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);
    return () => { document.removeEventListener('focusin', onIn); document.removeEventListener('focusout', onOut); };
  }, []);
  return typing;
}

function BottomNav({ hidden }) {
  return (
    <nav
      aria-label="Asosiy bo'limlar"
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur transition-transform duration-200 ease-out lg:hidden',
        hidden && 'translate-y-full',
      )}
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {BOTTOM_NAV.map(([to, Icon, label]) => (
          <li key={to} className="min-w-0">
            <NavLink
              to={to}
              end={to === '/student/dashboard'}
              className={({ isActive }) => cn(
                'relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 text-[10.5px] font-semibold transition-colors duration-150 active:scale-95',
                isActive ? 'text-brand-700' : 'text-muted hover:text-ink',
              )}
            >
              {({ isActive }) => (
                <>
                  <span className={cn('absolute top-0 h-0.5 w-8 rounded-full bg-brand-600 transition-opacity duration-200', isActive ? 'opacity-100' : 'opacity-0')} aria-hidden="true" />
                  <Icon className="size-5" aria-hidden="true" />
                  <span className="max-w-full truncate">{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// Yuqori paneldagi foydalanuvchi menyusi: ism, rol badge, Profil va Chiqish
function UserMenu({ user, onLogout, dark = false }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <button type="button" className={cn('flex min-h-11 items-center gap-2.5 rounded-full p-1 pr-2 transition-colors', dark ? 'hover:bg-slate-800 lg:hover:bg-surface' : 'hover:bg-surface')} onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <Avatar user={user} />
        <span className="hidden text-left leading-tight sm:block">
          {/* Admin panelida telefondagi sarlavha to'q rangda — ism oq (kompyuterda och fonda — odatiy rang) */}
          <span className={cn('block text-sm font-semibold', dark && 'text-white lg:text-ink')}>{user.firstName} {user.lastName}</span>
          <span className="badge mt-0.5 bg-brand-50 px-2 py-0 text-[11px] text-brand-700">{ROLES[user.role]}</span>
        </span>
        <ChevronDown className={cn('size-4', dark ? 'text-slate-400 lg:text-muted' : 'text-muted')} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="card menu-in absolute right-0 top-[calc(100%+8px)] z-50 w-52 p-1.5 shadow-pop">
          <Link role="menuitem" to={PROFILE[user.role]} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm hover:bg-brand-50 hover:text-brand-700">
            <UserRound className="size-4" /> Profil
          </Link>
          <Link role="menuitem" to="/" className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm hover:bg-brand-50 hover:text-brand-700">
            <Home className="size-4" /> Saytga qaytish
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

// Panel menyusi: kompyuterda chap sidebar, telefon/planshetda chapdan chiqadigan "drawer" ichida bir xil ro'yxat
function SidebarContent({ user, theme, menu, linkCls, onLogout, onNavigate }) {
  return (
    <div className="flex h-full flex-col p-4">
      <div className="px-2 pb-6 pt-1">
        {theme.dark ? (
          <Link to="/admin/dashboard" className="flex items-center gap-3" onClick={onNavigate}>
            <LogoMark />
            <span className="leading-tight">
              <span className="block text-lg font-extrabold text-white">EduLearn</span>
              <span className="flex items-center gap-1 text-xs text-slate-400"><ShieldCheck className="size-3.5" /> {theme.title}</span>
            </span>
          </Link>
        ) : (
          <>
            <Logo subtitle={false} />
            <p className="mt-2 px-0.5 text-xs font-semibold uppercase tracking-wider text-brand-700/80">{theme.title}</p>
          </>
        )}
      </div>
      <nav className="flex flex-col gap-1.5 overflow-y-auto" aria-label="Panel menyusi">
        {menu.map(([to, Icon, label]) => (
          <NavLink key={to} to={to} end className={linkCls} onClick={onNavigate}>
            <Icon className="size-5" aria-hidden="true" /> {label}
          </NavLink>
        ))}
      </nav>
      <div className={cn('mt-auto space-y-1 border-t pt-4', theme.footer)}>
        <Link to="/" className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 font-medium', theme.link)}>
          <ArrowLeft className="size-5" aria-hidden="true" /> Saytga qaytish
        </Link>
        <button type="button" onClick={onLogout} className={cn('flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left font-medium', theme.dark ? 'text-red-400 hover:bg-slate-800' : 'text-red-600 hover:bg-red-50')}>
          <LogOut className="size-5" aria-hidden="true" /> Chiqish
        </button>
      </div>
    </div>
  );
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const menu = MENUS[user.role];
  const [drawer, setDrawer] = useState(false);
  const closeBtn = useRef(null);
  const typing = useTyping();
  const isStudent = user.role === 'STUDENT';

  // Sahifa almashsa drawer yopiladi; ochiq paytda Escape bilan yopiladi va orqadagi sahifa aylanmaydi
  useEffect(() => { setDrawer(false); }, [location.pathname]);
  useEffect(() => {
    if (!drawer) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setDrawer(false); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtn.current?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [drawer]);

  const onLogout = async () => {
    await logout();
    toast.success('Tizimdan chiqdingiz');
    navigate(user.role === 'SUPER_ADMIN' ? '/admin/login' : '/');
  };

  const theme = THEMES[user.role];
  const linkCls = ({ isActive }) => cn(
    'flex min-h-11 shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3.5 py-2.5 font-medium transition',
    isActive ? 'bg-brand-600 text-white shadow-[0_6px_16px_rgb(79_70_229/0.28)]' : theme.link,
  );
  // Joriy sahifa nomi — telefondagi yuqori panelda ko'rsatiladi
  const current = menu.find(([to]) => location.pathname.startsWith(to))?.[2] || theme.title;
  const sidebarProps = { user, theme, menu, linkCls, onLogout };

  return (
    <div className={cn('min-h-screen lg:grid lg:grid-cols-[264px_1fr]', theme.main)}>
      {/* Kompyuter: doimiy sidebar */}
      <aside className={cn('sticky top-0 hidden h-screen border-r lg:block', theme.aside)}>
        <SidebarContent {...sidebarProps} />
      </aside>

      {/* Telefon va planshet: chapdan chiqadigan menyu */}
      <div className={cn('fixed inset-0 z-50 lg:hidden', !drawer && 'pointer-events-none')} aria-hidden={!drawer}>
        <div
          className={cn('absolute inset-0 bg-slate-950/50 transition-opacity duration-200', drawer ? 'opacity-100' : 'opacity-0')}
          onClick={() => setDrawer(false)}
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Panel menyusi"
          className={cn('absolute inset-y-0 left-0 w-[min(288px,85vw)] border-r pb-[env(safe-area-inset-bottom)] shadow-2xl transition-[transform,visibility] duration-[240ms] ease-out', theme.aside, drawer ? 'visible translate-x-0' : 'invisible -translate-x-full')}
        >
          <button
            ref={closeBtn}
            type="button"
            onClick={() => setDrawer(false)}
            className={cn('absolute right-3 top-3 grid size-11 place-items-center rounded-xl', theme.dark ? 'text-slate-300 hover:bg-slate-800' : 'text-muted hover:bg-brand-50')}
            aria-label="Menyuni yopish"
            tabIndex={drawer ? 0 : -1}
          >
            <X className="size-5" />
          </button>
          {drawer && <SidebarContent {...sidebarProps} onNavigate={() => setDrawer(false)} />}
        </aside>
      </div>

      <div className="min-w-0">
        <header className={cn('sticky top-0 z-40 flex h-14 items-center gap-1.5 border-b px-2 backdrop-blur sm:h-16 sm:gap-2 sm:px-6 lg:static lg:h-auto lg:border-0 lg:bg-transparent lg:px-8 lg:pt-6 lg:backdrop-blur-none', theme.dark ? 'border-slate-800 bg-slate-950/95 lg:bg-transparent' : 'border-line bg-surface/90')}>
          <button
            type="button"
            onClick={() => setDrawer(true)}
            className={cn('grid size-11 shrink-0 place-items-center rounded-xl lg:hidden', theme.dark ? 'text-white hover:bg-slate-800' : 'text-ink hover:bg-brand-50')}
            aria-label="Menyuni ochish"
            aria-expanded={drawer}
          >
            <Menu className="size-6" />
          </button>
          <p className={cn('min-w-0 flex-1 truncate font-semibold lg:hidden', theme.dark ? 'text-white' : 'text-ink')}>{current}</p>
          <div className="ml-auto flex items-center gap-1"><NotificationBell /><UserMenu user={user} onLogout={onLogout} dark={theme.dark} /></div>
        </header>
        <main
          id="main"
          className={cn('px-3 pb-12 pt-4 min-[360px]:px-4 sm:px-6 sm:pt-5 lg:px-8 lg:pt-4', isStudent && 'pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-12')}
        >
          <EmailVerifyBanner /><Suspense fallback={<PageLoader />}><Outlet /></Suspense>
        </main>
      </div>
      {isStudent && <BottomNav hidden={typing || drawer} />}
    </div>
  );
}
