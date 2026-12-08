# To'garaklar moduli (ULTRA 6)

Sana: 2026-12-04. Stack o'zgarmagan: React 19 + Vite + Tailwind 4 (frontend), Node.js + Express 5 + Prisma 7 + PostgreSQL (backend), Zod, JWT cookie.

## 1. Nima bu?

To'garak — muntazam jonli mashg'ulot (masalan, robototexnika, ingliz tili klubi). Kursdan farqi: videodars emas, jadval, rahbar (o'qituvchi) va **joylar soni** bor. Foydalanuvchi to'garakka **ariza** qoldiradi, rahbar yoki administrator uni ko'rib chiqadi.

## 2. Yozilish qanday ishlaydi?

1. Mehmon yoki talaba `/clubs` katalogini ochadi (qidiruv, format filtri, "Faqat qabul ochiq").
2. To'garak sahifasida (`/clubs/:slug`) forma: **Ism, Familiya, Telefon** (majburiy), Email, yosh guruhi (faqat yosh chegarasi bo'lsa), izoh (ixtiyoriy), **rozilik** belgisi (majburiy, Maxfiylik siyosatiga havola bilan).
3. Telefon maydoni `+998 XX XXX XX XX` niqobi bilan; `type="tel"`, `inputmode="tel"`, `autocomplete="tel"`. Xalqaro raqam (`+7 ...`) ham qabul qilinadi. Serverda raqam `+998901234567` ko'rinishiga keltiriladi.
4. Yuborilgach: ariza raqami (`TG-XXXXXXXX`, tasodifiy, ketma-ket emas) va holat "Ko'rib chiqilmoqda" ko'rsatiladi. Kirgan talaba holatni **"To'garak arizalarim"** (`/student/club-applications`) bo'limida kuzatadi va arizani bekor qila oladi.
5. Rahbar va administratorlarga sayt ichidagi bildirishnoma boradi. Qaror qabul qilinganda talabaga ham bildirishnoma boradi.

Akkaunt shart emas — mehmon ham ariza yubora oladi. O'qituvchi/admin akkaunti bilan ariza yuborib bo'lmaydi (403).

## 3. Holatlar

| Holat | Ma'nosi | Kim o'zgartiradi |
|---|---|---|
| `PENDING` | Ko'rib chiqilmoqda | — (yangi ariza) |
| `APPROVED` | Qabul qilindi (joy band) | rahbar / admin: `PENDING → APPROVED` |
| `REJECTED` | Rad etildi (sabab yozish mumkin, arizachiga ko'rinadi) | rahbar / admin: `PENDING → REJECTED` |
| `CANCELLED` | Bekor qilindi (joy bo'shaydi) | talaba o'zi (`PENDING/APPROVED`) yoki rahbar/admin (`APPROVED → CANCELLED`) |

Boshqa o'tishlar (masalan, rad etilganni qabul qilish) — **409**.

## 4. Himoya va to'g'rilik

- **Takror ariza yo'q:** bir to'garakka bir xil ism + familiya + telefon bilan faol (`PENDING`/`APPROVED`) ariza faqat bitta. Bu bazada **qisman unikal indeks** bilan kafolatlangan (`dedupeKey` = SHA-256 hash), kirgan talaba uchun esa `(clubId, userId)` bo'yicha. Ikki marta bosish ikki ariza yaratmaydi (tugma o'chadi + server 409).
- **Joylar soni poyga holatida ham oshmaydi:** qabul qilish tranzaksiyada `SELECT ... FOR UPDATE` bilan to'garak qatorini qulflab, qabul qilinganlar sonini qayta sanaydi. Test: 4 ta parallel "qabul qilish" → 2 joyli to'garakda aynan 2 tasi o'tadi.
- **Anti-spam:** IP bo'yicha 15 daqiqada 6 ta ariza (`clubApplyLimiter`), yashirin "honeypot" maydoni (bot to'ldirsa — 400), Zod validatsiyasi (faqat harflar, uzunliklar, telefon formati).
- **RBAC:** o'qituvchi faqat **o'ziga biriktirilgan** to'garaklarni va ularning arizalarini ko'radi; boshqasiniki — 404 (borligi ham oshkor bo'lmaydi). Talaba faqat o'z arizalarini ko'radi (IDOR yo'q). To'garak yaratish, rahbar biriktirish, nashr qilish, joylar soni — faqat super admin.
- **Audit:** har bir qaror `admin_audit_logs` ga yoziladi (`CLUB_APP_APPROVED/REJECTED/CANCELLED`, `CLUB_CREATED`, `CLUB_TEACHER_ASSIGNED`, `CLUB_STATUS`, `CLUB_ARCHIVED/DELETED`).
- **Ma'lumot o'chmaydi:** arizasi bor to'garakni o'chirib bo'lmaydi — u arxivga o'tadi (arizalar saqlanadi).
- **Shaxsiy ma'lumot:** telefon raqami faqat rahbar va adminga ko'rinadi. AI ustoz to'garaklarni qidiradi, lekin arizalar va telefonlarni ko'rmaydi.

