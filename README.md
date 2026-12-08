# EduLearn — kurslarga yozilish platformasi

"Web texnologiyalar" fanidan semestr yakuniy jamoaviy loyihasi (mavzu №3).

EduLearn — onlayn kurslar platformasi:

- **mehmon** kurslar katalogini ko'radi, qidiradi va filtrlaydi;
- **talaba** ro'yxatdan o'tadi, kursga yoziladi, darslarni o'qiydi va progressini kuzatadi;
- **o'qituvchi** kurs va darslar yaratadi, o'z talabalarining natijalarini ko'radi;
- **super admin** foydalanuvchilar va rollarni boshqaradi, kurslarni tasdiqlaydi, statistikani ko'radi;
- **to'garaklar** (ULTRA 6): jonli mashg'ulotlarga ism, familiya va telefon bilan ariza qoldirish; arizani to'garak rahbari yoki admin ko'rib chiqadi. Batafsil: [docs/clubs.md](docs/clubs.md).

**ULTRA 5.0 imkoniyatlari:** tekshirilgan videodarslar, kengaytirilgan qidiruv, dars ostida savol-javob, dars materiallari, testlar va PDF sertifikat, baholar va sharhlar, sayt ichidagi bildirishnomalar, email tasdiqlash, **EduLearn AI ustoz** — sayt bo'ylab o'ng pastki burchakdagi AI chat (Google Gemini yoki Anthropic Claude — kalitga qarab; savolga ustoz kabi javob beradi, sayt bazasidan kurs va darslarni topib havola beradi), real statistika grafiklari, yorug'/qorong'i mavzu. Batafsil: [docs/features-ultra5.md](docs/features-ultra5.md), API: [docs/api.md](docs/api.md), testlar: [docs/test-report.md](docs/test-report.md).

**Mobil moslashuv:** telefonda (320–639px) kurs va dars kartalari doim 2 ustunda, videopleer to'liq kenglikda; talaba uchun pastki menyu, jadvallar tor joyda kartaga aylanadi, modal oynalar telefonda pastdan chiqadi. 13 ekran o'lchamida tekshirilgan: [docs/mobile-responsive.md](docs/mobile-responsive.md).

Login sahifasida rol tanlash yo'q. Talaba va o'qituvchilar `/login` sahifasida email + parol yoki **Google** orqali kiradi, rol esa bazadagi `role` maydonidan olinadi. Administrator alohida **`/admin/login`** ("EduLearn Control Center") sahifasidan kiradi.

## Texnologiyalar

| Qism | Texnologiyalar |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, Axios, React Hook Form + Zod, Recharts, lucide-react, react-hot-toast |
| Backend | Node.js, Express 5, Prisma ORM 7, Zod, JWT (HttpOnly cookie), bcryptjs, helmet, cors, express-rate-limit |
| Ma'lumotlar bazasi | PostgreSQL. Lokalda `embedded-postgres` orqali ishlaydi, o'rnatish shart emas |
| Testlar | Vitest + Supertest (backend, 185 ta), Vitest + React Testing Library (frontend, 52 ta), e2e skript (36 ta tekshiruv) |
| ULTRA 5.0 | Google Gemini REST (`fetch`) yoki `@anthropic-ai/sdk` (AI ustoz), `pdfkit` + DejaVu shrifti (sertifikat PDF), `multer` (materiallar), YouTube/Vimeo oEmbed (video tekshiruvi) |

## Ishga tushirish

Talab: **Node.js 20+** (24 tavsiya etiladi). PostgreSQL'ni alohida o'rnatish shart emas.

```bash
git clone <repo-havolasi>
cd <repo-papkasi>
npm run setup      # paketlar + backend/.env + baza + migratsiya + test ma'lumotlari
npm run dev        # PostgreSQL + API (3000) + frontend (5173)
```

Brauzerda **http://localhost:5173** ni oching.

