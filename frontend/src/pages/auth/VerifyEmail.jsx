// /verify-email?token=... — xatdagi havola shu sahifani ochadi.
// Token darhol manzil satridan olib tashlanadi (tarix va "Referer" orqali sizib chiqmasin), so'ng serverga yuboriladi.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CheckCircle2, MailWarning } from 'lucide-react';
import Logo from '../../components/Logo';
import { Spinner } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { useTitle } from '../../hooks/useFetch';
import { emailApi } from '../../services/ultraApi';

export default function VerifyEmail() {
  useTitle('Emailni tasdiqlash');
  const [params] = useSearchParams();
  const { user, refresh, homePath } = useAuth();
  const [token] = useState(() => params.get('token') || '');
  const [state, setState] = useState(/^[a-f0-9]{64}$/.test(token) ? 'loading' : 'error');
  const [message, setMessage] = useState("Havola noto'g'ri yoki buzilgan.");
  const sent = useRef(false);

  useEffect(() => {
    window.history.replaceState(null, '', '/verify-email');
    if (state !== 'loading' || sent.current) return;
    sent.current = true; // StrictMode'da ikki marta yuborilmasin (token bir martalik)
    emailApi.verify(token)
      .then(() => { setState('ok'); refresh(); })
      .catch((e) => { setState('error'); setMessage(e.message); });
  }, [state, token, refresh]);

  return (
    <div className="grid min-h-dvh place-items-center bg-canvas p-4">
      <div className="card w-full max-w-md p-6 text-center sm:p-8">
        <div className="mb-6 flex justify-center"><Logo /></div>
        {state === 'loading' && (
          <div role="status" className="grid place-items-center gap-3 py-6"><Spinner className="size-8" /><p className="text-muted">Tekshirilmoqda...</p></div>
        )}
        {state === 'ok' && (
          <div role="status">
            <CheckCircle2 className="mx-auto size-14 text-emerald-500" aria-hidden="true" />
            <h1 className="mt-3 text-2xl font-bold">Email tasdiqlandi</h1>
            <p className="mt-2 text-muted">Rahmat! Endi barcha imkoniyatlardan, jumladan dars ostida savol berishdan foydalana olasiz.</p>
            <Link to={user ? homePath : '/login'} className="btn btn-primary mt-6 w-full">{user ? 'Panelga o\'tish' : 'Kirish'}</Link>
          </div>
        )}
        {state === 'error' && (
          <div role="alert">
            <MailWarning className="mx-auto size-14 text-amber-500" aria-hidden="true" />
            <h1 className="mt-3 text-2xl font-bold">Tasdiqlab bo'lmadi</h1>
            <p className="mt-2 text-muted">{message}</p>
            <p className="mt-2 text-sm text-muted">Hisobingizga kiring va yuqoridagi ogohlantirishdagi «Xatni qayta yuborish» tugmasini bosing.</p>
            <Link to={user ? homePath : '/login'} className="btn btn-primary mt-6 w-full">{user ? 'Panelga o\'tish' : 'Kirish'}</Link>
          </div>
        )}
      </div>
    </div>
  );
}
