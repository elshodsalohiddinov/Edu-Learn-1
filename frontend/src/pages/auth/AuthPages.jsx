// Kirish, ro'yxatdan o'tish, parolni tiklash va administrator kirish sahifalari.
// Rol tanlash YO'Q: login'dan keyin server bazadagi rolni qaytaradi va shunga qarab panel ochiladi.
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { ArrowLeft, BarChart3, BookOpen, KeyRound, LogIn, MailCheck, MonitorPlay, Presentation, ShieldCheck, UserPlus } from 'lucide-react';
import Logo, { LogoMark } from '../../components/Logo';
import { PasswordField, TextField, applyServerErrors } from '../../components/FormField';
import { HOME_BY_ROLE, useAuth } from '../../contexts/AuthContext';
import { authApi, googleUrl } from '../../services/authApi';
import { useTitle } from '../../hooks/useFetch';

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-indigo-800 via-indigo-600 to-indigo-400 p-12 text-white lg:flex">
        <div className="absolute -bottom-40 -right-40 size-[520px] rounded-full bg-white/10" aria-hidden="true" />
        <Logo light />
        <div className="relative">
          <h2 className="max-w-md text-4xl font-extrabold leading-tight">Bilim oling, ko'nikma rivojlantiring, karyerangizni birga quring!</h2>
          <ul className="mt-8 space-y-4">
            {[[BookOpen, 'Turli yo\'nalishlarda bepul kurslar'], [BarChart3, 'Har bir dars bo\'yicha progress kuzatuvi'], [MonitorPlay, 'Istalgan qurilmada o\'qish']].map(([Icon, t]) => (
              <li key={t} className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-lg bg-white/15"><Icon className="size-5" /></span>{t}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/70">© {new Date().getFullYear()} EduLearn</p>
      </aside>
      <main className="flex flex-col bg-surface px-5 py-8 sm:px-10">
        <div className="lg:hidden"><Logo /></div>
        <div className="m-auto w-full max-w-md py-10">
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="mb-7 mt-2 text-muted">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}

const Alert = ({ tone = 'error', children }) => (
  <div className={`mb-4 rounded-xl px-4 py-3 text-sm ${tone === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`} role="alert">{children}</div>
);

// Google qaytargan xato kodlari -> tushunarli matn
const GOOGLE_ERRORS = {
  link_required: 'Bu email bilan parolli akkaunt allaqachon bor. Avval email va parol bilan kiring, so\'ng Profil sahifasida Google\'ni ulang.',
  blocked: 'Akkauntingiz bloklangan. Administratorga murojaat qiling.',
  admin: 'Administrator Google orqali kira olmaydi — /admin sahifasidan foydalaning.',
  cancelled: 'Google orqali kirish bekor qilindi.',
  disabled: 'Google orqali kirish hozircha sozlanmagan.',
  google_disabled: 'Google orqali kirish hozircha sozlanmagan.',
};
const googleErrorText = (code) => (code ? GOOGLE_ERRORS[code] || 'Google orqali kirib bo\'lmadi. Qaytadan urinib ko\'ring.' : null);

// Backendda Google kalitlari sozlangan bo'lsagina tugma ko'rinadi (soxta tugma yo'q)
function useGoogleEnabled() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let alive = true;
    authApi.config().then((c) => alive && setEnabled(Boolean(c?.google))).catch(() => {});
    return () => { alive = false; };
  }, []);
  return enabled;
}

function GoogleButton({ label, returnTo }) {
  const enabled = useGoogleEnabled();
  if (!enabled) return null;
  return (
    <>
      <div className="my-5 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" /> yoki <span className="h-px flex-1 bg-line" /></div>
      <a href={googleUrl({ returnTo })} className="btn btn-outline btn-lg w-full">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
          <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12Z" />
        </svg>
        {label}
      </a>
    </>
  );
}

// Login'dan keyin qayerga borish: avval so'ralgan sahifa (agar shu rolga tegishli bo'lsa), aks holda rol paneli
function targetAfterLogin(user, from) {
  const home = HOME_BY_ROLE[user.role];
  if (!from || ['/login', '/register', '/admin/login', '/teacher/login'].includes(from)) return home;
  const area = from.split('/')[1];
  const roleArea = { student: 'STUDENT', teacher: 'TEACHER', admin: 'SUPER_ADMIN' }[area];
  if (roleArea && roleArea !== user.role) return home;
  return from;
}

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email kiriting').email('Email noto\'g\'ri formatda'),
  password: z.string().min(1, 'Parolni kiriting'),
});

