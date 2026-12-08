# Himoyaga tayyorgarlik

Himoyada har bir talaba **faqat o'zi yozgan kod** bo'yicha javob beradi. O'qituvchi repodan sizning PR'ingiz yoki faylingizni ochib so'raydi. Shuning uchun har kim o'z qismidagi fayllarni oxirigacha o'qib chiqishi kerak. Fayllarda o'zbekcha izohlar bor.

## 5 daqiqalik demo ssenariysi

1. **Bosh sahifa:**
   - ro'yxatdan o'tmasdan katalogni ko'rsating, qidiruv va filtrni ishlatib ko'ring;
   - kurs sahifasida ochiq (preview) darsni oching.
2. **Ro'yxatdan o'tish:**
   - yangi talaba hisobini oching — talaba paneli avtomatik ochiladi;
   - kursga yoziling, darsni oching, "Tugallandi" tugmasini bosing va progress foizi o'zgarganini ko'rsating.
3. **O'qituvchi** (`sardor@edulearn.uz`):
   - yangi kurs yarating va unga dars qo'shing;
   - "Nashr qilish" tugmasini bosing — kurs katalogda paydo bo'ladi;
   - "Talabalar" sahifasida talabalarning progressini ko'rsating.
4. **Admin** (`admin@edulearn.uz`):
   - statistika grafiklarini ko'rsating;
   - "O'qituvchi so'rovlari" sahifasida talabaning arizasini qabul qiling — u o'qituvchi bo'ladi;
   - "Barcha kurslar" sahifasida keraksiz kursni yashiring.
5. **Xavfsizlik:** talaba sifatida `/admin/dashboard` ni oching — 403 sahifasi chiqishini ko'rsating.

## Ko'p beriladigan savollar va qisqa javoblar

**Parol qanday saqlanadi?**
`bcrypt.hash(password, 10)` bilan saqlanadi ([auth.controller.js](../backend/src/controllers/auth.controller.js)). Bazada faqat hash turadi, ochiq parolni qayta tiklab bo'lmaydi. Login'da `bcrypt.compare` ishlatiladi.

**Rol qayerdan aniqlanadi?**
Bazadagi `users.role` maydonidan. [auth.js](../backend/src/middleware/auth.js) dagi `loadUser` har bir so'rovda foydalanuvchini bazadan oladi. Ro'yxatdan o'tishda rol doim `STUDENT` bo'ladi: Zod sxemasida `role` maydoni yo'q, shuning uchun yuborilsa ham tashlab yuboriladi.

**Nega token localStorage'da emas?**
HttpOnly cookie'ni JavaScript o'qiy olmaydi. Saytda XSS bo'lsa ham token o'g'irlanmaydi. `SameSite=Lax` esa boshqa saytdan yuborilgan POST so'rovga cookie qo'shilishiga yo'l qo'ymaydi (CSRF'dan himoya).

**Frontendda menyu yashirilgan, bu yetarlimi?**
Yo'q. Haqiqiy tekshiruv backendda — [routes/index.js](../backend/src/routes/index.js) dagi `requireRole(...)`. Talaba `/api/v1/admin/users` ga to'g'ridan-to'g'ri so'rov yuborsa ham 403 oladi. Buni test isbotlaydi: [auth.test.js](../backend/tests/auth.test.js).

**Boshqa o'qituvchining kursini o'zgartira oladimi?**
Yo'q. [courseAccess.js](../backend/src/services/courseAccess.js) dagi `canManage` tekshiradi: `course.teacherId === user.id` yoki foydalanuvchi admin bo'lishi kerak. Aks holda 403 qaytadi.

**Talaba bitta kursga ikki marta yoza oladimi?**
Yo'q, ikki joyda to'xtatiladi:
1. Kodda oldindan tekshiriladi va 409 qaytadi.
2. Bazada `@@unique([studentId, courseId])` cheklovi bor. Ikki so'rov bir vaqtda kelsa ham Prisma P2002 xatosi chiqadi va errorHandler uni 409 ga aylantiradi.

**Progress qanday hisoblanadi?**
Formula: `tugatilgan darslar / jami darslar * 100`. Jami dars 0 bo'lsa natija 0% ([progress.js](../backend/src/services/progress.js)). Darsni qayta "tugatish" `upsert` orqali bajariladi, shuning uchun takroriy yozuv yaratilmaydi.

**Endpointga noto'g'ri ma'lumot yuborilsa nima bo'ladi?**
- Zod validatsiyasidan o'tmasa — 422 va qaysi maydon noto'g'ri ekani ko'rsatiladi.
- Buzilgan JSON — 400.
- URL'dagi noto'g'ri ID (`/courses/abc`) — 400.
- Topilmasa — 404.
- Takroriy ma'lumot — 409.

**Nega Prisma?**
- Sxema bitta faylda turadi va undan migratsiyalar avtomatik yaratiladi.
- So'rovlar parametrlangan, shuning uchun SQL injection xavfi yo'q.
- Munosabatlar (`include`) bilan ishlash qulay.

Boshqa variant: `pg` kutubxonasi bilan qo'lda SQL yozish.

**Kurs o'chirilsa darslari nima bo'ladi?**
`onDelete: Cascade` tufayli darslar, yozilishlar va progress ham o'chadi. O'qituvchi yoki kategoriya uchun esa `Restrict` qo'yilgan: kursi bor kategoriyani o'chirishga urinilsa 409 qaytadi.

