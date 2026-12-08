// "EduLearn AI ustoz" suhbat paneli (o'ng burchakdagi vidjet ichida ishlaydi — AiWidget.jsx).
// - Qabulxonadagi xodimdek samimiy gaplashadi; so'ralganda ustoz bo'lib tushuntiradi, kerak bo'lganda
//   sayt bazasidan kurs, dars va to'garakni topib, bosiladigan havola va karta bilan beradi.
// - Javob yozilayotgan paytdayoq bo'laklab chiqadi (oqim) — kutish sezilmaydi.
// - AI sozlanmagan bo'lsa — halol xabar; soxta javob ko'rsatilmaydi.
// - Suhbat faqat shu brauzer oynasida (sessionStorage) saqlanadi, serverga yozilmaydi.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUp, BookOpen, Compass, GraduationCap, Lightbulb, ListChecks, LogIn, MessageCircle, RotateCcw, Search, Shapes, Sparkles, Square, Star, Target, UserPlus } from 'lucide-react';
import { aiApi } from '../services/ultraApi';
import { useAuth } from '../contexts/AuthContext';
import SafeMarkdown from './SafeMarkdown';
import { CourseThumb } from './CourseCard';
import { Spinner } from './ui';
import { cn } from '../utils/format';

const STORE = 'edulearn-ai-chat';
const MAX_KEEP = 40;
const HISTORY = 12; // AI eslab qoladigan oxirgi xabarlar (backend ham shuncha qabul qiladi)

const load = () => {
  try { return (JSON.parse(sessionStorage.getItem(STORE)) || []).filter((m) => !m.pending); } catch { return []; }
};

// Sahifaga qarab tayyor savollar: [action, Icon, tugma matni, yuboriladigan xabar]
function starters(ctx, role) {
  if (ctx.lessonId) {
    return [
      ['explain', Lightbulb, 'Shu darsni tushuntiring', 'Shu darsni oddiy tilda tushuntirib bering'],
      ['example', Sparkles, 'Amaliy misol', "Shu mavzu bo'yicha amaliy misol keltiring"],
      ['quiz', ListChecks, "O'zimni sinab ko'ray", "Shu dars bo'yicha meni sinab ko'ring: 5 ta test savoli"],
      ['chat', Target, 'Keyin nima o\'qiy?', "Shu kursda keyingi qaysi darsni o'qishim kerak?"],
    ];
  }
  if (ctx.clubSlug) {
    return [
      ['chat', Target, "Bu to'garak menga mosmi?", "Bu to'garak menga mosmi? Kimlar uchun, qanday formatda va jadvali qanday?"],
      ['chat', ListChecks, 'Ariza qanday yuboriladi?', "Bu to'garakka arizani qanday to'ldiraman? Maydonlarni tushuntiring."],
      ['chat', Shapes, "O'xshash to'garaklar", "Shunga o'xshash boshqa to'garaklar bormi?"],
    ];
  }
  if (ctx.clubs) {
    return [
      ['chat', Shapes, "Menga mos to'garak", "Menga qaysi to'garak mos? Qiziqishim va yoshimni so'rab, mos to'garak toping."],
      ['chat', Search, "Qabul ochiq to'garaklar", "Hozir qaysi to'garaklarda qabul ochiq?"],
      ['chat', ListChecks, 'Qanday yoziladi?', "To'garakka qanday yozilaman? Ariza qanday ko'rib chiqiladi?"],
    ];
  }
  if (ctx.courseSlug) {
    return [
      ['chat', Target, 'Bu kurs menga mosmi?', "Bu kurs menga mosmi? Kimlar uchun va nimalarni o'rgatadi?"],
      ['chat', BookOpen, 'Kurs dasturi', "Bu kursda qaysi darslar bor va qaysi biridan boshlash kerak?"],
      ['plan', ListChecks, "O'qish rejasi", "Shu kursni o'zlashtirish uchun haftalik reja tuzib bering"],
    ];
  }
  // Umumiy sahifalar: suhbatni boshlash uchun (kurs "sotish" emas)
  const list = [
    ['chat', MessageCircle, 'EduLearn nima?', "Salom! EduLearn qanday sayt, bu yerda nimalar qilsa bo'ladi?"],
    ['chat', Compass, 'Nimadan boshlashni bilmayman', "O'qishni boshlamoqchiman, lekin nimadan boshlashni bilmayapman. Yordam bera olasizmi?"],
    ['chat', Shapes, "Qanday yo'nalishlar bor?", "EduLearn'da qanday yo'nalishlar, kurslar va to'garaklar bor?"],
    ['chat', Lightbulb, 'Mavzuni tushuntiring', "Menga bir mavzuni tushuntirib bera olasizmi? Masalan: o'zgaruvchi nima?"],
  ];
  if (!role) list.splice(2, 0, ['chat', UserPlus, "Qanday ro'yxatdan o'taman?", "Saytda qanday ro'yxatdan o'taman va kursga qanday yozilaman?"]);
  if (role === 'STUDENT') list.unshift(['chat', Target, 'Qayerda to\'xtadim?', "Kurslarimda qayerda to'xtadim va endi qaysi darsni o'qishim kerak?"]);
  return list.slice(0, 4);
}

