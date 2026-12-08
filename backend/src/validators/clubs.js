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

const MODES = ['ONLINE', 'OFFLINE', 'HYBRID'];
const STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];
const APP_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];

const clubsQuery = z.object({
  search: z.string().trim().max(100).optional(),
  mode: z.enum(MODES, { message: "Format noto'g'ri" }).optional(),
  category: z.string().trim().max(80).optional(),
  open: z.enum(['1', 'true']).optional(),
  ...pagination,
});

const slugParam = z.object({ slug: z.string().trim().min(1).max(140).regex(/^[a-z0-9-]+$/, { message: "Manzil noto'g'ri" }) });
const idParam = z.object({ id });

const optInt = (min, max, label) => z.union([z.literal(''), z.null(), z.coerce.number().int({ message: `${label} butun son bo'lsin` }).min(min, { message: `${label} kamida ${min}` }).max(max, { message: `${label} ko'pi bilan ${max}` })])
  .optional().transform((v) => (v === '' || v === undefined ? null : v));

const clubFields = {
  title: clean(3, 120, 'Nomi'),
  shortDescription: clean(10, 220, 'Qisqa tavsif'),
  description: z.string({ message: 'Tavsifni kiriting' }).trim().min(20, { message: 'Tavsif kamida 20 ta belgi' }).max(5000, { message: "Tavsif ko'pi bilan 5000 ta belgi" }),
  categoryId: z.union([z.literal(''), z.null(), id]).optional().transform((v) => v || null),
  teacherId: z.union([z.literal(''), z.null(), id]).optional().transform((v) => v || null),
  coverUrl: z.union([z.literal(''), z.null(), z.url({ protocol: /^https$/, message: "Rasm havolasi https:// bilan boshlansin" }).max(500)]).optional().transform((v) => v || null),
  mode: z.enum(MODES, { message: "Format noto'g'ri" }),
  locationText: optClean(200, 'Manzil'),
  scheduleText: optClean(200, 'Jadval'),
  minAge: optInt(3, 99, 'Minimal yosh'),
  maxAge: optInt(3, 99, 'Maksimal yosh'),
  capacity: optInt(1, 1000, "Joylar soni"),
  status: z.enum(STATUSES, { message: "Holat noto'g'ri" }),
  enrollmentOpen: z.boolean(),
};
const ageOrder = (d) => d.minAge == null || d.maxAge == null || d.minAge <= d.maxAge;
const clubCreate = z.object(clubFields).refine(ageOrder, { message: "Minimal yosh maksimaldan katta bo'lmasin", path: ['maxAge'] });
const clubUpdate = z.object(clubFields).partial().refine(ageOrder, { message: "Minimal yosh maksimaldan katta bo'lmasin", path: ['maxAge'] });
// O'qituvchi o'z to'garagida faqat mazmun va jadvalni o'zgartiradi (nashr, rahbar, joylar — admin ishi)
const teacherClubUpdate = z.object({
  shortDescription: clubFields.shortDescription, description: clubFields.description,
  locationText: clubFields.locationText, scheduleText: clubFields.scheduleText,
}).partial();

const decisionBody = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'CANCELLED'], { message: "Holat noto'g'ri" }),
  note: optClean(300, 'Izoh'),
});

const applicationsQuery = z.object({
  status: z.enum(APP_STATUSES, { message: "Holat noto'g'ri" }).optional(),
  clubId: id.optional(),
  search: z.string().trim().max(80).optional(),
  ...pagination,
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const adminClubsQuery = z.object({
  status: z.enum(STATUSES).optional(),
  search: z.string().trim().max(100).optional(),
  ...pagination,
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

module.exports = {
  normalizePhone, applicationBody, clubsQuery, slugParam, idParam, clubCreate, clubUpdate, teacherClubUpdate,
  decisionBody, applicationsQuery, adminClubsQuery,
};
