// Har bir endpoint uchun kiruvchi ma'lumot sxemalari (validatsiya qoidalari).
const { z, id, pagination, text, optionalUrl, email, password } = require('./common');
const { parseVideoUrl } = require('../utils/video');

const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
const STATUSES = ['DRAFT', 'PENDING', 'PUBLISHED', 'ARCHIVED'];

// ---------- Auth ----------
// DIQQAT: bu yerda `role` maydoni YO'Q. Zod noma'lum maydonlarni olib tashlaydi,
// shuning uchun { role: "SUPER_ADMIN" } yuborilsa ham u e'tiborga olinmaydi.
const register = z
  .object({
    firstName: text(2, 60, 'Ism'),
    lastName: text(2, 60, 'Familiya'),
    email,
    password,
    confirmPassword: z.string({ message: 'Parolni tasdiqlang' }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Parollar mos kelmadi',
  });

const login = z.object({
  email: z.string({ message: 'Email majburiy' }).trim().toLowerCase().min(1, { message: 'Email majburiy' }),
  password: z.string({ message: 'Parol majburiy' }).min(1, { message: 'Parol majburiy' }),
});

// ---------- Parolni tiklash ----------
const forgotPassword = z.object({ email });
const resetPassword = z
  .object({
    token: z.string({ message: 'Havola noto\'g\'ri' }).trim().regex(/^[a-f0-9]{64}$/, { message: 'Havola noto\'g\'ri yoki buzilgan' }),
    password,
    confirmPassword: z.string({ message: 'Parolni tasdiqlang' }),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Parollar mos kelmadi' });

// ---------- Google ----------
// mode=link — kirgan foydalanuvchi o'z akkauntiga Google'ni ulaydi (profil sahifasidan)
const googleStart = z.object({
  mode: z.enum(['login', 'link']).default('login'),
  returnTo: z.string().max(200).optional(),
});

// ---------- Profil ----------
const updateMe = z.object({
  firstName: text(2, 60, 'Ism').optional(),
  lastName: text(2, 60, 'Familiya').optional(),
  bio: z.string().trim().max(300, { message: 'Ko\'pi bilan 300 ta belgi' }).optional(),
  avatarUrl: optionalUrl,
});

const changePassword = z
  .object({
    currentPassword: z.string({ message: 'Joriy parolni kiriting' }).min(1, { message: 'Joriy parolni kiriting' }),
    newPassword: password,
    confirmPassword: z.string({ message: 'Parolni tasdiqlang' }),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { path: ['confirmPassword'], message: 'Parollar mos kelmadi' });

// ---------- Kategoriyalar ----------
const category = z.object({ name: text(2, 60, 'Nomi') });

// ---------- Kurslar ----------
const courseQuery = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(), // kategoriya slug yoki id
  level: z.enum(LEVELS, { message: 'Daraja noto\'g\'ri' }).optional(),
  teacher: id.optional(),
  // "true" -> faqat videodarsli kurslar
  hasVideo: z.enum(['true', 'false'], { message: 'true yoki false' }).optional().transform((v) => v === 'true'),
  sort: z.enum(['newest', 'oldest', 'popular', 'title'], { message: 'Saralash turi noto\'g\'ri' }).default('newest'),
  ...pagination,
});

// O'qituvchi faqat "qoralama" (DRAFT) yoki "nashr" (PUBLISHED) ni tanlaydi.
// ARCHIVED (yashirish) — faqat admin uchun (/admin/courses/:id/status).
const TEACHER_STATUSES = ['DRAFT', 'PUBLISHED'];

const courseCreate = z.object({
  title: text(3, 150, 'Kurs nomi'),
  shortDescription: text(10, 200, 'Qisqa tavsif'),
  description: text(10, 5000, 'To\'liq tavsif'),
  categoryId: z.coerce.number({ message: 'Kategoriyani tanlang' }).int().positive({ message: 'Kategoriyani tanlang' }),
  level: z.enum(LEVELS, { message: 'Darajani tanlang' }).default('BEGINNER'),
  thumbnailUrl: optionalUrl,
  status: z.enum(TEACHER_STATUSES, { message: 'Holat: qoralama yoki nashr' }).default('DRAFT'),
});

const courseUpdate = courseCreate.partial().extend({
  status: z.enum(TEACHER_STATUSES, { message: 'Holat: qoralama yoki nashr' }).optional(),
});

const courseIdOrSlug = z.object({ idOrSlug: z.string().trim().min(1).max(100) });
const courseIdParam = z.object({ courseId: id });

// ---------- Darslar ----------
// Video havolasi: faqat YouTube (watch, youtu.be, shorts, embed) yoki Vimeo. Bo'sh — videosiz dars.
const videoUrl = z
  .union([
    z.literal(''),
    z.null(),
    z.string().trim().max(500).refine((v) => parseVideoUrl(v) !== null, {
      message: 'Faqat YouTube yoki Vimeo havolasi qabul qilinadi (masalan: https://youtu.be/dQw4w9WgXcQ)',
    }),
  ])
  .optional();

const minutes = z.coerce.number().int().min(1, { message: 'Kamida 1 daqiqa' }).max(600, { message: 'Ko\'pi bilan 600 daqiqa' });

// Yangilashda standart qiymatlar qo'llanmasligi uchun maydonlar alohida: aks holda
// PATCH { title } yuborilganda isPublished/isPreview jimgina standart qiymatga qaytib qolardi.
// Video tili (atributsiya uchun): en, ru, uz va h.k.
const videoLanguage = z.union([z.literal(''), z.null(), z.enum(['uz', 'ru', 'en', 'tr', 'other'], { message: "Video tili noto'g'ri" })]);
const lessonFields = {
  title: text(3, 150, 'Dars nomi'),
  videoTitle: z.union([z.null(), z.string().trim().max(200)]),
  videoAuthor: z.union([z.null(), z.string().trim().max(120)]),
  videoLanguage,
  content: z.string({ message: 'Dars matni majburiy' }).trim().min(1, { message: 'Dars matni bo\'sh bo\'lmasligi kerak' }).max(50000),
  videoUrl,
  durationMinutes: minutes,
  orderIndex: z.coerce.number().int().min(1).max(1000),
  isPreview: z.boolean({ message: 'true yoki false' }),
  isPublished: z.boolean({ message: 'true yoki false' }),
};
const lessonCreate = z.object({
  ...lessonFields,
  videoTitle: lessonFields.videoTitle.optional(),
  videoAuthor: lessonFields.videoAuthor.optional(),
  videoLanguage: videoLanguage.optional(),
  durationMinutes: minutes.default(10),
  orderIndex: lessonFields.orderIndex.optional(),
  isPreview: lessonFields.isPreview.default(false),
  isPublished: lessonFields.isPublished.default(true),
});
const lessonUpdate = z.object(lessonFields).partial();
const videoPreviewQuery = z.object({ url: z.string({ message: 'Havola majburiy' }).trim().min(1, { message: 'Havola majburiy' }).max(500) });
const videoSearchQuery = z.object({
  q: z.string({ message: "Qidiruv so'zi majburiy" }).trim().min(2, { message: 'Kamida 2 ta belgi' }).max(100),
  pageToken: z.string().trim().max(100).regex(/^[A-Za-z0-9_-]*$/).optional(),
  language: z.enum(['uz', 'ru', 'en']).optional(),
});
const lessonIdParam = z.object({ lessonId: id });

const lessonOrder = z.object({ lessonIds: z.array(id, { message: "lessonIds massiv bo'lishi kerak" }).min(1) });
const pageQuery = z.object({ ...pagination });

// Sevimlilar ro'yxati: sahifalash va saralash
const favoriteQuery = z.object({
  sort: z.enum(['newest', 'oldest', 'title'], { message: 'Saralash turi noto\'g\'ri' }).default('newest'),
  ...pagination,
});

const progress = z.object({ completed: z.boolean({ message: 'completed true yoki false bo\'lishi kerak' }) });

// ---------- Admin ----------
const userQuery = z.object({
  search: z.string().trim().max(100).optional(),
  role: z.enum(['STUDENT', 'TEACHER', 'SUPER_ADMIN']).optional(),
  status: z.enum(['active', 'blocked']).optional(),
  provider: z.enum(['PASSWORD', 'GOOGLE']).optional(),
  ...pagination,
});
const AUDIT_ACTIONS = ['ROLE_CHANGE', 'STATUS_CHANGE', 'TEACHER_REQUEST_APPROVED', 'TEACHER_REQUEST_REJECTED'];
const auditQuery = z.object({
  action: z.enum(AUDIT_ACTIONS, { message: 'Amal turi noto\'g\'ri' }).optional(),
  targetUserId: id.optional(),
  ...pagination,
});
// SUPER_ADMIN rolini API orqali berib bo'lmaydi — faqat seed/CLI orqali (xavfsizlik siyosati)
const roleUpdate = z.object({ role: z.enum(['STUDENT', 'TEACHER'], { message: 'Rol STUDENT yoki TEACHER bo\'lishi kerak' }) });
const statusUpdate = z.object({ isActive: z.boolean({ message: 'isActive true yoki false bo\'lishi kerak' }) });

const adminCourseQuery = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(STATUSES).optional(),
  ...pagination,
});
const courseStatus = z.object({ status: z.enum(STATUSES, { message: 'Holat noto\'g\'ri' }) });

