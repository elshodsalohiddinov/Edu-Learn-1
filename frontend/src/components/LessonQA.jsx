// Dars ostidagi "Savol-javob" bo'limi.
// Talaba savol beradi (15 daqiqa ichida, javob kelmaguncha tahrirlay oladi); kurs o'qituvchisi javob beradi
// va kerak bo'lsa yashiradi. Matnlar oddiy matn sifatida chiqariladi (HTML emas) — XSS xavfi yo'q.
import { useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2, EyeOff, Eye, MessageCircleQuestion, Pencil, Send, Trash2 } from 'lucide-react';
import { Avatar, EmptyState, ErrorState, Pagination, RoleBadge, Spinner } from './ui';
import { useConfirm } from './Modal';
import { useFetch } from '../hooks/useFetch';
import { qaApi } from '../services/ultraApi';
import { cn, formatDateTime, fullName } from '../utils/format';

const FILTERS = [['all', 'Barchasi'], ['mine', 'Mening savollarim'], ['unanswered', 'Javobsiz']];

function TextBox({ initial = '', placeholder, submitText, onSubmit, onCancel, autoFocus }) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const len = text.trim().length;
  const ok = len >= 10 && len <= 2000;
  const submit = async (e) => {
    e.preventDefault();
    if (!ok) return;
    setBusy(true);
    try {
      await onSubmit(text.trim());
      setText('');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="grid gap-2">
      <label className="sr-only" htmlFor={`qa-${placeholder}`}>{placeholder}</label>
      <textarea
        id={`qa-${placeholder}`}
        className="input min-h-24 resize-y"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        maxLength={2000}
        autoFocus={autoFocus}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={cn('text-xs', len > 0 && !ok ? 'text-red-600' : 'text-muted')} aria-live="polite">
          {len > 0 && len < 10 ? `Kamida 10 ta belgi (${len}/10)` : `${len}/2000`}
        </span>
        <div className="flex gap-2">
          {onCancel && <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Bekor qilish</button>}
          <button type="submit" className="btn btn-primary btn-sm" disabled={!ok || busy}>{busy ? <Spinner className="size-4" /> : <Send className="size-4" />} {submitText}</button>
        </div>
      </div>
    </form>
  );
}

function Author({ user, date, edited }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar user={user} size="size-8 text-xs" />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
          <span className="truncate">{fullName(user)}</span>
          {user.role !== 'STUDENT' && <RoleBadge role={user.role} />}
        </p>
        <p className="text-xs text-muted">{formatDateTime(date)}{edited && ' · tahrirlangan'}</p>
      </div>
    </div>
  );
}

