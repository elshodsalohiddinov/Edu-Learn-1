// To'garaklar moduli uchun validatsiya (Zod). Server har doim qayta tekshiradi — frontendga ishonilmaydi.
const { z, id, pagination } = require('./common');

// Boshqaruv belgilari olib tashlanadi, bo'sh joylar qisqartiriladi; HTML hech qachon HTML sifatida chiqmaydi
// eslint-disable-next-line no-control-regex
const strip = (s) => s.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s{2,}/g, ' ').trim();
const clean = (min, max, label) => z.string({ message: `${label}ni kiriting` })
  .transform(strip)
  // Har bir maydon uchun bitta, eng aniq xabar
  .superRefine((v, ctx) => {
    if (!v) ctx.addIssue({ code: 'custom', message: `${label}ni kiriting` });
    else if (v.length < min) ctx.addIssue({ code: 'custom', message: `${label} kamida ${min} ta harf` });
    else if (v.length > max) ctx.addIssue({ code: 'custom', message: `${label} ko'pi bilan ${max} ta belgi` });
  });
const optClean = (max, label) => z.union([z.literal(''), z.null(), z.string()]).optional()
  .transform((v) => (v ? strip(v) : null))
  .pipe(z.string().max(max, { message: `${label} ko'pi bilan ${max} ta belgi` }).nullable());

// Ism/familiya: harflar (lotin, kirill, o'zbekcha o' g' ʻ), bo'sh joy, defis, apostrof
const NAME_RE = /^[\p{L}][\p{L}\p{M}'ʻʼ‘’`\- ]*$/u;
const personName = (label) => clean(2, 80, label).refine((v) => !v || v.length < 2 || NAME_RE.test(v), { message: `${label}da faqat harflar bo'lsin` });

// Telefon: "+998 90 123 45 67", "90 123 45 67", "998901234567" -> +998901234567.
// Chet el raqami: + bilan boshlanadigan xalqaro E.164 (8–15 raqam).
function normalizePhone(raw) {
  const s = String(raw || '').trim();
  const digits = s.replace(/\D/g, '');
  if (/^998\d{9}$/.test(digits)) return `+${digits}`;
  if (/^\d{9}$/.test(digits) && !s.startsWith('+')) return `+998${digits}`;
  if (s.startsWith('+') && /^[1-9]\d{7,14}$/.test(digits) && !digits.startsWith('998')) return `+${digits}`;
  return null;
}
const phone = z.string({ message: 'Telefon raqamini kiriting' })
  .transform((v, ctx) => {
    const n = normalizePhone(v);
    if (!n) ctx.addIssue({ code: 'custom', message: "Telefon raqami noto'g'ri (masalan: +998 90 123 45 67)" });
    return n || '';
  });

const applicationBody = z.object({
  firstName: personName('Ism'),
  lastName: personName('Familiya'),
  phone,
  email: z.union([z.literal(''), z.null(), z.string().trim().toLowerCase().email({ message: "Email noto'g'ri" }).max(120)]).optional()
    .transform((v) => v || null),
  ageGroup: optClean(40, 'Yosh guruhi'),
  note: optClean(500, 'Izoh'),
  consent: z.literal(true, { message: 'Rozilikni tasdiqlang' }),
  // Honeypot: odamga ko'rinmaydigan maydon. To'ldirilgan bo'lsa — bot (controller jimgina rad etadi)
  website: z.string().max(200).optional(),
});