| Buyruq | Nima qiladi |
|---|---|
| `npm run setup` | Birinchi marta: barcha paketlarni o'rnatadi, `backend/.env` yaratadi, bazani tayyorlaydi |
| `npm run dev` | Ishlab chiqish rejimi: baza, API va frontend birga ishga tushadi, kod o'zgarsa avtomatik yangilanadi |
| `npm run prod` | Tayyor (build) versiya **o'sha manzilda** — **http://localhost:5173** (telefondan `http://<kompyuter-IP>:5173`): React build qilinadi, baza + API + `vite preview` ishga tushadi. Fayllar siqilgan (gzip) va telefonda keshlanadi — bosh sahifa ~230 KB, hotspotda ~1 s. **Telefon/hotspot uchun shu rejim.** `npm run dev` da kutubxonalar siqilmagan (~15 MB, hotspotda 7–8 s) — u faqat kod yozish uchun. Port band bo'lsa boshqa portga o'tmaydi (`strictPort`) |
| `npm run build && npm start` | Server (deploy) rejimi: hammasi bitta portda — **http://localhost:3000** |
| `npm test` | Backend va frontend testlari |
| `npm run test:e2e` | 3 rol (o'qituvchi → admin → talaba) integratsiyasi testi; `npm run dev` ishlab turishi kerak |
| `npm run db:seed --prefix backend` | Bazani tozalab, test ma'lumotlarini qaytadan yuklash |
| `npm run admin:create --prefix backend` | `.env` dagi `ADMIN_EMAIL` / `ADMIN_PASSWORD` bilan super admin yaratish (bazani tozalamaydi) |
| `npm run admin:create --prefix backend -- --reset-password` | Mavjud super admin parolini `.env` dagi yangi parolga almashtirish |
| `npm run accounts:setup --prefix backend` | `.env` dagi `ADMIN_*` va `TEACHER_*` bilan super admin va o'qituvchini yaratish/yangilash, barcha namuna kurs va to'garaklarni shu o'qituvchiga biriktirish (oldin zaxira nusxa oladi) |
| `npm run db:studio --prefix backend` | Prisma Studio — bazani brauzerda ko'rish |
| `npm run seed:demo-clubs --prefix backend` | Faqat development: 6 ta "Namuna" to'garak qo'shadi (bor bo'lsa takrorlamaydi) |

Kompyuterda o'zingizning PostgreSQL bo'lsa, `backend/.env` dagi `DATABASE_URL` ni o'zgartiring va `npm run dev --prefix backend` hamda `npm run dev --prefix frontend` ni alohida ishga tushiring.

> Windows'da PostgreSQL 16+ ning `initdb` dasturi ba'zi tizim tillarida yiqiladi (`pg_import_system_collations`). Shuning uchun lokal baza PostgreSQL 15 da ishlaydi. Prisma sxemasi 15+ ning barcha versiyalari bilan mos.

### Test hisoblari

Seed skripti quyidagi akkauntlarni yaratadi (seed productionda ishlamaydi).

| Rol | Email | Parol | Qayerdan kiradi |
|---|---|---|---|
| Super admin | `.env` dagi `ADMIN_EMAIL` (standart: admin@edulearn.uz) | `.env` dagi `ADMIN_PASSWORD` | `/admin/login` |
| O'qituvchi | sardor@edulearn.uz, dilnoza@edulearn.uz, malika@edulearn.uz | `.env` dagi `SEED_DEMO_PASSWORD` | `/login` |
| Talaba | talaba@edulearn.uz, nodira@edulearn.uz, jamshid@edulearn.uz, sevara@edulearn.uz | `.env` dagi `SEED_DEMO_PASSWORD` | `/login` |

- **Standart admin paroli yo'q.** `npm run setup` birinchi marta `backend/.env` ni yaratganda tasodifiy `ADMIN_PASSWORD` hosil qiladi — parolni o'sha fayldan ko'ring.
- Admin paroli kamida 12 belgi, harf va raqamdan iborat bo'lishi va `Admin12345` kabi oddiy parollar ro'yxatida bo'lmasligi kerak (`backend/src/services/adminAccount.js`).
- Parolni almashtirish: `backend/.env` da `ADMIN_PASSWORD` ni o'zgartiring va `npm run admin:create --prefix backend -- --reset-password` ni ishga tushiring.

### `.env` sozlamalari (backend/.env)

| O'zgaruvchi | Majburiy | Tavsif |
|---|:-:|---|
| `DATABASE_URL` | ✅ | PostgreSQL manzili |
| `JWT_SECRET` | ✅ | Token imzosi uchun maxfiy kalit (productionda kamida 32 belgi) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | seed / CLI uchun | Super admin akkaunti |
| `SEED_DEMO_PASSWORD` | seed uchun | Demo talaba va o'qituvchilar paroli |
| `APP_URL` | — | Frontend manzili; parolni tiklash havolasi shu bilan yasaladi (standart `http://localhost:5173`) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | — | Google orqali kirish. Uchalasi ham berilmasa Google tugmasi ko'rinmaydi |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | — | Email xatlari. Bo'sh bo'lsa development'da xat konsolga chiqadi, productionda yuborilmaydi |
| `AI_API_KEY`, `AI_PROVIDER`, `AI_MODEL`, `AI_FALLBACK_MODELS`, `AI_THINKING_LEVEL` | — | AI ustoz. Provayder kalitdan aniqlanadi: `sk-ant-...` — Anthropic Claude (`@anthropic-ai/sdk`), boshqa kalit — Google Gemini (aistudio.google.com, Node.js `fetch` orqali REST API). Standart model: `gemini-3.5-flash` / `claude-opus-5-5`. Gemini bepul tarifida har model ~5 so'rov/daqiqa — limit tugasa navbatdagi model ishlatiladi. Kalit bo'lmasa "hozircha sozlanmagan", noto'g'ri bo'lsa "API kaliti yaroqsiz" deb ko'rsatiladi — soxta javob berilmaydi. Model standarti `claude-opus-5-5` |
| `YOUTUBE_API_KEY` | — | O'qituvchi uchun YouTube'dan video qidirish (ixtiyoriy). Video havolasini tekshirish kalitsiz ishlaydi |
| `CORS_ORIGINS`, `COOKIE_SAMESITE`, `PORT`, `JWT_EXPIRES_IN` | — | Qo'shimcha sozlamalar (`.env.example` ga qarang) |

### Google OAuth sozlash

1. [Google Cloud Console](https://console.cloud.google.com/) → yangi loyiha → **APIs & Services → OAuth consent screen** (External, ilova nomi va email).
2. **Credentials → Create credentials → OAuth client ID → Web application**.
3. **Authorized redirect URIs** ga qo'shing:
   - lokal: `http://localhost:5173/api/v1/auth/google/callback` (Vite `/api` ni backendga proksi qiladi);
   - production: `https://<sizning-domeningiz>/api/v1/auth/google/callback`.
4. Olingan qiymatlarni `backend/.env` ga yozing:
   ```env
   GOOGLE_CLIENT_ID=....apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_REDIRECT_URI=http://localhost:5173/api/v1/auth/google/callback
   ```
5. Backendni qayta ishga tushiring — `/login` va `/register` sahifalarida "Google orqali kirish" tugmasi paydo bo'ladi.

Qoidalar:
- Bitta email = bitta akkaunt (email katta-kichik harfga qaramay UNIQUE).
- Google orqali birinchi marta kirgan foydalanuvchi **talaba** bo'lib ro'yxatdan o'tadi (parolsiz, `provider = GOOGLE`).
- Agar shu email bilan **parolli** akkaunt bo'lsa, Google **avtomatik ulanmaydi**: foydalanuvchi avval parol bilan kiradi va Profil sahifasidagi "Google akkauntni ulash" tugmasini bosadi. Faqat o'z emailiga mos Google akkaunt ulanadi.
- Administrator Google orqali kira olmaydi.

### Parolni tiklash

`/forgot-password` sahifasida email kiritiladi. Javob har doim bir xil (email bazada bor-yo'qligi oshkor qilinmaydi). Havola 30 daqiqa amal qiladi va bir marta ishlatiladi; bazada tokenning o'zi emas, SHA-256 hash'i saqlanadi.

> **Email xizmati hali ulanmagan.** Ishlab chiqish rejimida havola backend konsoliga chiqadi: `[parolni tiklash] talaba@edulearn.uz: http://localhost:5173/reset-password?token=...`. Productionda havola yuborilmaydi — email xizmati (SMTP) ulanishi kerak.

## Rollar va huquqlar (RBAC)

| Amal | Mehmon | Talaba | O'qituvchi | Super admin |
|---|:-:|:-:|:-:|:-:|
| Katalog, qidiruv, kurs sahifasi, o'qituvchilar | ✅ | ✅ | ✅ | ✅ |
| Ochiq (preview) darsni ko'rish | ✅ | ✅ | ✅ | ✅ |
| Ro'yxatdan o'tish (faqat STUDENT bo'ladi) | ✅ | — | — | — |
| Kursga yozilish / chiqish, dars tugatish, progress | — | ✅ | — | — |
| Yopiq dars matnini o'qish | — | yozilgan kursida | o'z kursida | ✅ |
| Kurs yaratish | — | — | ✅ | — |
| Kursni tahrirlash/o'chirish, dars qo'shish/tartiblash | — | — | faqat o'ziniki | ✅ |
| Kursni nashr qilish / qoralamaga qaytarish (kamida 1 dars bo'lsa) | — | — | faqat o'ziniki | ✅ |
| Kursni yashirish (ARCHIVED) | — | — | — | ✅ |
| O'qituvchi bo'lish uchun ariza yuborish | — | ✅ | — | — |
| Arizani qabul qilish / rad etish | — | — | — | ✅ |
| Kurs talabalari va ularning progressi | — | — | o'z kursida | ✅ |
| Kategoriyalar CRUD | — | — | — | ✅ |
| Foydalanuvchilar: rol berish, bloklash | — | — | — | ✅ |
| O'qituvchilar ro'yxati, amallar tarixi (audit log) | — | — | — | ✅ |
| Nashr qilinmagan (qoralama) darslarni ko'rish | — | — | o'z kursida | ✅ |
| To'garaklar katalogi, to'garakka ariza yuborish | ✅ | ✅ | — | — |
| O'z to'garak arizalarini ko'rish / bekor qilish | — | ✅ | — | — |
| To'garak arizasini qabul qilish / rad etish / bekor qilish | — | — | o'ziga biriktirilgan to'garakda | ✅ |
| To'garak tavsifi, jadvali, manzilini tahrirlash | — | — | o'ziga biriktirilgan to'garakda | ✅ |
| To'garak yaratish, rahbar biriktirish, nashr, joylar soni, arxivlash | — | — | — | ✅ |

- O'qituvchi rolini faqat super admin beradi. Har bir rol va holat o'zgarishi `admin_audit_logs` ga yoziladi (kim, kimni, qachon, eski → yangi qiymat).
- Super admin faqat seed yoki `npm run admin:create` orqali yaratiladi: API orqali `SUPER_ADMIN` rolini berib bo'lmaydi.
- Admin o'zini yoki boshqa super adminni bloklay olmaydi va rolini o'zgartira olmaydi — shuning uchun oxirgi faol super adminni bloklash ham imkonsiz. Foydalanuvchini o'chirish endpointi yo'q.
- Admin oddiy `/auth/login` orqali kira olmaydi (403) — faqat `/auth/admin/login`.
- O'qituvchilar uchun alohida kirish sahifasi: **`/teacher/login`** (`/auth/teacher/login`, faqat TEACHER; boshqa rolga umumiy "Email yoki parol noto'g'ri"). O'qituvchi oddiy `/login` orqali ham kira oladi. Kirmagan holda `/teacher/...` ochilsa — `/teacher/login` ga yo'naltiriladi.
- Loyiha egasining akkauntlari: `backend/.env` da `ADMIN_EMAIL`/`ADMIN_PASSWORD` va `TEACHER_EMAIL`/`TEACHER_PASSWORD`/`TEACHER_FIRST_NAME`/`TEACHER_LAST_NAME` ni to'ldiring, so'ng `npm run accounts:setup --prefix backend`. Akkaunt bor bo'lsa — roli to'g'rilanadi (audit yoziladi) va paroli `.env` dagiga almashadi; super adminni o'qituvchiga tushirib bo'lmaydi. Namuna to'garaklardagi "Namuna ..." jadval/manzil matnlari tozalanadi — haqiqiysini o'qituvchi "To'garaklarim" sahifasida kiritadi. Parolni o'zgartirsangiz — buyruqni qayta ishga tushiring.
- To'garak arizasini **to'garakka biriktirilgan o'qituvchi** (faqat o'z to'garaklari) yoki **super admin** (hammasi) tasdiqlaydi/rad etadi.

Barcha tekshiruvlar **backendda** (`requireRole` middleware va egalik tekshiruvi). Frontenddagi yashirilgan menyular faqat qulaylik uchun.

## Ma'lumotlar bazasi

```mermaid
erDiagram
  users ||--o{ courses : "o'qituvchi (teacherId)"
  categories ||--o{ courses : "categoryId"
  courses ||--o{ lessons : "courseId"
  users ||--o{ enrollments : "studentId"
  courses ||--o{ enrollments : "courseId"
  users ||--o{ lesson_progress : "studentId"
  lessons ||--o{ lesson_progress : "lessonId"
  users ||--o{ teacher_requests : "userId"
  users ||--o{ password_reset_tokens : "userId"
  users ||--o{ admin_audit_logs : "actorId / targetUserId"
  users ||--o{ clubs : "rahbar (teacherId)"
  clubs ||--o{ club_applications : "clubId"
  users ||--o{ club_applications : "userId (ixtiyoriy) / reviewedById"
```

| Jadval | Asosiy maydonlar | Cheklovlar |
|---|---|---|
| `users` | firstName, lastName, email, passwordHash (Google akkauntda NULL), role, provider (PASSWORD/GOOGLE), googleSub, emailVerified, lastLoginAt, bio, avatarUrl, isActive | `lower(email)` UNIQUE, googleSub UNIQUE |
| `categories` | name, slug | name, slug UNIQUE |
| `courses` | title, slug, shortDescription, description, thumbnailUrl, level, status, teacherId, categoryId | slug UNIQUE; o'qituvchi/kategoriya o'chishi RESTRICT |
| `lessons` | courseId, title, content, originalVideoUrl, videoProvider (YOUTUBE/VIMEO), videoId, durationMinutes, orderIndex, isPreview, isPublished | kurs o'chsa CASCADE |
| `enrollments` | studentId, courseId, enrolledAt | UNIQUE(studentId, courseId) |
| `lesson_progress` | studentId, lessonId, completedAt | UNIQUE(studentId, lessonId) |
| `contact_messages` | name, email, subject, message, isRead | — |
| `teacher_requests` | userId, expertise, experience, status, reviewedAt | foydalanuvchi o'chsa CASCADE |
| `password_reset_tokens` | userId, tokenHash, expiresAt, usedAt | tokenHash UNIQUE; foydalanuvchi o'chsa CASCADE |
| `admin_audit_logs` | actorId, targetUserId, action, oldValue, newValue, createdAt | RESTRICT (tarix o'chib ketmaydi) |
| `clubs` | slug, title, description, teacherId, mode, scheduleText, locationText, minAge, maxAge, capacity, status, enrollmentOpen, isDemo | slug UNIQUE; CHECK capacity > 0 va yosh oralig'i |
| `club_applications` | code, clubId, userId?, firstName, lastName, phone, email, ageGroup, note, consentAt, status, reviewedById, decisionNote | code UNIQUE; faol arizaga qisman UNIQUE (takror ariza yo'q) |

To'liq sxema: [backend/prisma/schema.prisma](backend/prisma/schema.prisma)

## REST API

ULTRA 5.0 endpointlarining to'liq ro'yxati: [docs/api.md](docs/api.md).

Prefiks: `/api/v1`. Autentifikatsiya **HttpOnly cookie** orqali ishlaydi: login javobida cookie o'rnatiladi va brauzer uni avtomatik yuboradi.

**Javob formati**
```json
{ "success": true, "data": { }, "meta": { "page": 1, "limit": 12, "total": 9, "totalPages": 1 } }
{ "success": false, "message": "Ma'lumotlar noto'g'ri", "errors": [{ "field": "email", "message": "Email noto'g'ri formatda" }] }
```

**Status kodlar:**
- `200` OK
- `201` yaratildi
- `204` o'chirildi
- `400` noto'g'ri JSON yoki ID
- `401` kirilmagan
- `403` ruxsat yo'q
- `404` topilmadi
- `409` takroriy yoki bog'liq ma'lumot bor
- `422` validatsiya xatosi
- `429` juda ko'p urinish
- `500` server xatosi

| Metod | Manzil | Kim | Tavsif |
|---|---|---|---|
| **Auth** ||||
| POST | `/auth/register` | mehmon | `{firstName, lastName, email, password, confirmPassword}` → 201, rol har doim STUDENT |
| POST | `/auth/login` | mehmon | `{email, password}` → cookie + `{user}`; super admin → 403 |
| POST | `/auth/admin/login` | mehmon | faqat SUPER_ADMIN; boshqa rol → 401 (umumiy xabar) |
| POST | `/auth/logout` | hamma | cookie o'chiriladi → 204 |
| GET | `/auth/me` | kirgan | joriy foydalanuvchi (`hasPassword`, `googleLinked` belgilari bilan) |
| GET | `/auth/config` | hamma | `{google: true\|false}` — Google tugmasini ko'rsatish uchun |
| POST | `/auth/forgot-password` | mehmon | `{email}` → har doim 200 |
| POST | `/auth/reset-password` | mehmon | `{token, password, confirmPassword}`; yaroqsiz/eskirgan token → 400 |
| GET | `/auth/google?mode=login\|link&returnTo=` | brauzer | Google sahifasiga 302 (state + nonce cookie'da) |
| GET | `/auth/google/callback` | Google | code → id_token tekshiruvi → cookie → panelga 302 |
| **Profil** ||||
| GET / PATCH | `/users/me` | kirgan | profil; `{firstName, lastName, bio, avatarUrl}` |
| PATCH | `/users/me/password` | kirgan | `{currentPassword, newPassword, confirmPassword}` |
| **Kategoriyalar (CRUD)** ||||
| GET | `/categories`, `/categories/:id` | hamma | ro'yxat (nashr qilingan kurslar soni bilan) |
| POST / PATCH / DELETE | `/categories`, `/categories/:id` | admin | kursi bor kategoriyani o'chirish → 409 |
| **Kurslar (CRUD)** ||||
| GET | `/courses?search=&category=&level=&sort=newest\|popular\|title\|oldest&page=&limit=` | hamma | faqat PUBLISHED, sahifalangan |
| GET | `/courses/:idOrSlug` | hamma | kurs + syllabus + `viewer` (isEnrolled, canManage, progress) |
| POST | `/courses` | o'qituvchi | `{title, shortDescription, description, categoryId, level, thumbnailUrl?}` → DRAFT |
| PATCH / DELETE | `/courses/:id` | egasi, admin | `status`: DRAFT yoki PUBLISHED; darssiz kurs nashr qilinmaydi (422), admin yashirgan kursni o'qituvchi ocholmaydi (403) |
| **Darslar** ||||
| GET | `/courses/:courseId/lessons` | hamma | yopiq darslar uchun `content: null, locked: true`; nashr qilinmagan darslar faqat egasi va adminga; video `videoProvider` + `videoId` ko'rinishida |
| POST | `/courses/:courseId/lessons` | egasi, admin | `{title, content, videoUrl?, durationMinutes, isPreview, isPublished}`; videoUrl faqat YouTube (watch, youtu.be, shorts, embed) yoki Vimeo → aks holda 422 |
| PUT | `/courses/:courseId/lessons/order` | egasi, admin | `{lessonIds: [...]}` — tartibni o'zgartirish |
| PATCH / DELETE | `/lessons/:lessonId` | egasi, admin | darsni yangilash / o'chirish |
| **Yozilish va progress** ||||
| POST / DELETE | `/courses/:courseId/enroll` | talaba | yozilish (takror → 409) / chiqish (progress ham o'chadi) |
| GET | `/students/me/enrollments` | talaba | kurslarim + har biri bo'yicha progress |
| GET | `/courses/:courseId/progress` | talaba | `{total, completed, percent, completedLessonIds, nextLessonId}` |
| PATCH | `/lessons/:lessonId/progress` | talaba | `{completed: true\|false}` — takroriy yozuv yaratmaydi; nashr qilinmagan dars → 404 |
| **Sevimli kurslar (talaba)** ||||
| GET | `/favorites?sort=newest\|oldest\|title&page=&limit=` | talaba | faqat o'z saqlagan (nashr qilingan) kurslari |
| POST | `/favorites/:courseId` | talaba | yangi → 201, allaqachon saqlangan → 200 (dublikat yo'q); nashr qilinmagan/yo'q kurs → 404 |
| DELETE | `/favorites/:courseId` | talaba | → 204 (takror o'chirish ham 204) |
| **O'qituvchi** ||||
| GET | `/teacher/courses` | o'qituvchi | o'z kurslari (barcha holatlar) |
| GET | `/teacher/courses/:courseId/students` | egasi, admin | yozilgan talabalar va progress |
| GET | `/teacher/students` | o'qituvchi | barcha kurslarimdagi talabalar (kurs, progress, sana) |
| **O'qituvchi bo'lish arizasi** ||||
| POST | `/teacher-requests` | talaba | `{expertise, experience}` → 201; ko'rib chiqilayotgan ariza bo'lsa 409 |
| GET | `/teacher-requests/my` | talaba | o'z arizalari va holati |
| GET | `/admin/teacher-requests?status=PENDING` | admin | arizalar ro'yxati |
| PATCH | `/admin/teacher-requests/:id` | admin | `{status: "APPROVED"\|"REJECTED"}` — qabul qilinsa rol TEACHER bo'ladi; qayta qaror 409 |
| **Admin** ||||
| GET | `/admin/stats` | admin | jamlangan ko'rsatkichlar, so'nggi foydalanuvchilar va kurslar, oylik yozilishlar, kategoriyalar |
| GET | `/admin/users?search=&role=&status=&provider=&page=` | admin | foydalanuvchilar: email, kirish usuli, rol, oxirgi kirish |
| GET | `/admin/teachers?search=&status=&page=` | admin | o'qituvchilar: kurslar va talabalar soni |
| GET | `/admin/audit-logs?action=&targetUserId=&page=` | admin | rol/holat o'zgarishlari tarixi |
| PATCH | `/admin/users/:id/role` | admin | `{role: "TEACHER"\|"STUDENT"}` → audit log |
| PATCH | `/admin/users/:id/status` | admin | `{isActive: false}` — bloklash → audit log |
| GET | `/admin/courses?search=&status=&page=` | admin | barcha holatdagi kurslar |
| PATCH | `/admin/courses/:id/status` | admin | `{status: "PUBLISHED"\|"ARCHIVED"\|...}` |
| GET / PATCH | `/admin/messages`, `/admin/messages/:id/read` | admin | bog'lanish xabarlari |
| **Ochiq** ||||
| GET | `/teachers`, `/teachers/:id` | hamma | o'qituvchilar va ularning kurslari |
| GET | `/stats` | hamma | bosh sahifa raqamlari |
| POST | `/contact` | hamma | `{name, email, subject?, message}` → bazaga saqlanadi |

Postman to'plami: [docs/EduLearn.postman_collection.json](docs/EduLearn.postman_collection.json) (ULTRA 4.0 dagi yangi endpointlar unga hali qo'shilmagan).

## Xavfsizlik

- Parollar **bcrypt** (10 raund) bilan hash qilinadi, `passwordHash` hech qachon javobga qo'shilmaydi.
- JWT **HttpOnly cookie** ichida saqlanadi: JavaScript uni o'qiy olmaydi (XSS'dan himoya). `SameSite=Lax` boshqa saytlardan keladigan POST so'rovlarga cookie qo'shilishiga yo'l qo'ymaydi (CSRF'dan himoya). Productionda cookie `Secure` bo'ladi.
- Har bir so'rovda rol tokendan emas, **bazadan** o'qiladi: bloklangan yoki roli o'zgargan foydalanuvchiga o'zgarish darhol ta'sir qiladi.
- Egalik tekshiruvi (IDOR'dan himoya): boshqa o'qituvchining kursiga ID orqali kirib bo'lmaydi → 403.
- Login'da "Email yoki parol noto'g'ri" degan umumiy xabar chiqadi. Javob vaqti orqali email mavjudligini bilib olishning ham oldi olingan.
- Rate limiting: login/ro'yxatdan o'tish 15 daqiqada 20 ta urinish, bog'lanish formasi soatiga 10 ta.
- helmet (CSP va boshqa xavfsizlik sarlavhalari), CORS allowlist, Zod validatsiyasi, Prisma parametrlangan so'rovlari.
- Foydalanuvchi matni HTML sifatida chiqarilmaydi.
- To'garak arizasi: IP bo'yicha 15 daqiqada 6 ta, honeypot maydoni, takror ariza bazada qisman unikal indeks bilan to'siladi, joylar soni `SELECT ... FOR UPDATE` bilan poyga holatida ham oshmaydi. Telefon raqamini faqat to'garak rahbari va admin ko'radi; AI ustozga berilmaydi.
- Video: serverda havoladan faqat `videoProvider` va `videoId` (YouTube — 11 belgi, Vimeo — raqamlar) ajratib olinadi. iframe manzili frontendda shu ikki qiymatdan yasaladi (`youtube-nocookie.com` / `player.vimeo.com`), iframe `sandbox` bilan cheklangan, CSP `frame-src` faqat shu saytlarga ruxsat beradi.
- Google OAuth: `state` (CSRF) va `nonce` imzolangan qisqa muddatli HttpOnly cookie'da; `id_token` imzosi Google ochiq kalitlari (JWKS) bilan, `iss`, `aud`, muddat va `email_verified` tekshiriladi. `client_secret` faqat serverda. `returnTo` faqat sayt ichidagi manzil bo'ladi (open redirect yo'q).
- Parolni tiklash tokeni: 32 bayt tasodifiy, bazada SHA-256 hash, 30 daqiqa, bir martalik; yangi so'rovda eskilari bekor bo'ladi.
- Repoda standart admin paroli yo'q; seed va CLI zaif parolni qabul qilmaydi.
- `.env`, lokal baza papkasi (`.pgdata/`) va `data/` `.gitignore` da. Repoda faqat `backend/.env.example` turadi.

## Testlar

```bash
npm test
```

- **Backend (185 test, 17 fayl)**, alohida `edulearn_test` bazasida ishlaydi. ULTRA 5.0 testlari ro'yxati: [docs/test-report.md](docs/test-report.md). Asosiylari:
  - ro'yxatdan o'tish va kirish, takroriy email, noto'g'ri ma'lumot;
  - public register orqali admin yoki o'qituvchi rolini olib bo'lmasligi;
  - talabaning admin va o'qituvchi endpointlariga 403 olishi;
  - o'qituvchining faqat o'z kursini o'zgartira olishi;
  - kurslar va kategoriyalar CRUD;
  - takroriy yozilish (409), progressning takrorlanmasligi va 0 dars holati;
  - DRAFT kurs ko'rinishi, darssiz kursni nashr qilib bo'lmasligi, admin yashirgan kurs;
  - o'qituvchi arizasi: takroriy ariza 409, qabul qilinsa rol TEACHER, qayta qaror 409;
  - 400/401/403/404/409/422 javoblari;
  - **ULTRA 4.0** (`tests/ultra.test.js`, 25 test): admin faqat `/auth/admin/login` orqali kiradi, `lastLoginAt` yangilanadi, email katta-kichik harfga qaramay bitta; parolni tiklash (bir xil javob, bir martalik va eskirgan token); `/auth/config`, Google sozlanmaganda yo'naltirish, callback'da state yo'qligi, `returnTo` himoyasi, parolsiz Google akkaunt parol bilan kira olmasligi; YouTube/Vimeo havolalari va begona havolalar; nashr qilinmagan dars talabaga ko'rinmasligi va progressga 404; PATCH qolgan maydonlarni buzmasligi; audit log yozuvlari; admin o'zini/boshqa adminni o'zgartira olmasligi; foydalanuvchilar ro'yxatida parol hash'i yo'qligi; o'qituvchilar ro'yxati; talaba/o'qituvchi/mehmon admin API larga 403/401.
- **To'garaklar** (`tests/clubs.test.js`, 11 test): ariza, validatsiya, takror (409), honeypot, IDOR, o'qituvchi faqat o'z to'garagi, 4 ta parallel qabuldan 2 joyga aynan 2 tasi, noto'g'ri holat o'tishi 409, admin arxivlash va statistika, AI asbobida shaxsiy ma'lumot yo'qligi.
- **Frontend (52 test):** to'garak formasi (validatsiya, telefon niqobi, yuborish, 409), to'garak kartasi, AI ustoz telefonda pastdan chiquvchi panel (ekranni to'liq egallamaydi, fon bosilsa yopiladi), to'garak sahifasi konteksti, kodni nusxalash; xavfsiz markdown (XSS, faqat sayt ichidagi havolalar bosiladi), AI ustoz vidjeti (ochish/yopish, kontekst, xato va "Qayta urinish", admin panelida yashirin), AI sozlanmagan holati, mavzu almashtirgich, sessiya tekshiruvi (429/server ishlamasa login sahifasiga otmaydi), video pleer xatolari; route guard (kirmagan → `/login`, admin bo'limi → `/admin/login`, 403 sahifa), kurs kartasi, progress, video havolasi va xavfsiz iframe.
- **Tekshirilmagan:** haqiqiy Google hisobi bilan kirish (Google kalitlari bo'lmagani uchun avtomatik testda tekshirib bo'lmaydi — faqat kalitsiz qismlar va himoya tekshirilgan). Email yuborish yo'q (havola konsolga chiqadi).

### 3 rol integratsiyasi testi

```bash
npm run dev          # 1-terminal: baza + API
npm run test:e2e     # 2-terminal
```

Bu test ishlab turgan API'da seed hisoblari bilan to'liq ssenariyni bajaradi (36 ta tekshiruv; admin `/auth/admin/login` orqali kiradi):

| Qadam | Kim | Nima tekshiriladi |
|---|---|---|
| 1 | O'qituvchi | Kurs va 2 ta dars yaratadi (`DRAFT`). Talaba bu kursni ko'rmaydi, boshqa o'qituvchi uni tahrirlay olmaydi (403) |
| 2 | O'qituvchi → Admin | O'qituvchi `ARCHIVED` qo'ya olmaydi (422). Kursni o'zi nashr qiladi (`PUBLISHED`), admin uni barcha kurslar ro'yxatida ko'radi |
| 3 | Mehmon, talaba | Kurs katalogda chiqadi, yopiq dars matni yashirin turadi. Talaba yoziladi (201), qayta yozilsa 409. Dars tugatilgach progress 50% bo'ladi |
| 4 | O'qituvchi, admin | O'qituvchi talabani va uning progressini ko'radi, boshqa o'qituvchi ko'ra olmaydi (403). Admin statistikasi yangilanadi |
| 5 | Hamma | Rol chegaralari: talaba → admin 403, o'qituvchi → admin 403, admin → yozilish 403, mehmon → 401 |
| 6 | Admin | Talabaga o'qituvchi rolini beradi va qaytarib oladi, o'zgarish darhol ishlaydi. `SUPER_ADMIN` rolini berib bo'lmaydi (422). Bloklangan foydalanuvchi kira olmaydi |

Test tugagach yaratilgan vaqtinchalik kurs o'chiriladi, foydalanuvchi esa avvalgi holatiga qaytariladi.

## Loyiha tuzilmasi

```
backend/
  prisma/            schema.prisma, migrations/, seed.js
  src/
    config/          .env ni o'qish va tekshirish
    controllers/     har bir resurs uchun biznes-logika
    routes/          barcha marshrutlar va ularning ruxsatlari (index.js)
    services/        kursga kirish huquqi, progress, google (OAuth), audit (amallar tarixi), adminAccount
    middleware/      auth (JWT + RBAC), validate (Zod), errorHandler, rateLimit
    validators/      Zod sxemalari
    utils/           ApiError, javob formati, slug, rollar, video (YouTube/Vimeo havolasini tekshirish)
    app.js, server.js
  scripts/           db.mjs (lokal PostgreSQL), setup-db.mjs, create-admin.js, e2e-roles.mjs
  tests/             Vitest + Supertest
frontend/
  src/
    app/             marshrutlar (App.jsx)
    components/      CourseCard, CourseCatalog, Modal, FormField, ProtectedRoute, VideoPlayer, ui
    layouts/         PublicLayout, DashboardLayout
    pages/           public/, auth/ (login, register, parolni tiklash, /admin/login), student/, teacher/, admin/
    services/        axios mijoz va API funksiyalari
    contexts/        AuthContext
    hooks/, utils/, styles/
  tests/
docs/                PLAN.md, HIMOYA.md, ISSUES.md, Postman to'plami
```

## Deploy (bonus)

Eng soddasi bitta server: `npm run build` va backend `frontend/dist` ni o'zi tarqatadi (bitta domen, cookie muammosiz). Render yoki Railway'da:

- **build:** `npm install --prefix backend && npm install --prefix frontend && npm run build && npm run db:deploy --prefix backend`
- **start:** `npm start --prefix backend`
- **muhit o'zgaruvchilari:** `DATABASE_URL` (managed PostgreSQL), `JWT_SECRET`, `NODE_ENV=production`, `APP_URL`, (ixtiyoriy) `GOOGLE_*`
- birinchi deploydan keyin admin: `ADMIN_EMAIL` va `ADMIN_PASSWORD` ni o'rnatib `npm run admin:create --prefix backend`

Frontend alohida domenda bo'lsa (Vercel), qo'shimcha sozlash kerak:
- frontend'da `VITE_API_URL`;
- backend'da `CORS_ORIGINS` va `COOKIE_SAMESITE=none`;
- ikkala tomonda ham HTTPS.

## ULTRA 4.0 — o'zgarishlar hisoboti

**Ma'lumotlar bazasi** — migratsiya `20261203180000_ultra_v4_auth_audit_video` (mavjud ma'lumotlar saqlanadi):
- `users`: `passwordHash` NULL bo'lishi mumkin, `provider`, `googleSub`, `emailVerified`, `lastLoginAt`; mavjud emaillar kichik harfga o'tkazildi va `lower(email)` UNIQUE indeksi qo'shildi.
- `lessons`: `videoUrl` → `originalVideoUrl` (nomi o'zgardi, ma'lumot o'chmadi), `videoProvider`, `videoId` (mavjud havolalardan avtomatik to'ldirildi), `isPublished` (standart `true`).
- Yangi jadvallar: `password_reset_tokens`, `admin_audit_logs`.

**Backend:**
- `POST /auth/admin/login` (faqat SUPER_ADMIN), oddiy login adminni qabul qilmaydi, har kirishda `lastLoginAt` yangilanadi.
- Google OAuth (server tomonida, Authorization Code + id_token tekshiruvi), Google'ni profil orqali ulash, avtomatik ulash yo'q.
- Parolni tiklash (`forgot-password`, `reset-password`).
- Admin: audit log (rol, holat, o'qituvchi arizasi qarori), `GET /admin/teachers`, `GET /admin/audit-logs`, foydalanuvchilarni kirish usuli bo'yicha filtrlash.
- Darslar: video havola serverda tekshiriladi va `provider + videoId` ga ajratiladi; nashr qilinmagan darslar talabalarga ko'rinmaydi, progress va kurs kartasidagi darslar soni faqat nashr qilinganlarni hisoblaydi; nashr qilingan dars qolmasa kurs qoralamaga qaytadi.
- `Admin12345` olib tashlandi: admin `.env` + `npm run admin:create` orqali yaratiladi.

**Frontend:**
- Asosiy rang `#4F46E5`. Uch panel ko'rinishi farqlanadi: talaba (oq), o'qituvchi (och indigo), admin (to'q "Control Center").
- Yangi sahifalar: `/admin/login`, `/forgot-password`, `/reset-password`, `/admin/teachers`, `/admin/audit-log`.
- Login/Register: "Parolni unutdingizmi?", Google tugmasi (faqat backendda sozlangan bo'lsa), Google xatolari tushunarli matnda.
- Profil: kirish usuli, Google'ni ulash, parolsiz akkaunt uchun "Parol o'rnatish".
- Admin foydalanuvchilar jadvali: email, kirish usuli, rol, oxirgi kirish; kirish usuli filtri.
- Dars formasi: video havolasi kiritilganda pleer darhol ko'rinadi, "Nashr qilingan" belgisi; dars sahifasida xavfsiz `VideoPlayer` va "Oldingi dars / Keyingi dars" tugmalari.

**Qolgan ishlar / cheklovlar:**
- Email xizmati (SMTP) ulanmagan — parol tiklash havolasi hozircha konsolga chiqadi.
- Haqiqiy Google hisobi bilan kirish Google kalitlari berilgach qo'lda tekshirilishi kerak.
- ~~Parol tiklangandan keyin eski JWT'lar amal qiladi~~ — ULTRA 5.0 da tuzatildi: `tokenVersion` (parol tiklash/almashtirishda barcha eski sessiyalar bekor bo'ladi).
- Postman to'plami yangi endpointlar bilan yangilanmagan.
- Reference repo (Edu-Learn-1) tarixida `.pgdata/` va `data/` fayllari bor — ularni tozalash faqat jamoa kelishuvi bilan (umumiy tarixni qayta yozish kerak bo'ladi).

## ULTRA 5.0 — o'zgarishlar hisoboti

Batafsil: [docs/features-ultra5.md](docs/features-ultra5.md). Qisqacha:

- **Migratsiyalar** (faqat qo'shuvchi, ma'lumot o'chmaydi): `20261204030000_ultra5_video_meta_token_version`, `20261204040000_ultra5_features` — savol-javob, materiallar, testlar, sertifikatlar, sharhlar, bildirishnomalar, email tasdiqlash tokenlari. Mavjud foydalanuvchilar "tasdiqlangan" deb belgilandi.
- **Videodarslar:** 7 ta namuna kurs, 27 ta tekshirilgan video (`npm run seed:video-lessons --prefix backend`, takror ishga tushirish xavfsiz). Manbalar: [docs/video-sources.md](docs/video-sources.md).
- **Yangi sahifalar:** talaba — Testlar, Sertifikatlar, Bildirishnomalar; o'qituvchi — Savol-javob (eski savollar), Testlar, Statistika; hamma uchun — o'ng burchakdagi **AI ustoz** (eski `/student/ai`, `/teacher/ai` havolalari uni ochadi); admin — Tizim holati; ochiq — `/certificates/verify`, `/verify-email`.
- **Mavzu:** Yorug' / Qorong'i / Tizim (foydalanuvchi menyusida va sayt sarlavhasida).

## ULTRA 6 — To'garaklar va mobil sayqal

- **To'garaklar moduli:** ochiq katalog va sahifa, ariza formasi (Ism, Familiya, Telefon +998 niqobi, rozilik), "To'garak arizalarim", o'qituvchi va admin uchun arizalar paneli, admin statistikasi. Batafsil: [docs/clubs.md](docs/clubs.md).
- **Migratsiya** `20261204072536_ultra6_clubs` — faqat qo'shuvchi; oldin zaxira nusxa olindi, mavjud ma'lumotlar soni o'zgarmadi.
- **Sarlavha va pastki qism:** "To'garaklar" havolasi; telefonda ham sarlavhada **"Kirish"** tugmasi ko'rinadi; bosh sahifaning pastki bannerida "Kirish" endi yo'q (u sarlavhada bor) — o'rniga "Ro'yxatdan o'tish" va "To'garaklar". Footer'da soxta kontaktlar o'rniga haqiqiy sahifalar, yangi `/privacy` sahifasi.
- **AI ustoz telefonda:** endi butun ekranni egallamaydi — pastdan chiquvchi panel (ekranning ~86%, tepada sahifa ko'rinadi, qoraytirilgan fonni bosish yoki Esc yopadi). Klaviatura ochilganda panel VisualViewport bo'yicha klaviatura ustiga ko'tariladi; yozish maydoni 16px (iOS kattalashtirmaydi); yangi xabarga faqat foydalanuvchi pastda bo'lsa suriladi ("pastga" tugmasi); kod bloklarida "Nusxa olish". Planshet/kompyuterda — o'ng pastda 420px oyna, past landshaft ekranda balandligi ekranga moslanadi.

## EduLearn AI ustoz

Saytning istalgan sahifasida (admin panelidan va test topshirish sahifasidan tashqari) o'ng pastki burchakda **"AI ustoz"** tugmasi turadi. Mehmon ham foydalana oladi.

- **Qabulxona xodimidek gaplashadi:** salomlashadi, hol-ahvol so'raydi, ismni eslab qoladi, sayt haqidagi savollarga (ro'yxatdan o'tish, kursga yozilish, sertifikat, o'qituvchi bo'lish, to'garaklar) javob beradi. Kurs, dars yoki to'garakni faqat odam o'zi so'rasa yoki o'rganmoqchi ekanini aytsa taklif qiladi — har javobga kurs qo'shmaydi. Bilmagan ma'lumotni (narx, manzil, telefon) to'qimaydi, "Aloqa" sahifasini taklif qiladi.
- **Faqat EduLearn doirasida ishlaydi:** har xabarda bazadagi yo'nalishlar (kamida bitta nashr qilingan kursi bor kategoriyalar) va nashr qilingan to'garaklar AI'ga beriladi (`aiTools.platformScope`, 1 daqiqa kesh). Shu sohalar bo'yicha istalgan o'quv savoliga to'liq javob beradi (kurslarda bo'lmagan mavzu bo'lsa ham — masalan, "Dasturlash" bor ekan, istalgan dasturlash savoli). Sayt haqidagi savollarga bazadan javob beradi; `platforma_haqida` asbobi yo'nalishlar, kurslar, o'qituvchilar (`/teachers/:id` havolasi bilan, email/telefonsiz) va jami raqamlarni beradi. Boshqa mavzu kelsa (ob-havo, sport, siyosat, retsept, platformada yo'q fanlar va h.k.): avval `saytdan_qidirish` bilan saytdan shu mavzuga aloqador kurs, dars, to'garak yoki o'qituvchini qidiradi va topganini havolasi bilan beradi; mavzuning o'ziga javob bermaydi; oxirida qaysi mavzularda savol berish mumkinligini aytadi — har yo'nalish havolasi (`/courses?category=<slug>`) va namuna savol bilan, to'garaklar havolasi bilan. Admin yangi kategoriya yoki to'garak qo'shsa, AI uni 1 daqiqa ichida o'z sohasi deb biladi.
- **Ustoz kabi:** so'ralganda mavzuni bosqichma-bosqich tushuntiradi, misol keltiradi; test javobini to'g'ridan-to'g'ri yozib bermaydi, yo'naltiradi.
- **Provayder:** Google Gemini (`backend/src/services/aiGemini.js`, `fetch` orqali `generateContent` + function calling) yoki Anthropic Claude (`@anthropic-ai/sdk`) — `.env` dagi kalitga qarab avtomatik. Gemini bepul tarifida model limiti tugasa (daqiqasiga ~5, **kuniga 20 ta so'rov** — `gemini-3.6-flash`), javob zaxira model bilan beriladi; limiti tugagan model Google aytgan muddatgacha chetlab o'tiladi (har xabarda bekorga kutilmaydi).
- **Tez javob:** javob yozilayotgan paytdayoq bo'laklab chiqadi (`POST /ai/chat/stream`, Server-Sent Events; Gemini `streamGenerateContent?alt=sse`). Oddiy suhbatda Gemini fikrlash darajasi `minimal` (Gemini 3 standarti `medium` — sezilarli sekinroq), tushuntirish/test/reja so'ralganda `low` (`AI_THINKING_LEVEL` bilan o'zgartirish mumkin). O'lchov (haqiqiy Gemini, 2026-12-04): birinchi so'z 0,7–2,5 s, oddiy javob to'liq 1,7–4 s. Foydalanuvchi "To'xtatish"ni bossa yoki oynani yopsa, AI so'rovi ham to'xtatiladi; uzilsa yozilgan qism yo'qolmaydi.
- **Barcha qurilmalar:** telefon (pastdan chiquvchi panel, klaviatura ustiga ko'tariladi), planshet (o'ng pastda oyna, ekran klaviaturasi ochilsa ko'tariladi), noutbuk/monitor (xl ekranda 460px kenglik). 320px dan 1920px gacha 8 o'lchamda brauzerda tekshirilgan.
- **Saytdan qidiradi (tool use / function calling, faqat o'qish):** `kurslarni_qidirish` (nashr qilingan kurslar va dars nomlari), `kurs_darslari` (kurs dasturi, talaba bo'lsa tugatilganlari), `mening_kurslarim` (talabaning progressi va keyingi darsi), `togaraklarni_qidirish` (nashr qilingan to'garaklar: format, jadval, yosh, qabul holati — arizalar va telefonlarsiz), `platforma_haqida` (yo'nalishlar, kurslar, o'qituvchilar va jami raqamlar), `saytdan_qidirish` (bitta so'z bo'yicha kurs, dars, to'garak va o'qituvchini birdan qidiradi). Model faqat shu asboblar qaytargan kurs/darslarni nomlaydi; havola faqat `/courses/<slug>`, `/courses?category=<slug>`, `/clubs/<slug>`, `/teachers/<id>` yoki `/student/learn/<id>/<id>` bo'lsa bosiladi, tashqi URL bosilmaydi. Javob ostida topilgan kurslar karta bo'lib chiqadi.
- **Kontekst:** kurs sahifasida — shu kurs, to'garak sahifasida — shu to'garak, dars sahifasida — shu dars matni (faqat kirish huquqi bo'lsa; mehmon/yozilmagan talabaga 403).
- **Cheklov:** kirgan foydalanuvchi — 30 so'rov / 10 daqiqa, mehmon — 15 so'rov / 10 daqiqa (IP bo'yicha). AI oxirgi 12 ta xabarni eslab qoladi. Suhbat faqat brauzer oynasida (sessionStorage) saqlanadi.
- **Ma'lum cheklov:** `gemini-3.6-flash` o'zbekcha matnda vaqti-vaqti bilan tutuq belgisi o'rniga " me" yozib yuboradi (masalan "ko'proq" → "ko meproq"). Bu modelning o'zida: Gemini'dan kelgan xom oqim bilan bizning matn baytma-bayt bir xil ekani va 300 ta tasodifiy bo'linishda parser xato qilmagani tekshirilgan. Yumshatish uchun ko'rsatmada rasmiy imlo belgilari (`ʻ`, `ʼ`) so'raladi.
- Dars ostidagi "Savol-javob" (o'qituvchiga yozish) bo'limi olib tashlandi — o'rniga AI ustoz. Bazadagi eski savollar o'chirilmagan, o'qituvchi "Savol-javob" sahifasida ularni ko'ra oladi.
- Kod: [backend/src/services/ai.js](backend/src/services/ai.js), [aiTools.js](backend/src/services/aiTools.js), [frontend/src/components/AiWidget.jsx](frontend/src/components/AiWidget.jsx), [AiAssistant.jsx](frontend/src/components/AiAssistant.jsx).

## AI jurnali

O'qituvchi talabi: loyihaning qaysi qismida AI ishlatilgani, unga nima so'ralgani va jamoa natijada nimani o'zgartirgani shu yerga yoziladi. AI'dan foydalanish taqiqlanmagan, lekin uni yashirish taqiqlangan. Himoyada "AI qayerda xato qildi va siz qanday tuzatdingiz?" degan savol beriladi.

| Sana | Kim | AI'dan nima so'raldi | Nima tekshirildi yoki o'zgartirildi |
|---|---|---|---|
| 2026-11-24 | Claude (AI) | "EduLearn v2" promptidagi o'zgarishlar: o'qituvchi arizasi, qisqa tavsif, kursni o'qituvchi nashr qilishi, yangi dizayn | Darssiz kursni nashr qilish va oxirgi dars o'chganda kurs katalogda qolib ketishi topildi — 422 qoidasi va avtomatik qoralamaga qaytarish qo'shildi; 39 ta test bilan tekshirildi |
| 2026-12-03 | Claude (AI) | "ULTRA 4.0": Google OAuth, parolni tiklash, alohida admin login, audit log, video (provider + ID), nashr qilinmagan darslar, yangi dizayn | Dars PATCH'ida Zod standart qiymatlari (`isPublished`, `isPreview`) jimgina qaytib qolishi topildi — yangilash sxemasi standartsiz qilindi; `videoUrl` ustuni o'chirilmasdan `originalVideoUrl` ga qayta nomlandi; 64 backend + 13 frontend test va 36 e2e tekshiruv bilan tekshirildi |

| 2026-12-04 | Claude (AI) | "ULTRA 5.0": videodarslar, qidiruv, savol-javob, materiallar, testlar/sertifikat, sharhlar, bildirishnomalar, email tasdiqlash, AI yordamchi, statistika, qorong'i mavzu | Prisma `contains` `%`/`_` belgilarini ekranlamasligi (har qanday kurs topilardi) topildi — `escapeLike` qo'shildi; parol tiklangach eski JWT ishlashi — `tokenVersion` bilan tuzatildi; e2e skript `.env` dagi tirnoqli qiymatlarni o'qiy olmasligi tuzatildi; 166 backend + 34 frontend test, 36 e2e tekshiruv. Responsive QA: o'qituvchi kurs kartasi va katalog kartasi 320px da, sayt sarlavhasi 1024px da toshib chiqardi — tuzatildi; `/auth/me` 429/5xx qaytarsa foydalanuvchi login sahifasiga otilardi — endi faqat 401/403 da |
| 2026-12-04 | Claude (AI) | AI ustozni qabulxona uslubiga o'tkazish, oqimli javob, tezlik | Haqiqiy Gemini bilan o'lchandi: oqim va `minimal` fikrlash bilan birinchi so'z 0,7–2,5 s. Brauzerda 8 o'lchamda (320–1920px) panel ekranga sig'ishi tekshirildi. Javoblarda "ko meproq" kabi buzilish topildi — xom Gemini oqimini yozib olib solishtirildi: xato modelda (`gemini-3.6-flash`), bizning parser emas; temperature A/B sinovi bu xatoga ta'sir qilmasligini ko'rsatdi. Bepul tarifda kunlik limit 20 ta ekani aniqlandi — limiti tugagan modelni chetlab o'tish qo'shildi. Eski test ko'rsatmadagi `/forgot-password` havolasini "parol sizdi" deb xato ushlardi — test aniqlashtirildi. 208 backend + 57 frontend test |
| 2026-12-04 | Claude (AI) | "ULTRA 6": to'garaklar moduli, AI ustoz mobil paneli, sarlavha/footer | Telefon niqobi va tekshiruvidagi regexlarda teskari chiziq yo'qolgani (`/D/g` — har qanday to'g'ri raqam rad etilardi) frontend testi bilan topildi va tuzatildi; kursor "+998" oldida turganda va 99 8.. operator kodida raqam buzilishi brauzer QA'da topildi — niqob qayta yozildi; tasdiqlash oynasida ikkita bir xil "Bekor qilish" tugmasi (biri yopadi, biri bekor qiladi) — nomlar ajratildi. 185 backend + 52 frontend test, 36 e2e, 11 ekran o'lchamida brauzer tekshiruvi |

Har bir yozuv bir qatordan iborat bo'lsin. AI kodida topilgan xatoni tuzatgan commit xabarida ham buni ko'rsating, masalan: `fix(auth): ... (AI ... qilgan edi)`.

## Jamoa

| A'zo | GitHub | Rol |
|---|---|---|
| _Ism Familiya_ | @username | Team lead |
| _Ism Familiya_ | @username | Backend dasturchi |
| _Ism Familiya_ | @username | Ma'lumotlar bazasi |
| _Ism Familiya_ | @username | Frontend dasturchi |