export function Login() {
  useTitle('Kirish');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const googleError = googleErrorText(params.get('google_error') || params.get('error'));
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values) => {
    try {
      const user = await login(values);
      toast.success(`Xush kelibsiz, ${user.firstName}!`);
      navigate(targetAfterLogin(user, location.state?.from), { replace: true });
    } catch (e) {
      applyServerErrors(e, setError);
      setError('root', { message: e.message });
    }
  };

  return (
    <AuthShell title="Xush kelibsiz!" subtitle="Email va parolingiz bilan kiring — panelingiz rolingizga qarab avtomatik ochiladi.">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        {googleError && !errors.root && <Alert>{googleError}</Alert>}
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <TextField label="Email" type="email" autoComplete="email" placeholder="siz@gmail.com" {...register('email')} error={errors.email?.message} />
        <PasswordField autoComplete="current-password" placeholder="••••••••" {...register('password')} error={errors.password?.message} />
        <div className="-mt-2 mb-4 text-right">
          <Link to="/forgot-password" className="text-sm font-semibold text-brand-700 hover:underline">Parolni unutdingizmi?</Link>
        </div>
        <button type="submit" className="btn btn-primary btn-lg w-full" disabled={isSubmitting}>
          <LogIn /> {isSubmitting ? 'Tekshirilmoqda...' : 'Kirish'}
        </button>
        <GoogleButton label="Google orqali kirish" returnTo={location.state?.from?.startsWith('/courses') ? location.state.from : undefined} />
        <p className="mt-6 text-center text-sm text-muted">
          Hisobingiz yo'qmi? <Link to="/register" state={location.state} className="font-semibold text-brand-700 hover:underline">Ro'yxatdan o'ting</Link>
        </p>
        <p className="mt-2 text-center text-sm text-muted">
          O'qituvchimisiz? <Link to="/teacher/login" className="font-semibold text-brand-700 hover:underline">O'qituvchilar paneliga kirish</Link>
        </p>
      </form>
    </AuthShell>
  );
}

const newPassword = z.string()
  .min(8, 'Parol kamida 8 ta belgi')
  .regex(/[A-Za-z]/, 'Parolda kamida bitta harf bo\'lsin')
  .regex(/\d/, 'Parolda kamida bitta raqam bo\'lsin');