## 5. Ma'lumotlar bazasi

Migratsiya: `backend/prisma/migrations/20261204072536_ultra6_clubs` — **faqat qo'shuvchi** (mavjud jadvallar o'zgarmagan, oldin zaxira nusxa olingan: `backend/backups/`; migratsiyadan oldin va keyin jadvallardagi qatorlar soni bir xil).

| Jadval | Asosiy maydonlar | Cheklovlar |
|---|---|---|
| `clubs` | slug, title, shortDescription, description, categoryId, teacherId, coverUrl, mode (ONLINE/OFFLINE/HYBRID), locationText, scheduleText, minAge, maxAge, capacity, status (DRAFT/PUBLISHED/ARCHIVED), enrollmentOpen, isDemo | slug UNIQUE; CHECK capacity > 0, 3 ≤ yosh ≤ 99, minAge ≤ maxAge |
| `club_applications` | code, clubId, userId?, firstName, lastName, phone, email, ageGroup, note, consentAt, dedupeKey, status, reviewedById, reviewedAt, decisionNote | code UNIQUE; qisman UNIQUE (clubId, dedupeKey) va (clubId, userId) — faqat PENDING/APPROVED uchun |

Namuna to'garaklar (faqat development uchun): `npm run seed:demo-clubs --prefix backend` — 6 ta, "Namuna" belgisi bilan (`isDemo`). Production'da avtomatik ishga tushmaydi.

## 6. API

| Metod | Manzil | Kim |
|---|---|---|
| GET | `/api/v1/clubs?search=&mode=&open=1&page=` | hamma (faqat nashr qilinganlar) |
| GET | `/api/v1/clubs/:slug` | hamma (admin/rahbar qoralamani ham ko'radi; talabaga `myApplication`) |
| POST | `/api/v1/clubs/:id/applications` | mehmon, talaba |
| GET | `/api/v1/my/club-applications` | talaba |
| POST | `/api/v1/my/club-applications/:id/cancel` | talaba (faqat o'ziniki) |
| GET / PATCH | `/api/v1/teacher/clubs`, `/teacher/clubs/:id` | o'qituvchi (o'z to'garaklari; faqat tavsif, jadval, manzil) |
| GET / PATCH | `/api/v1/teacher/club-applications`, `.../:id/status` | o'qituvchi (o'z to'garaklari) |
| GET / POST / PATCH / DELETE | `/api/v1/admin/clubs[/:id]` | super admin |
| GET / PATCH | `/api/v1/admin/club-applications`, `.../:id/status` | super admin |
| GET | `/api/v1/admin/clubs/statistics` | super admin |

## 7. Sahifalar

- Ochiq: `/clubs`, `/clubs/:slug`, `/privacy`. Bosh sahifada "To'garaklarni ko'rish" tugmasi va to'garaklar bo'limi (nashr qilingan to'garak bo'lsagina ko'rinadi).
- Talaba: "To'garak arizalarim".
- O'qituvchi: "To'garaklarim" (yangi arizalar soni, jadval/tavsifni tahrirlash), "To'garak arizalari".
- Admin: "To'garaklar" (statistika, yaratish/tahrirlash, rahbar biriktirish, arxivlash), "To'garak arizalari".
- Arizalar paneli: holat vkladkalari (sonlari bilan), qidiruv (ism, familiya, raqam, telefon), to'garak filtri, kompyuterda jadval, telefonda kartalar; telefon raqami bosilsa qo'ng'iroq qilinadi.

## 8. Tekshiruv (2026-12-04)

- Backend: `tests/clubs.test.js` — 11 test (katalog, ariza, validatsiya xabarlari, takror, honeypot/qoralama/yopiq/o'qituvchi, IDOR va bekor qilish, o'qituvchi chegarasi, parallel qabul, noto'g'ri o'tish + bildirishnoma, admin 422/arxiv/statistika, AI asbobida PII yo'q).
- Frontend: `tests/clubs.test.jsx` — 9 test (telefon niqobi/tekshiruvi, forma validatsiyasi, yuborish, 409 xabari, honeypot, oldindan to'ldirish, karta).
- Brauzer (Edge, Playwright): 11 ta ekran o'lchami × 3 sahifa — gorizontal siljish yo'q; telefonda kartalar 2 ustun. Forma orqali haqiqiy ariza yuborildi va PostgreSQL'da tekshirildi; admin panelida qabul qilish → bekor qilish va sabab bilan rad etish ishladi, har biri audit jurnalida.
