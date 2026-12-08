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