function Question({ q, onChanged }) {
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [answering, setAnswering] = useState(false);
  const run = async (fn, msg) => {
    try {
      await fn();
      if (msg) toast.success(msg);
      onChanged();
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <li className={cn('rounded-2xl border p-4', q.status === 'HIDDEN' ? 'border-dashed border-amber-300 bg-amber-50/50' : 'border-line')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Author user={q.author} date={q.createdAt} edited={q.edited} />
        <div className="flex items-center gap-1">
          {q.answerCount > 0
            ? <span className="badge bg-emerald-50 text-emerald-700"><CheckCircle2 className="size-3.5" /> {q.answerCount} ta javob</span>
            : <span className="badge bg-slate-100 text-slate-600">Javob kutilmoqda</span>}
          {q.canEdit && !editing && <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setEditing(true)} aria-label="Savolni tahrirlash"><Pencil className="size-4" /></button>}
          {q.canDelete && (
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-icon text-red-600"
              aria-label="Savolni o'chirish"
              onClick={async () => { if (await confirm({ title: "Savolni o'chirish", message: "Savol butunlay o'chiriladi.", confirmText: "O'chirish", danger: true })) run(() => qaApi.remove(q.id), "Savol o'chirildi"); }}
            >
              <Trash2 className="size-4" />
            </button>
          )}
          {q.canModerate && (
            <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={q.status === 'HIDDEN' ? "Ko'rsatish" : 'Yashirish'} title={q.status === 'HIDDEN' ? "Ko'rsatish" : 'Yashirish'} onClick={() => run(() => qaApi.moderate(q.id, q.status === 'HIDDEN' ? 'VISIBLE' : 'HIDDEN'), q.status === 'HIDDEN' ? "Savol ko'rsatildi" : 'Savol yashirildi')}>
              {q.status === 'HIDDEN' ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
            </button>
          )}
        </div>
      </div>
      {q.status === 'HIDDEN' && <p className="mt-2 text-xs font-semibold text-amber-800">Bu savol moderator tomonidan yashirilgan{q.isMine ? ' — uni faqat siz va o\'qituvchi ko\'rasiz' : ''}.</p>}
      {editing ? (
        <div className="mt-3">
          <TextBox initial={q.text} placeholder="Savolni tahrirlash" submitText="Saqlash" autoFocus onCancel={() => setEditing(false)} onSubmit={(t) => run(() => qaApi.edit(q.id, t), 'Savol saqlandi').then(() => setEditing(false))} />
        </div>
      ) : (
        <p className="mt-3 whitespace-pre-line break-words text-[15px] leading-relaxed text-ink/90">{q.text}</p>
      )}
      {q.isMine && q.canEdit && <p className="mt-1 text-xs text-muted">Savolni 15 daqiqa ichida, javob kelmaguncha tahrirlash mumkin.</p>}

      {q.answers.length > 0 && (
        <ul className="mt-4 grid gap-3 border-l-2 border-brand-200 pl-4">
          {q.answers.map((a) => (
            <li key={a.id} className={cn(a.status === 'HIDDEN' && 'opacity-60')}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Author user={a.author} date={a.createdAt} edited={a.edited} />
                <div className="flex gap-1">
                  {a.canModerate && (
                    <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={a.status === 'HIDDEN' ? "Javobni ko'rsatish" : 'Javobni yashirish'} onClick={() => run(() => qaApi.moderateAnswer(a.id, a.status === 'HIDDEN' ? 'VISIBLE' : 'HIDDEN'))}>
                      {a.status === 'HIDDEN' ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                    </button>
                  )}
                  {a.canDelete && (
                    <button type="button" className="btn btn-ghost btn-sm btn-icon text-red-600" aria-label="Javobni o'chirish" onClick={async () => { if (await confirm({ title: "Javobni o'chirish", message: "Javob o'chiriladi.", confirmText: "O'chirish", danger: true })) run(() => qaApi.removeAnswer(a.id), "Javob o'chirildi"); }}>
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-2 whitespace-pre-line break-words text-[15px] leading-relaxed text-ink/90">{a.text}</p>
            </li>
          ))}
        </ul>
      )}

      {q.canAnswer && (
        answering
          ? <div className="mt-4"><TextBox placeholder="Javobingiz" submitText="Javob berish" autoFocus onCancel={() => setAnswering(false)} onSubmit={(t) => run(() => qaApi.answer(q.id, t), 'Javob yuborildi').then(() => setAnswering(false))} /></div>
          : <button type="button" className="btn btn-soft btn-sm mt-3" onClick={() => setAnswering(true)}><Send className="size-4" /> Javob berish</button>
      )}
    </li>
  );
}

export default function LessonQA({ lessonId, canAsk }) {
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const list = useFetch(() => qaApi.list(lessonId, { filter, page }), [lessonId, filter, page]);

  const ask = async (text) => {
    try {
      await qaApi.ask(lessonId, text);
      toast.success("Savolingiz o'qituvchiga yuborildi");
      setFilter('all');
      setPage(1);
      list.reload();
    } catch (e) {
      toast.error(e.code === 'EMAIL_NOT_VERIFIED' ? 'Savol berish uchun avval emailingizni tasdiqlang — sahifa yuqorisidagi «Xatni qayta yuborish» tugmasi orqali.' : e.message);
      throw e;
    }
  };

  return (
    <section aria-labelledby="qa-title">
      <h2 id="qa-title" className="sr-only">Savol-javob</h2>
      {canAsk && (
        <div className="mb-5">
          <TextBox placeholder="Dars bo'yicha savolingizni yozing (kamida 10 ta belgi)..." submitText="Savol yuborish" onSubmit={ask} />
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Savollar filtri">
        {FILTERS.filter(([k]) => canAsk || k !== 'mine').map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => { setFilter(k); setPage(1); }} className={cn('btn btn-sm', filter === k ? 'btn-primary' : 'btn-outline')}>{label}</button>
        ))}
      </div>
      {list.loading && <div className="grid gap-3">{[1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-canvas" />)}</div>}
      {!list.loading && list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {!list.loading && !list.error && (
        list.data?.length ? (
          <>
            <ul className="grid gap-3">{list.data.map((q) => <Question key={q.id} q={q} onChanged={list.reload} />)}</ul>
            <Pagination meta={list.meta} onPage={setPage} />
          </>
        ) : (
          <EmptyState icon={MessageCircleQuestion} title="Hozircha savol yo'q" text={canAsk ? "Tushunmagan joyingiz bo'lsa — birinchi bo'lib so'rang." : "Talabalar savol berganda shu yerda ko'rinadi."} />
        )
      )}
    </section>
  );
}
