// "EduLearn AI ustoz" — sayt bo'ylab o'ng pastki burchakda turadigan suhbat vidjeti.
// Mehmon ham, talaba ham, o'qituvchi ham ishlata oladi (admin panelida va test topshirayotganda ko'rinmaydi).
// Joriy sahifadan kontekst oladi: kurs (/courses/:slug), dars (/student/learn/:courseId/:lessonId), to'garak (/clubs/:slug).
// Boshqa joydan ochish: openAiTutor({ action, message }).
//
// Ko'rinish:
//  - Telefon (<640px): pastdan chiqadigan "sheet" — ekranning ~86% i, tepada sahifa ko'rinib turadi, fonni bosish yopadi.
//    Klaviatura ochilganda (VisualViewport) panel klaviatura ustiga ko'tariladi va ko'rinadigan joyga sig'adi.
//  - Planshet/kompyuter: o'ng pastda suzuvchi oyna; past landshaft ekranda balandlik ekranga moslanadi;
//    planshetda ekran klaviaturasi ochilsa oyna uning ustiga ko'tariladi; katta ekranda (xl) oyna kattaroq.
import { useCallback, useEffect, useRef, useState } from 'react';
import { matchPath, useLocation } from 'react-router';
import { GraduationCap, Minus, SquarePen, X } from 'lucide-react';
import AiAssistant from './AiAssistant';
import { aiApi } from '../services/ultraApi';
import { useFetch } from '../hooks/useFetch';
import { useAuth } from '../contexts/AuthContext';
import { cn } from '../utils/format';

const EVENT = 'edulearn:ai-open';
const HINT_KEY = 'edulearn-ai-hint-seen';
const PHONE = '(max-width: 639.98px)';
const SLUG = /^[a-z0-9-]+$/;

export function openAiTutor(detail = {}) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail }));
}

function useRouteContext() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const learn = matchPath('/student/learn/:courseId/:lessonId', pathname);
  if (learn && user?.role === 'STUDENT') {
    return { page: pathname, courseId: Number(learn.params.courseId), lessonId: Number(learn.params.lessonId), label: 'Joriy dars bo\'yicha' };
  }
  const course = matchPath('/courses/:slug', pathname);
  if (course && SLUG.test(course.params.slug)) return { page: pathname, courseSlug: course.params.slug, label: 'Shu kurs bo\'yicha' };
  const club = matchPath('/clubs/:slug', pathname);
  if (club && SLUG.test(club.params.slug)) return { page: pathname, clubSlug: club.params.slug, label: 'Shu to\'garak bo\'yicha' };
  if (pathname === '/clubs') return { page: pathname, clubs: true, label: 'Mos to\'garakni topishga yordam beradi' };
  return { page: pathname.slice(0, 200), label: 'Savollaringizga javob beraman' };
}

const useMedia = (query) => {
  const [match, setMatch] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return undefined;
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, [query]);
  return match;
};

