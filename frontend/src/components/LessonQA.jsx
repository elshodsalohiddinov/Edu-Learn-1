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

