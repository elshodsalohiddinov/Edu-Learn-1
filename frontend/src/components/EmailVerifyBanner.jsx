// Email tasdiqlanmagan foydalanuvchiga ogohlantirish + "Xatni qayta yuborish".
// Server pochtasi (SMTP) sozlanmagan bo'lsa — buni ochiq aytamiz, "yuborildi" deb aldamaymiz.
import { useEffect, useState } from 'react';
import { MailWarning, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { emailApi } from '../services/ultraApi';
import { Spinner } from './ui';

export default function EmailVerifyBanner() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  if (!user || user.emailVerified || user.role === 'SUPER_ADMIN') return null;

  const resend = async () => {
    setBusy(true);
    try {
      const r = await emailApi.resend();
      setNote(r.message);
      if (r.verification?.sent) toast.success(r.message); else toast.error(r.message);
      setWait(60);
    } catch (e) {
      const m = /(\d+) soniya/.exec(e.message);
      if (m) setWait(Number(m[1]));
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="status" className="mb-4 flex flex-wrap items-start gap-x-3 gap-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-amber-900 sm:mb-5 sm:flex-nowrap sm:items-center sm:p-4">
      <MailWarning className="size-5 shrink-0 text-amber-600 sm:size-6" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-[13px] sm:text-sm">
        <p className="font-semibold">Emailingiz tasdiqlanmagan</p>
        <p className="break-words">{note || <><b>{user.email}</b> manziliga yuborilgan havolani bosing — hisobingiz xavfsizligi uchun.</>}</p>
      </div>
      <button type="button" className="btn btn-sm btn-outline w-full shrink-0 sm:w-auto" onClick={resend} disabled={busy || wait > 0}>
        {busy ? <Spinner className="size-4" /> : <Send className="size-4" />} {wait > 0 ? `Qayta yuborish (${wait})` : 'Xatni qayta yuborish'}
      </button>
    </div>
  );
}