const registerSchema = z
  .object({
    firstName: z.string().trim().min(2, 'Ism kamida 2 ta harf').max(60),
    lastName: z.string().trim().min(2, 'Familiya kamida 2 ta harf').max(60),
    email: z.string().trim().min(1, 'Email kiriting').email('Email noto\'g\'ri formatda'),
    password: newPassword,
    confirmPassword: z.string().min(1, 'Parolni tasdiqlang'),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Parollar mos kelmadi' });

export function Register() {
  useTitle('Ro\'yxatdan o\'tish');
  const { register: signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values) => {
    try {
      const { user, verification } = await signUp(values);
      toast.success(verification?.sent
        ? `Hisob yaratildi! ${user.email} manziliga tasdiqlash xati yuborildi.`
        : 'Hisob yaratildi! Xush kelibsiz.');
      // Kursga yozilmoqchi bo'lib kelgan bo'lsa — o'sha kursga qaytaramiz
      navigate(targetAfterLogin(user, location.state?.from), { replace: true });
    } catch (e) {
      applyServerErrors(e, setError);
      if (!e.errors?.length) setError('root', { message: e.message });
      toast.error(e.message);
    }
  };

  return (
    <AuthShell title="EduLearn'da akkaunt yarating" subtitle="Bir daqiqada akkaunt oching va o'qishni boshlang.">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <div className="grid gap-x-4 sm:grid-cols-2">
          <TextField label="Ism" autoComplete="given-name" {...register('firstName')} error={errors.firstName?.message} />
          <TextField label="Familiya" autoComplete="family-name" {...register('lastName')} error={errors.lastName?.message} />
        </div>
        <TextField label="Email" type="email" autoComplete="email" placeholder="siz@gmail.com" {...register('email')} error={errors.email?.message} />
        <PasswordField autoComplete="new-password" hint="Kamida 8 ta belgi, harf va raqam" {...register('password')} error={errors.password?.message} />
        <PasswordField label="Parolni tasdiqlang" autoComplete="new-password" {...register('confirmPassword')} error={errors.confirmPassword?.message} />
        <button type="submit" className="btn btn-primary btn-lg mt-1 w-full" disabled={isSubmitting}>
          <UserPlus /> {isSubmitting ? 'Yaratilmoqda...' : 'Akkaunt yaratish'}
        </button>
        <GoogleButton label="Google orqali ro'yxatdan o'tish" />
        <p className="mt-6 text-center text-sm text-muted">
          Akkauntingiz bormi? <Link to="/login" state={location.state} className="font-semibold text-brand-700 hover:underline">Kirish</Link>
        </p>
        <p className="mt-3 text-center text-xs text-muted">O'qituvchi bo'lmoqchimisiz? Akkaunt ochgach, Profil sahifasidan ariza yuboring.</p>
      </form>
    </AuthShell>
  );
}

// ---------- Parolni unutdim ----------
const forgotSchema = z.object({ email: z.string().trim().min(1, 'Email kiriting').email('Email noto\'g\'ri formatda') });

export function ForgotPassword() {
  useTitle('Parolni tiklash');
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(forgotSchema) });

  const onSubmit = async ({ email }) => {
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (e) {
      applyServerErrors(e, setError);
      setError('root', { message: e.message });
    }
  };

  return (
    <AuthShell title="Parolni tiklash" subtitle="Email manzilingizni kiriting — parolni yangilash havolasini yuboramiz.">
      {sent ? (
        <div>
          <Alert tone="success"><MailCheck className="mr-1 inline size-4" /> Agar bu email ro'yxatdan o'tgan bo'lsa, parolni tiklash havolasi yuborildi. Havola 30 daqiqa amal qiladi.</Alert>
          <Link to="/login" className="btn btn-outline w-full"><ArrowLeft /> Kirish sahifasiga qaytish</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          {errors.root && <Alert>{errors.root.message}</Alert>}
          <TextField label="Email" type="email" autoComplete="email" placeholder="siz@gmail.com" {...register('email')} error={errors.email?.message} />
          <button type="submit" className="btn btn-primary btn-lg w-full" disabled={isSubmitting}>
            <KeyRound /> {isSubmitting ? 'Yuborilmoqda...' : 'Havola yuborish'}
          </button>
          <p className="mt-6 text-center text-sm text-muted">
            Parol esingizga tushdimi? <Link to="/login" className="font-semibold text-brand-700 hover:underline">Kirish</Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}

// ---------- Yangi parol o'rnatish (havoladagi token bilan) ----------
const resetSchema = z
  .object({ password: newPassword, confirmPassword: z.string().min(1, 'Parolni tasdiqlang') })
  .refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Parollar mos kelmadi' });

export function ResetPassword() {
  useTitle('Yangi parol');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const validToken = /^[a-f0-9]{64}$/.test(token);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(resetSchema) });

  const onSubmit = async (values) => {
    try {
      await authApi.resetPassword({ token, ...values });
      toast.success('Parol yangilandi. Endi yangi parol bilan kiring.');
      navigate('/login', { replace: true });
    } catch (e) {
      applyServerErrors(e, setError);
      setError('root', { message: e.message });
    }
  };

  return (
    <AuthShell title="Yangi parol o'rnatish" subtitle="Yangi parolni kiriting va tasdiqlang.">
      {!validToken ? (
        <div>
          <Alert>Havola noto'g'ri yoki buzilgan. Parolni tiklashni qaytadan so'rang.</Alert>
          <Link to="/forgot-password" className="btn btn-primary w-full">Qaytadan so'rash</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          {errors.root && <Alert>{errors.root.message}</Alert>}
          <PasswordField label="Yangi parol" autoComplete="new-password" hint="Kamida 8 ta belgi, harf va raqam" {...register('password')} error={errors.password?.message} />
          <PasswordField label="Parolni tasdiqlang" autoComplete="new-password" {...register('confirmPassword')} error={errors.confirmPassword?.message} />
          <button type="submit" className="btn btn-primary btn-lg w-full" disabled={isSubmitting}>
            <KeyRound /> {isSubmitting ? 'Saqlanmoqda...' : 'Parolni saqlash'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

// ---------- /admin/login — "EduLearn Control Center" ----------
// Oddiy kirish sahifasidan ataylab farq qiladi: to'q fon, Google tugmasi yo'q, ro'yxatdan o'tish yo'q.
export function AdminLogin() {
  useTitle('EduLearn Control Center');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values) => {
    try {
      const user = await login(values, { admin: true });
      navigate(targetAfterLogin(user, location.state?.from), { replace: true });
    } catch (e) {
      applyServerErrors(e, setError);
      setError('root', { message: e.message });
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <LogoMark className="size-14" />
          <h1 className="mt-4 text-2xl font-bold text-white">EduLearn Control Center</h1>
          <p className="mt-1 text-sm text-slate-400">Faqat platforma administratorlari uchun</p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-8 [&_.label]:text-slate-200 [&_.input]:border-slate-700 [&_.input]:bg-slate-950 [&_.input]:text-white">
          {errors.root && <Alert>{errors.root.message}</Alert>}
          <TextField label="Administrator email" type="email" autoComplete="username" {...register('email')} error={errors.email?.message} />
          <PasswordField autoComplete="current-password" {...register('password')} error={errors.password?.message} />
          <button type="submit" className="btn btn-primary btn-lg mt-2 w-full" disabled={isSubmitting}>
            <ShieldCheck /> {isSubmitting ? 'Tekshirilmoqda...' : 'Boshqaruv paneliga kirish'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-500">
          O'qituvchimisiz? <Link to="/teacher/login" className="font-semibold text-brand-300 hover:underline">O'qituvchilar kirishi</Link>
          {' · '}Talabamisiz? <Link to="/login" className="font-semibold text-brand-300 hover:underline">Oddiy kirish</Link>
        </p>
      </div>
    </div>
  );
}

// ---------- /teacher/login — "O'qituvchilar paneli" ----------
// Faqat TEACHER kiradi (server /auth/teacher/login). Ko'rinishi o'qituvchi paneliga mos — och indigo.
// O'qituvchi bo'lish uchun ariza talaba akkauntidan yuboriladi, shuning uchun bu yerda ro'yxatdan o'tish yo'q.
export function TeacherLogin() {
  useTitle("O'qituvchilar paneli — kirish");
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values) => {
    try {
      const user = await login(values, { teacher: true });
      navigate(targetAfterLogin(user, location.state?.from), { replace: true });
    } catch (e) {
      applyServerErrors(e, setError);
      setError('root', { message: e.message });
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-violet-100 px-4 py-10 dark:from-[#0b1020] dark:via-[#10163a] dark:to-[#1a1240]">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <LogoMark className="size-14" />
          <h1 className="mt-4 text-2xl font-bold">O'qituvchilar paneli</h1>
          <p className="mt-1 text-sm text-muted">Kurslar, darslar, testlar va to'garak arizalarini boshqarish</p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="card p-6 shadow-pop sm:p-8">
          {errors.root && <Alert>{errors.root.message}</Alert>}
          <TextField label="O'qituvchi email" type="email" autoComplete="username" inputMode="email" {...register('email')} error={errors.email?.message} />
          <PasswordField autoComplete="current-password" {...register('password')} error={errors.password?.message} />
          <button type="submit" className="btn btn-primary btn-lg mt-2 w-full" disabled={isSubmitting}>
            <Presentation /> {isSubmitting ? 'Tekshirilmoqda...' : "O'qituvchi paneliga kirish"}
          </button>
          <Link to="/forgot-password" className="mt-4 block text-center text-sm font-semibold text-brand-700 hover:underline">Parolni unutdingizmi?</Link>
        </form>
        <div className="mt-6 grid gap-1.5 text-center text-sm text-muted">
          <p>O'qituvchi bo'lmoqchimisiz? Talaba sifatida kiring va <b>Profil</b> sahifasidan "O'qituvchi bo'lish uchun ariza" yuboring.</p>
          <p><Link to="/login" className="font-semibold text-brand-700 hover:underline">Oddiy kirish sahifasi</Link> · <Link to="/" className="font-semibold text-brand-700 hover:underline">Bosh sahifa</Link></p>
        </div>
      </div>
    </div>
  );
}