// ---------- O'qituvchi bo'lish arizasi ----------
const teacherRequest = z.object({
  expertise: text(3, 100, 'Mutaxassislik'),
  experience: text(20, 2000, 'Tajriba haqida'),
});
const requestQuery = z.object({ status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(), ...pagination });
const requestDecision = z.object({ status: z.enum(['APPROVED', 'REJECTED'], { message: 'APPROVED yoki REJECTED' }) });

// ---------- Bog'lanish ----------
const contact = z.object({
  name: text(2, 80, 'Ism'),
  email,
  subject: z.string().trim().max(150).optional(),
  message: text(10, 3000, 'Xabar'),
});

module.exports = {
  LEVELS, STATUSES,
  register, login, updateMe, changePassword, forgotPassword, resetPassword, googleStart,
  auditQuery, AUDIT_ACTIONS,
  category,
  courseQuery, courseCreate, courseUpdate, courseIdOrSlug, courseIdParam,
  videoPreviewQuery, videoSearchQuery,
  lessonCreate, lessonUpdate, lessonIdParam, lessonOrder, progress, pageQuery, favoriteQuery,
  userQuery, roleUpdate, statusUpdate, adminCourseQuery, courseStatus,
  teacherRequest, requestQuery, requestDecision,
  contact,
};
