// "To'garakka yozilish" formasi: Ism, Familiya, Telefon (+998 niqobi), rozilik; ixtiyoriy email, yosh guruhi, izoh.
// Mijozda tekshiriladi, server Zod bilan qayta tekshiradi. Ikki marta bosish ikki ariza yaratmaydi
// (tugma o'chadi + server takrorni 409 bilan rad etadi). Muvaffaqiyat holati o'z-o'zidan yo'qolmaydi.
import { useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, ClipboardList, Send, Sparkles } from 'lucide-react';
import { TextField, applyServerErrors } from './FormField';
import { clubsApi } from '../services/clubsApi';
import { useAuth } from '../contexts/AuthContext';
import { isValidPhone, maskUzPhone } from '../utils/clubs';
import { openAiTutor } from './AiWidget';

const NAME_RE = /^[\p{L}][\p{L}\p{M}'ʻʼ‘’`\- ]*$/u;
const name = (label) => z.string().trim()
  .min(1, `${label}ni kiriting`)
  .min(2, `${label} kamida 2 ta harf`)
  .max(80, `${label} ko'pi bilan 80 ta belgi`)
  .regex(NAME_RE, `${label}da faqat harflar bo'lsin`);

const schema = z.object({
  firstName: name('Ism'),
  lastName: name('Familiya'),
  phone: z.string().refine(isValidPhone, "Telefon raqami noto'g'ri (masalan: +998 90 123 45 67)"),
  email: z.union([z.literal(''), z.string().trim().email("Email noto'g'ri")]),
  ageGroup: z.string().max(40, "Ko'pi bilan 40 ta belgi"),
  note: z.string().max(500, "Izoh ko'pi bilan 500 ta belgi"),
  consent: z.literal(true, { message: 'Rozilikni tasdiqlang' }),
  website: z.string().optional(),
});

export default function ClubApplicationForm({ club, onDone }) {
  const { user } = useAuth();
  const [done, setDone] = useState(null);
  const [formError, setFormError] = useState('');
  const { register, handleSubmit, setValue, setError, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      firstName: user?.firstName || '', lastName: user?.lastName || '', phone: '+998 ', email: user?.email || '',
      ageGroup: '', note: '', consent: false, website: '',
    },
  });
  const askAge = club.minAge != null || club.maxAge != null;
  const note = watch('note') || '';

  const onSubmit = async (v) => {
    setFormError('');
    try {
      const r = await clubsApi.apply(club.id, {
        firstName: v.firstName, lastName: v.lastName, phone: v.phone, email: v.email || null,
        ageGroup: v.ageGroup || null, note: v.note || null, consent: true, website: v.website || '',
      });
      setDone(r);
      onDone?.(r);
    } catch (e) {
      applyServerErrors(e, setError);
      setFormError(e.errors?.length ? "Maydonlarni tekshiring" : e.message);
    }
  };

  if (done) {
    return (
      <div className="text-center" role="status" aria-live="polite">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 className="size-8" aria-hidden="true" /></span>
        <h3 className="mt-3 text-lg font-bold">Arizangiz qabul qilindi</h3>
        <p className="mt-1 text-sm text-muted">{done.club.title}</p>
        <dl className="mx-auto mt-4 grid max-w-xs gap-2 rounded-2xl bg-canvas p-4 text-left text-sm">
          <div className="flex justify-between gap-3"><dt className="text-muted">Ariza raqami</dt><dd className="font-mono font-bold">{done.code}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted">Holati</dt><dd className="font-semibold text-amber-700">Ko'rib chiqilmoqda</dd></div>
        </dl>
        <p className="mx-auto mt-4 max-w-sm text-sm text-ink/80">
          To'garak rahbari yoki administrator arizani ko'rib chiqib, ko'rsatgan telefon raqamingiz orqali bog'lanadi.
          {user ? " Holatni «Arizalarim» bo'limida kuzatishingiz mumkin." : ' Ariza raqamini saqlab qo\'ying.'}
        </p>
        <div className="mt-5 grid gap-2 sm:flex sm:justify-center">
          {user?.role === 'STUDENT' && <Link to="/student/club-applications" className="btn btn-primary"><ClipboardList /> Arizalarim</Link>}
          <Link to="/clubs" className="btn btn-outline">Boshqa to'garaklar</Link>
        </div>
      </div>
    );
  }

  const phoneReg = register('phone');
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate aria-describedby="club-form-note">
      {/* Honeypot: odam ko'rmaydi, botlar to'ldiradi */}
      <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
        <label>Veb-sayt<input tabIndex={-1} autoComplete="off" {...register('website')} /></label>
      </div>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <TextField label="Ism" autoComplete="given-name" {...register('firstName')} error={errors.firstName?.message} />
        <TextField label="Familiya" autoComplete="family-name" {...register('lastName')} error={errors.lastName?.message} />
      </div>
      <TextField
        label="Telefon raqami"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="+998 90 123 45 67"
        hint="Siz bilan bog'lanish uchun"
        {...phoneReg}
        // Fokusda kursor oxiriga — "+998 " prefiksidan keyin yozilsin
        onFocus={(e) => { const el = e.currentTarget; requestAnimationFrame(() => { const n = el.value.length; try { el.setSelectionRange(n, n); } catch { /* */ } }); }}
        onChange={(e) => { setValue('phone', maskUzPhone(e.target.value), { shouldValidate: Boolean(errors.phone) }); }}
        error={errors.phone?.message}
      />
      <TextField label="Email (ixtiyoriy)" type="email" autoComplete="email" inputMode="email" {...register('email')} error={errors.email?.message} />
      {askAge && (
        <TextField label={`Yoshi yoki sinfi (to'garak: ${club.minAge ?? '?'}–${club.maxAge ?? '?'} yosh)`} placeholder="Masalan: 12 yosh yoki 6-sinf" {...register('ageGroup')} error={errors.ageGroup?.message} />
      )}
      <TextField as="textarea" label="Izoh (ixtiyoriy)" rows={3} maxLength={500} placeholder="Masalan: qulay vaqt yoki savolingiz" hint={`${note.length}/500`} {...register('note')} error={errors.note?.message} />

      <label className="mb-1 flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line p-3 text-sm has-[:checked]:border-brand-400 has-[:checked]:bg-brand-50/50">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-brand-600" aria-invalid={errors.consent ? 'true' : 'false'} {...register('consent')} />
        <span>Ma'lumotlarim arizani ko'rib chiqish uchun ishlatilishiga roziman. <Link to="/privacy" target="_blank" className="font-semibold text-brand-700 underline underline-offset-2">Maxfiylik siyosati</Link></span>
      </label>
      {errors.consent && <p className="field-error" role="alert">{errors.consent.message}</p>}

      {formError && <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700" role="alert">{formError}</p>}
      <button type="submit" className="btn btn-primary btn-lg mt-4 w-full" disabled={isSubmitting}>
        <Send /> {isSubmitting ? 'Yuborilmoqda...' : 'Ariza yuborish'}
      </button>
      <p id="club-form-note" className="mt-3 text-center text-xs text-muted">Ma'lumotlaringiz faqat arizangizni ko'rib chiqish uchun ishlatiladi. Akkaunt ochish shart emas.</p>
      <button type="button" className="btn btn-ghost btn-sm mx-auto mt-2 flex" onClick={() => openAiTutor({ message: "To'garakka ariza formasini qanday to'ldiraman? Maydonlarni tushuntiring." })}>
        <Sparkles className="size-4" /> Ariza to'ldirishga yordam (AI ustoz)
      </button>
    </form>
  );
}