// Ko'rinadigan oyna: balandlik va klaviatura egallagan joy (iOS/Android brauzerlarida klaviatura layout'ni kichraytirmaydi)
function useVisualViewport(active) {
  const [vp, setVp] = useState(() => ({ h: window.innerHeight, kb: 0 }));
  useEffect(() => {
    if (!active) return undefined;
    const vv = window.visualViewport;
    const update = () => {
      const h = vv ? vv.height : window.innerHeight;
      const kb = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
      setVp((p) => (p.h === h && p.kb === kb ? p : { h, kb }));
    };
    update();
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [active]);
  return vp;
}

export default function AiWidget() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const ctx = useRouteContext();
  const status = useFetch(() => aiApi.status(), []);
  const [keyBad, setKeyBad] = useState(false);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false); // birinchi ochilgandan keyin panel yopilsa ham saqlanadi (so'rov uzilmaydi)
  const [hint, setHint] = useState(false);
  const chat = useRef(null);
  const launcher = useRef(null);
  const pending = useRef(null); // ochilish bilan yuboriladigan savol (panel hali yuklanmagan bo'lishi mumkin)
  const phone = useMedia(PHONE);
  const touch = useMedia('(pointer: coarse)'); // planshet: ekran klaviaturasi bo'lishi mumkin
  const vp = useVisualViewport(open);

  const hidden = pathname.startsWith('/admin') || /^\/student\/quizzes\/\d+/.test(pathname);
  // Talabaning telefondagi pastki menyusi ustida turishi uchun
  const aboveBottomNav = user?.role === 'STUDENT' && pathname.startsWith('/student');
  const online = status.data?.configured && !keyBad;

  const show = useCallback(() => { setMounted(true); setOpen(true); setHint(false); }, []);
  const close = useCallback(() => { setOpen(false); launcher.current?.focus({ preventScroll: true }); }, []);

  // Tashqi chaqiruv: openAiTutor({ action, message })
  useEffect(() => {
    const onOpen = (e) => {
      show();
      const { action = 'chat', message } = e.detail || {};
      if (message) {
        if (chat.current) chat.current.ask(action, message);
        else pending.current = [action, message];
      }
    };
    window.addEventListener(EVENT, onOpen);
    return () => window.removeEventListener(EVENT, onOpen);
  }, [show]);

  useEffect(() => {
    if (open && chat.current && pending.current) {
      const [a, m] = pending.current;
      pending.current = null;
      chat.current.ask(a, m);
    }
  }, [open, mounted]);

  // Esc — yopish; telefonda panel ochiq bo'lsa orqa sahifa aylanmaydi
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    if (phone) document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, close, phone]);

  // Sahifa almashsa (masalan, AI bergan havola bosilsa) telefonda panel yopiladi
  useEffect(() => { if (phone) setOpen(false); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // Birinchi tashrifda bir marta kichik taklif ("Savolingiz bormi?")
  useEffect(() => {
    let seen = true;
    try { seen = localStorage.getItem(HINT_KEY) === '1'; } catch { /* */ }
    if (seen || hidden) return undefined;
    const t = setTimeout(() => setHint(true), 3500);
    return () => clearTimeout(t);
  }, [hidden]);
  const dismissHint = () => { setHint(false); try { localStorage.setItem(HINT_KEY, '1'); } catch { /* */ } };
  useEffect(() => { if (open) dismissHint(); }, [open]);

  if (hidden) return null;

  // Havola bosilganda telefonda panel yopiladi (sahifa ko'rinsin), kompyuterda ochiq qoladi
  const onLink = () => { if (phone) setOpen(false); };

  // O'lchamlar: telefonda — klaviatura yopiq bo'lsa ekranning 86% i (yuqorida sahifa ko'rinadi),
  // ochiq bo'lsa klaviatura ustidagi butun ko'rinadigan joy. Planshetda klaviatura ochilsa — uning ustida.
  // Past landshaftda (<560px) — ekran bo'yi.
  const kbOpen = vp.kb > 80;
  let style;
  if (phone) style = kbOpen ? { bottom: vp.kb, height: vp.h - 8 } : { height: Math.min(Math.round(vp.h * 0.86), 760) };
  else if (kbOpen && touch) style = { bottom: vp.kb + 8, height: Math.min(680, vp.h - 16) };
  else if (vp.h < 560) style = { top: 8, bottom: 8, height: 'auto' };

  return (
    <>
      {mounted && open && phone && (
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={close} className="fade-in fixed inset-0 z-50 cursor-default bg-slate-950/45 backdrop-blur-[2px]" />
      )}
      {mounted && (
        <section
          id="ai-tutor-panel"
          role="dialog"
          aria-modal={phone ? 'true' : 'false'}
          aria-label="EduLearn AI ustoz"
          style={open ? style : undefined}
          className={cn(
            'fixed z-50 flex-col overflow-hidden bg-surface shadow-pop',
            // Telefon: pastdan chiquvchi panel (tepasi yumaloq), to'liq kenglik
            'inset-x-0 bottom-0 rounded-t-[1.75rem] border-t border-line',
            // Planshet/kompyuter: o'ng pastda suzuvchi oyna
            'sm:inset-x-auto sm:bottom-24 sm:right-5 sm:h-[min(680px,calc(100dvh-8rem))] sm:w-[min(420px,calc(100vw-2.5rem))] sm:rounded-3xl sm:border',
            // Katta ekran: biroz kengroq va balandroq (uzun javoblar qulay o'qilsin)
            'xl:h-[min(740px,calc(100dvh-8rem))] xl:w-[460px]',
            open ? 'sheet-up flex' : 'hidden',
          )}
        >
          <header className="relative flex shrink-0 items-center gap-3 overflow-hidden bg-gradient-to-br from-brand-600 via-indigo-600 to-violet-600 px-4 pb-3.5 pt-5 text-white sm:pt-3.5">
            <span className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-white/45 sm:hidden" aria-hidden="true" />
            <div className="pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-white/10" aria-hidden="true" />
            <span className="relative grid size-11 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
              <GraduationCap className="size-6" aria-hidden="true" />
              <span className={cn('absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-indigo-600', online ? 'bg-emerald-400' : 'bg-slate-300')} aria-hidden="true" />
            </span>
            <div className="relative min-w-0 flex-1">
              <p className="font-bold leading-tight">EduLearn AI ustoz</p>
              <p className="truncate text-xs text-white/80">{status.data && !online ? 'Hozircha ishlamayapti' : ctx.label}</p>
            </div>
            <button type="button" onClick={() => chat.current?.reset()} className="relative grid size-11 place-items-center rounded-xl text-white/90 hover:bg-white/15" aria-label="Yangi suhbat" title="Yangi suhbat"><SquarePen className="size-[18px]" /></button>
            <button type="button" onClick={close} className="relative grid size-11 place-items-center rounded-xl text-white/90 hover:bg-white/15" aria-label="Yopish" title="Yopish (Esc)">
              <X className="size-5 sm:hidden" /><Minus className="hidden size-5 sm:block" />
            </button>
          </header>
          <AiAssistant
            ref={chat}
            ctx={ctx}
            status={status}
            onLink={onLink}
            onError={(code) => { if (code === 'AI_KEY_INVALID' || code === 'AI_NOT_CONFIGURED') setKeyBad(true); }}
            active={open}
          />
        </section>
      )}

      {/* Taklif pufakchasi (bir marta) */}
      {hint && !open && (
        <div className={cn('sheet-up fixed right-4 z-40 max-w-[16rem] rounded-2xl rounded-br-md border border-line bg-surface p-3 pr-8 text-sm shadow-pop sm:right-5', aboveBottomNav ? 'bottom-[calc(8.5rem+env(safe-area-inset-bottom))] lg:bottom-24' : 'bottom-[calc(5.5rem+env(safe-area-inset-bottom))] sm:bottom-24')}>
          <button type="button" onClick={show} className="text-left">
            <span className="font-semibold">Assalomu alaykum! 👋</span>
            <span className="mt-0.5 block text-muted">Savolingiz bo'lsa, bemalol yozing — sayt bo'yicha yordam beraman, o'qishda maslahat beraman.</span>
          </button>
          <button type="button" onClick={dismissHint} className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-lg text-muted hover:bg-canvas" aria-label="Yopish"><X className="size-4" /></button>
        </div>
      )}

      {/* Asosiy tugma — o'ng pastki burchak. Telefonda panel ochiq bo'lsa yashiriladi (panel pastni egallaydi) */}
      <button
        ref={launcher}
        type="button"
        onClick={() => (open ? close() : show())}
        aria-expanded={open}
        aria-controls="ai-tutor-panel"
        aria-label={open ? 'AI ustozni yopish' : 'AI ustozni ochish'}
        className={cn(
          'group fixed right-4 z-40 flex h-14 items-center gap-2 rounded-full bg-gradient-to-br from-brand-600 via-indigo-600 to-violet-600 pl-4 pr-4 font-semibold text-white shadow-[0_12px_32px_rgb(79_70_229/0.45)] ring-1 ring-white/20 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgb(79_70_229/0.55)] active:scale-95 sm:right-5 sm:pr-5',
          aboveBottomNav ? 'bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-6' : 'bottom-[calc(1rem+env(safe-area-inset-bottom))] sm:bottom-6',
          open && 'max-sm:hidden',
        )}
      >
        <span className="relative grid size-7 place-items-center">
          {open ? <X className="size-6" aria-hidden="true" /> : <GraduationCap className="size-6" aria-hidden="true" />}
          {!open && online && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-emerald-400 ring-2 ring-indigo-600" aria-hidden="true" />}
        </span>
        <span className="hidden text-[15px] sm:inline">{open ? 'Yopish' : 'AI ustoz'}</span>
      </button>
    </>
  );
}