function MiniCourse({ c, onLink }) {
  return (
    <Link to={`/courses/${c.slug}`} onClick={onLink} className="group flex min-w-0 items-center gap-3 rounded-xl border border-line bg-surface p-2 transition hover:border-brand-300 hover:shadow-card">
      <CourseThumb course={c} className="aspect-[16/10] w-20 shrink-0 rounded-lg" iconSize="size-7" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[13px] font-semibold leading-snug group-hover:text-brand-700">{c.title}</span>
        <span className="mt-0.5 flex items-center gap-2 text-[11px] text-muted">
          <span className="inline-flex items-center gap-0.5"><BookOpen className="size-3" aria-hidden="true" />{c.lessonCount} dars</span>
          {c.rating?.count > 0 && <span className="inline-flex items-center gap-0.5"><Star className="size-3 fill-amber-400 text-amber-400" aria-hidden="true" />{c.rating.average}</span>}
          {c.isEnrolled && <span className="font-semibold text-emerald-700">Yozilgansiz</span>}
        </span>
      </span>
    </Link>
  );
}

const ENROLL = { OPEN: ['Qabul ochiq', 'text-emerald-700'], FULL: ["Joy yo'q", 'text-red-600'], CLOSED: ['Qabul yopiq', 'text-muted'] };

function MiniClub({ c, onLink }) {
  const e = ENROLL[c.enrollment];
  return (
    <Link to={`/clubs/${c.slug}`} onClick={onLink} className="group flex min-w-0 items-center gap-3 rounded-xl border border-line bg-surface p-2 transition hover:border-brand-300 hover:shadow-card">
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-brand-600 text-white"><Shapes className="size-5" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[13px] font-semibold leading-snug group-hover:text-brand-700">{c.title}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted">
          {c.scheduleText && <span className="truncate">{c.scheduleText}</span>}
          {e && <span className={cn('font-semibold', e[1])}>{e[0]}</span>}
        </span>
      </span>
    </Link>
  );
}

// Javob hali boshlanmagan: "yozmoqda" nuqtalari; sayt bazasidan qidirilayotgan bo'lsa — shuni aytadi
function Typing({ searching }) {
  return (
    <span className="flex items-center gap-2 text-sm text-muted" aria-label={searching ? 'Saytdan qidirilmoqda' : 'AI ustoz javob yozmoqda'}>
      <span className="flex items-center gap-1 rounded-2xl rounded-tl-md bg-canvas px-3.5 py-3">
        {[0, 1, 2].map((i) => <span key={i} className="ai-dot size-1.5 rounded-full bg-brand-500" style={{ animationDelay: `${i * 160}ms` }} />)}
      </span>
      <span className="text-xs">{searching ? 'Saytdan qidiryapman...' : 'Yozmoqda...'}</span>
    </span>
  );
}

