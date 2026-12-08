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

