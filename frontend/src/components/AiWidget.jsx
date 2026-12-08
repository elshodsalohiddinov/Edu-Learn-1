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