// ctx: { courseId?, lessonId?, courseSlug?, clubSlug?, clubs?, page }
// status: AiWidget yuklagan /ai/status natijasi ({ loading, data }); onError(code) — vidjet indikatori uchun
const AiAssistant = forwardRef(function AiAssistant({ ctx = {}, status = { loading: true }, onLink, onError, active = true, className = '' }, ref) {
  const { user } = useAuth();
  const [messages, setMessages] = useState(load); // { role, content, courses?, error?, code? }
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const ctrl = useRef(null);
  const end = useRef(null);
  const scroller = useRef(null);
  const stick = useRef(true); // foydalanuvchi pastda bo'lsa — yangi xabarga avtomatik suriladi
  const [away, setAway] = useState(false); // yuqoriga surib o'qiyapti — "pastga" tugmasi
  const input = useRef(null);
  const queued = useRef(null);

  // Javob yozilayotganda har bo'lakda saqlamaymiz — tugagach bir marta
  useEffect(() => {
    if (busy) return;
    try { sessionStorage.setItem(STORE, JSON.stringify(messages.filter((m) => !m.pending).slice(-MAX_KEEP))); } catch { /* joy yo'q — e'tiborsiz */ }
  }, [messages, busy]);
  const toBottom = (behavior = 'smooth') => { stick.current = true; setAway(false); end.current?.scrollIntoView?.({ block: 'end', behavior }); };
  // Oqim paytida silliq aylantirish "titraydi" — darhol suriladi
  useEffect(() => { if (stick.current) end.current?.scrollIntoView?.({ block: 'end', behavior: busy ? 'auto' : 'smooth' }); }, [messages, busy]);
  useEffect(() => { if (active) toBottom('auto'); }, [active]);
  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    stick.current = near;
    setAway(!near);
  };
  useEffect(() => () => ctrl.current?.abort(), []);
  useEffect(() => { if (active) setTimeout(() => input.current?.focus({ preventScroll: true }), 60); }, [active]);

  const configured = status.data?.configured;

  const send = async (action, message) => {
    const msg = String(message || '').trim();
    if (!msg || busy) return;
    const history = messages.filter((m) => !m.error && !m.pending && m.content).slice(-HISTORY).map(({ role, content }) => ({ role, content: content.slice(0, 4000) }));
    // Javob uchun bo'sh "yozilmoqda" xabari — bo'laklar shu xabarga qo'shiladi
    setMessages((m) => [...m, { role: 'user', content: msg }, { role: 'assistant', content: '', pending: true }]);
    setText('');
    if (input.current) input.current.style.height = 'auto';
    stick.current = true; setAway(false); // o'z savolini yuborgan foydalanuvchi javobni ko'rishi kerak
    setBusy(true);
    ctrl.current = new AbortController();
    const patch = (fn) => setMessages((m) => (m.at(-1)?.pending ? [...m.slice(0, -1), fn(m.at(-1))] : m));
    try {
      const body = { action, message: msg.slice(0, 1500), history, page: ctx.page };
      if (ctx.lessonId) Object.assign(body, { courseId: ctx.courseId, lessonId: ctx.lessonId });
      else if (ctx.courseSlug) body.courseSlug = ctx.courseSlug;
      else if (ctx.clubSlug) body.clubSlug = ctx.clubSlug;
      const r = await aiApi.chatStream(body, {
        signal: ctrl.current.signal,
        onDelta: (v) => patch((last) => ({ ...last, content: last.content + v, searching: false })),
        onTool: () => patch((last) => ({ ...last, searching: true })),
      });
      const cards = r.courses?.length ? r.courses : r.recommendations || [];
      patch(() => ({ role: 'assistant', content: r.reply + (r.truncated ? '\n\n_(javob uzunligi chegarasiga yetdi — "davom eting" deb yozing)_' : ''), courses: cards.slice(0, 4), clubs: (r.clubs || []).slice(0, 3) }));
    } catch (e) {
      const canceled = e.name === 'AbortError' || e.code === 'ERR_CANCELED' || e.name === 'CanceledError';
      setMessages((m) => {
        const last = m.at(-1);
        const base = last?.pending ? m.slice(0, -1) : m;
        // Yozilib ulgurgan qism yo'qolmaydi
        const partial = last?.pending && last.content ? [{ role: 'assistant', content: last.content + (canceled ? "\n\n_(to'xtatildi)_" : '') }] : [];
        if (canceled && partial.length) return [...base, ...partial];
        return [...base, ...partial, { role: 'assistant', content: canceled ? "To'xtatildi." : e.message, error: true, code: canceled ? 'CANCELED' : e.code, status: e.status }];
      });
      if (!canceled) onError?.(e.code);
    } finally {
      setBusy(false);
    }
  };

  // Tashqaridan (masalan, dars sahifasidagi tugma) savol yuborish
  useImperativeHandle(ref, () => ({
    ask(action, message) {
      if (configured) send(action, message);
      else if (message) queued.current = [action, message];
    },
    focus: () => input.current?.focus(),
    reset() {
      ctrl.current?.abort();
      setMessages([]);
      setText('');
    },
  }));
  useEffect(() => {
    if (configured && queued.current) {
      const [a, m] = queued.current;
      queued.current = null;
      send(a, m);
    }
  }, [configured]); // eslint-disable-line react-hooks/exhaustive-deps

  const retry = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    // Oxirgi savol va undan keyingi (xato/yarim) javoblar olib tashlanadi — savol qayta yuboriladi
    setMessages((m) => (m.at(-1)?.error ? m.slice(0, m.map((x) => x.role).lastIndexOf('user')) : m));
    setTimeout(() => send('chat', lastUser.content), 0);
  };

  if (status.loading) return <div className={cn('grid flex-1 place-items-center', className)}><Spinner /></div>;

  if (status.error) {
    return (
      <div className={cn('flex flex-1 flex-col items-center justify-center px-6 py-10 text-center', className)} role="alert">
        <p className="font-bold">Server bilan aloqa yo'q</p>
        <p className="mt-1.5 max-w-xs text-sm text-muted">Internet aloqasini tekshirib, qayta urinib ko'ring.</p>
        <button type="button" className="btn btn-soft btn-sm mt-4" onClick={status.reload}><RotateCcw className="size-4" /> Qayta urinish</button>
      </div>
    );
  }

  if (!configured) {
    return (
      <div className={cn('flex flex-1 flex-col items-center justify-center px-6 py-10 text-center', className)} role="status">
        <span className="grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand-700"><GraduationCap className="size-8" aria-hidden="true" /></span>
        <p className="mt-4 font-bold">AI ustoz hozircha sozlanmagan</p>
        <p className="mt-1.5 max-w-xs text-sm text-muted">Administrator serverda AI kalitini o'rnatgach, shu yerda savol berishingiz mumkin bo'ladi. Hozircha kurslarni katalogdan qidirib ko'ring.</p>
        <Link to="/courses" onClick={onLink} className="btn btn-soft btn-sm mt-4"><Search className="size-4" /> Kurslar katalogi</Link>
      </div>
    );
  }

  const chips = starters(ctx, user?.role);

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
      <div ref={scroller} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-4" aria-live="polite" aria-busy={busy}>
        {messages.length === 0 && (
          <div className="px-1 pb-2">
            <div className="flex gap-2.5">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-violet-500 text-white"><GraduationCap className="size-4" aria-hidden="true" /></span>
              <div className="rounded-2xl rounded-tl-md bg-canvas px-3.5 py-2.5 text-sm leading-6">
                <p className="font-semibold">Assalomu alaykum{user?.firstName ? `, ${user.firstName}` : ''}! 👋</p>
                <p className="mt-1">Men EduLearn yordamchisiman. Sayt, kurslar va to'garaklar haqida, shuningdek platformadagi yo'nalishlar (dasturlash, dizayn va boshqalar) bo'yicha istalgan savolingizga javob beraman — bemalol yozing.</p>
              </div>
            </div>
            <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-muted">Yoki shulardan boshlang:</p>
            <div className="grid gap-2">
              {chips.map(([a, Icon, label, msg]) => (
                <button key={label} type="button" onClick={() => send(a, msg)} className="flex min-h-11 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 text-left text-sm font-medium transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 active:scale-[0.99]">
                  <Icon className="size-4 shrink-0 text-brand-600" aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
          </div>
        )}

        <ul className="grid gap-4">
          {messages.map((m, i) => (
            m.role === 'user' ? (
              <li key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-br from-brand-600 to-violet-600 px-3.5 py-2.5 text-white shadow-sm">
                <p className="whitespace-pre-line break-words text-sm leading-6">{m.content}</p>
              </li>
            ) : (
              <li key={i} className="flex min-w-0 gap-2.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-violet-500 text-white"><GraduationCap className="size-4" aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  {m.pending && !m.content ? <Typing searching={m.searching} /> : (
                    <div className={cn('rounded-2xl rounded-tl-md px-3.5 py-2.5', m.error ? 'bg-red-50 text-red-700' : 'bg-canvas')}>
                      {m.error ? <p className="text-sm">{m.content}</p> : <SafeMarkdown text={m.content} internalLinks onLink={onLink} />}
                    </div>
                  )}
                  {m.pending && m.content && m.searching && <p className="mt-1 text-xs text-muted">Saytdan qidiryapman...</p>}
                  {m.error && m.code !== 'AI_NOT_CONFIGURED' && m.code !== 'AI_KEY_INVALID' && (
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={retry} disabled={busy}><RotateCcw className="size-4" /> Qayta urinish</button>
                      {!user && m.status === 429 && <Link to="/login" onClick={onLink} className="btn btn-soft btn-sm"><LogIn className="size-4" /> Kirish</Link>}
                    </div>
                  )}
                  {m.courses?.length > 0 && (
                    <div className="mt-2 grid gap-2">{m.courses.map((c) => <MiniCourse key={c.id} c={c} onLink={onLink} />)}</div>
                  )}
                  {m.clubs?.length > 0 && (
                    <div className="mt-2 grid gap-2">{m.clubs.map((c) => <MiniClub key={c.id} c={c} onLink={onLink} />)}</div>
                  )}
                </div>
              </li>
            )
          ))}
        </ul>
        <div ref={end} />
      </div>
      {away && messages.length > 0 && (
        <div className="pointer-events-none relative h-0">
          <button type="button" onClick={() => toBottom()} className="pointer-events-auto absolute -top-14 left-1/2 grid size-10 -translate-x-1/2 place-items-center rounded-full border border-line bg-surface text-ink shadow-pop hover:text-brand-700" aria-label="Oxirgi xabarga o'tish"><ArrowDown className="size-5" /></button>
        </div>
      )}

      <div className="border-t border-line bg-surface px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-4">
        {messages.length > 0 && !busy && ctx.lessonId && (
          <div className="-mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
            {chips.slice(0, 3).map(([a, Icon, label, msg]) => (
              <button key={label} type="button" className="btn btn-outline btn-sm h-8 shrink-0 rounded-full px-3 text-xs" onClick={() => send(a, msg)}><Icon className="size-3.5" /> {label}</button>
            ))}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); send('chat', text); }} className="flex items-end gap-2 rounded-2xl border border-line bg-canvas p-1.5 transition focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100">
          <label htmlFor="ai-input" className="sr-only">AI ustozga xabar</label>
          <textarea
            id="ai-input"
            ref={input}
            className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-base leading-6 outline-none placeholder:text-muted/80"
            rows={1}
            maxLength={1500}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`;
            }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send('chat', text); } }}
            placeholder="Xabar yozing..."
          />
          {busy ? (
            <button type="button" className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink hover:border-red-300 hover:text-red-600" onClick={() => ctrl.current?.abort()} aria-label="To'xtatish" title="To'xtatish"><Square className="size-4" /></button>
          ) : (
            <button type="submit" className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-violet-600 text-white shadow-[0_6px_16px_rgb(79_70_229/0.3)] transition disabled:opacity-40 disabled:shadow-none" disabled={!text.trim()} aria-label="Yuborish"><ArrowUp className="size-5" /></button>
          )}
        </form>
        <p className="mt-1.5 text-center text-[11px] text-muted">AI xato qilishi mumkin — muhim ma'lumotni tekshiring.</p>
      </div>
    </div>
  );
});

export default AiAssistant;
