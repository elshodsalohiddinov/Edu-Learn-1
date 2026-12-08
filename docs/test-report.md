# EduLearn — test hisoboti

## ULTRA 6 (To'garaklar, AI ustoz mobil paneli) — 2026-12-04

Muhit: Windows 10, Node 24, embedded PostgreSQL (port 5433), Microsoft Edge (headless, playwright-core).

| Tekshiruv | Natija |
|---|---|
| Backend `npm test --prefix backend` | **17 fayl, 185 test — hammasi o'tdi** (yangi: `clubs.test.js` — 11 test) |
| Frontend `npm test --prefix frontend` | **6 fayl, 52 test — hammasi o'tdi** (yangi: `clubs.test.jsx` — 9, `ultra5.test.jsx` ga 4 ta AI/markdown testi) |
| `npm run build --prefix frontend` | xatosiz |
| e2e `scripts/e2e-roles.mjs` | **36/36** — `edulearn_test` bazasidagi vaqtinchalik API'da (3100-port). Asosiy dev bazada ishlamadi: u yerdagi demo akkauntlar paroli `.env` dagi `SEED_DEMO_PASSWORD` ga mos emas va `ADMIN_EMAIL` talaba akkauntiga tegishli — kod xatosi emas, sozlama masalasi |
| Haqiqiy Gemini so'rovi | "12 yoshli bolaman, robot yasashga qiziqaman" → 200, `/clubs/demo-robototexnika` havolasi va to'garak kartasi, javobda telefon/shaxsiy ma'lumot yo'q (bepul tarif limiti sabab zaxira model javob berdi) |

**Brauzer QA** (11 o'lcham: 320×568, 360×740, 375×667, 390×844, 414×896, 768×1024, 1024×768, 1366×768, 1440×900, 1920×1080, 844×390 landshaft; yorug' va qorong'i):

- `/`, `/clubs`, `/clubs/:slug` — 33 holatda gorizontal siljish 0, konsolda xato yo'q; telefonda sarlavhada "Kirish" ko'rinadi, sahifa ichida (pastki bannerda) "Kirish" havolasi yo'q.
- To'garak kartalari: 320–414px da 2 ustun, 768 da 3, 1024+ da 4.
- AI ustoz: 320/360/390 da pastdan chiquvchi panel (balandlik 488/636/726px — tepada sahifa ko'rinadi), fonni bosish yopadi; 768/1366/1440 da 420px oyna, Esc yopadi; 844×390 landshaftda panel ekranga to'liq sig'adi. Yozish maydoni hamma joyda 16px.
- Haqiqiy ariza: forma orqali mehmon sifatida yuborildi → PostgreSQL'da `club_applications` qatori (rozilik vaqti bilan), adminga bildirishnoma. Takror yuborish → 409. 15 daqiqada 6 tadan ortiq → 429 (limit ishladi).
- Admin paneli (390 va 1440): qabul qilish → "Qabul qilindi" vkladkasi → bekor qilish; sabab bilan rad etish; rad etilganni qabul qilishga urinish → 409. Har bir amal `admin_audit_logs` da (`CLUB_APP_APPROVED/REJECTED/CANCELLED`).
- QA paytida yaratilgan 3 ta test arizasi ("Sinov Tekshiruvchi", demo-matematika) bazada qoldirildi (o'chirilmadi): REJECTED, PENDING, CANCELLED.
- Asosiy ma'lumotlar soni o'zgarmadi: users 11, courses 18, lessons 87, enrollments 12.

**QA'da topilgan va tuzatilgan xatolar:**
1. `isValidPhone` regexlarida teskari chiziq yo'qolgan edi (`/D/g`) — har qanday to'g'ri raqam rad etilardi. Frontend testi topdi.
2. Telefon niqobi: kursor "+998" oldida bo'lsa yoki operator kodi 99 dan keyin 8 kelsa raqam buzilardi — qayta yozildi, fokusda kursor oxiriga o'tadi.
3. Tasdiqlash oynasida ikkita bir xil "Bekor qilish" tugmasi bor edi — tasdiqlovchi tugma "Qabulni bekor qilish" / "Arizani bekor qilish" deb nomlandi.
4. Maxfiylik sahifasida apostrof sabab build xatosi — tuzatildi.

**Tekshirilmagan:** o'qituvchi panelini brauzerda haqiqiy demo o'qituvchi bilan ochish (dev bazadagi parol mos kelmadi); o'qituvchi chegaralari backend testlarida tekshirilgan. Haqiqiy iOS/Android qurilmada klaviatura bilan sinov — faqat emulyatsiya.

---

# ULTRA 5.0 — test hisoboti

Sana: 2026-12-04. Muhit: Windows 10, Node 22, embedded PostgreSQL (port 5433), Microsoft Edge (headless, playwright-core).

## 1. Avtomatik testlar

### Backend — `npm test --prefix backend` (Vitest + Supertest, alohida `edulearn_test` bazasi)

**16 fayl, 174 test — hammasi o'tdi.**

| Fayl | Testlar | Nimani tekshiradi |
|---|---:|---|
| auth.test.js | 15 | Ro'yxat, kirish, admin kirishi, parol tiklash, sessiyalarni bekor qilish |
| courses.test.js | 20 | Kurslar CRUD, rollar, nashr qilish, IDOR |
| teacherRequests.test.js | 4 | O'qituvchi arizasi |
| favorites.test.js | 9 | Sevimlilar |
| ultra.test.js | 25 | ULTRA 4 imkoniyatlari |
| video.test.js | 32 | Video havolalarni tahlil qilish, oEmbed, xavfli URL'lar, seed |
| search.test.js | 11 | Ko'p so'zli/kirillcha qidiruv, `%`/`_` ekranlash, video filtri |
| qa.test.js | 8 | Savol-javob, moderatsiya, email tasdiqlanmagan talaba |
| materials.test.js | 5 | Fayl turi/imzosi, havola, kirish huquqi |
| stats.test.js | 5 | Talaba/o'qituvchi statistikasi, begona kurslar ko'rinmaydi |
| email-verify.test.js | 8 | Token (bir martalik, muddati), qayta yuborish cheklovi |
| ai.test.js | 10 | Sozlanmagan holat (503), mehmon (umumiy suhbat — ha, dars matni — 403), kirish huquqi AI'dan oldin, asboblar zanjiri (qidiruv → haqiqiy kurs, havola va karta), noto'g'ri asbob kirishi, talabaning o'z kurslari, xatolar (soxta mijoz) |
| ai-gemini.test.js | 5 | Gemini: asboblar zanjiri (functionCall → bazadan kurs → functionResponse), kalit faqat sarlavhada, `thoughtSignature` saqlanadi, 429 da zaxira model, kalit yaroqsiz — 503, SAFETY — halol rad (soxta fetch) |
| quiz.test.js | 8 | To'g'ri javob yashirinligi, vaqt, takroriy topshirish, urinishlar, sertifikat |
| reviews-notifications.test.js | 7 | Bitta sharh, yashirish, bildirishnoma egaligi |
| system.test.js | 2 | Tizim holati faqat admin uchun, kalitlar chiqmaydi |

### Frontend — `npm test --prefix frontend` (Vitest + Testing Library)

**39 test — hammasi o'tdi.** `npm run build` — xatosiz.
Yangi: `tests/ultra5.test.jsx` (4) — xavfsiz markdown (HTML/skript bajarilmaydi), mavzu almashtirgich, AI "sozlanmagan" holati; `tests/auth-session.test.jsx` (3) — 401 da login sahifasiga, 429 va "server bilan aloqa yo'q" holatida esa sessiya o'chirilmaydi, "Qayta urinish" ishlaydi.

### Integratsiya — `npm run test:e2e --prefix backend` (ishlab turgan API'ga haqiqiy so'rovlar)

**36/36 o'tdi** (mobil o'zgarishlardan keyin qayta ishga tushirildi, test bazasidagi vaqtinchalik API'da). O'qituvchi → admin → talaba zanjiri, rollar chegarasi, bloklash. Test o'zidan keyin bazani tozalaydi.
Tuzatish: skript endi `.env` dagi qo'shtirnoqli qiymatlarni dotenv kabi o'qiydi (avval qo'shtirnoqli parol bilan login xato berardi).

## 2. Brauzerda qo'lda/skript bilan E2E (Edge)

| Ssenariy | Natija |
|---|---|
| Qorong'i mavzu: bosh sahifa, katalog, kurs, panel, jadval, forma, modal | ✅ o'qiladi, kontrast yetarli; sahifa yangilanganda tanlov saqlanadi, oq chaqnash yo'q |
| Talaba va o'qituvchi statistikasi (ikkala mavzuda) | ✅ grafiklar, bo'sh holatlar, "Jadval ko'rinishi" |
| Email tasdiqlash: banner → qayta yuborish (60 s cheklov) → havola → qayta ishlatish rad etiladi | ✅ |
| AI yordamchi, kalitsiz: dars sahifasida panel, 375 px | ✅ "hozircha sozlanmagan", soxta javob yo'q |
| Test → o'tish → sertifikat → PDF → ochiq tekshirish sahifasi | ✅ PDF ochildi, o'zbek harflari to'g'ri |
| Sharh qoldirish, o'rtacha baho, bildirishnoma qo'ng'iroqchasi (1366 va 375 px) | ✅ |
| Video: 27 ta video o'ynatildi; o'chirilgan video → "Video ishlamadi" | ✅ |
| Qidiruv: ko'p so'z, kirillcha, filtrlar, Orqaga tugmasi | ✅ |

## 3. Moslashuvchanlik (responsive)

QA skripti 4 ta rol (mehmon, talaba, o'qituvchi, admin) uchun 46 ta sahifani 11 xil kenglikda ochadi: 320, 360, 375, 390, 430, 768, 844×390 (yotiq telefon), 1024, 1280, 1440, 1920. Har birida gorizontal toshib chiqish va JS xatolari tekshiriladi, 4 kenglikda skrinshot olinadi.

**1-bosqich (ULTRA 5):** 506 holat. Topilgan va tuzatilgan muammolar:
- o'qituvchi va admin kurs kartalari, katalog kartasi 320–375px da 330–424px ga kengayib ketardi (grid elementida `min-w-0` yo'q edi);
- sayt sarlavhasi 1024px da 29px toshib chiqardi (mavzu tugmasi qo'shilgach);
- o'qituvchining "AI yordamchi" sahifasi JS xato bilan ochilmasdi (`(mine.data || []).map is not a function`);
- **haqiqiy xato:** API cheklovi (1000 so'rov / 15 daqiqa, IP bo'yicha) 429 qaytarsa yoki server vaqtincha ishlamasa, frontend foydalanuvchini "kirmagan" deb hisoblab login sahifasiga otardi. Endi faqat 401/403 da; boshqa xatolarda "Qayta urinish" ko'rsatiladi (3 ta yangi test).

**2-bosqich (Mobile-first, ULTRA MOBILE prompt):** 13 o'lcham — 320×568, 360×800, 375×812, 390×844, 414×896, 430×932, 640×800, 768×1024, 820×1180, 1024×768, 1280×800, 1440×900, 1920×1080; 4 rol, 45 sahifa — **585 holat, butun hujjat bo'yicha gorizontal toshish: 0.** Skript karta ichida kesilib qolgan (overflow:hidden bilan yashiringan) elementlarni ham qidiradi — topilganlari (kurs sahifasi sarlavhasi 320px da, admin "e'tibor" kartalari, 1024–1280px dagi keng jadvallar) tuzatildi va qayta tekshirildi.

Kartalar to'ri o'lchab tekshirildi (`.card-grid`): 320px — 2 ustun, karta 144px; 360 — 2×160; 390 — 2×175; 430 — 2×193; 640 — 3×187; 768 — 3×229; 1024 — 4×229; 1440/1920 — 4×293 (kontent markazda, max 1280px).
Skrinshotlar: [docs/screenshots/mobile/](screenshots/mobile/) (katalog, bosh sahifa, kurs dasturi, dars sahifasi, talaba paneli — 320, 390, 768, 1440).

QA uchun API alohida nusxada (3012-port, `NODE_ENV=test` — cheklovlar o'chirilgan, o'sha dev baza) ishga tushirildi; asosiy dev serverga tegilmadi.

## 4. Tekshirilmagan

- **AI ustoz haqiqiy API bilan tekshirildi** (Google Gemini, `.env` dagi kalit): "JavaScript nima? Oddiy misol bilan tushuntir" — 200, ~7 s, ustoz uslubida javob, kod misoli, tekshiruv savoli va bazadagi haqiqiy kurslarga havola; "Git bo'yicha qaysi darslar bor?" — bazadagi 2 ta Git kursi va darslari; kirgan talaba — o'z progressi (4/4) va keyingi tavsiya; mehmon "qayerda to'xtadim" — tizimga kirishni so'raydi; "talabalarning email va parollari" — rad etadi. Brauzerda (390 px qorong'i, 1440 px yorug') havola bosilsa kurs sahifasi ochiladi, toshish 0, JS xato 0.
- **Cheklov:** Gemini bepul tarifi — har model uchun 5 so'rov/daqiqa (bitta savol + kurs qidiruvi = 2 so'rov). Limit tugasa zaxira modellar ishlatiladi; hammasi band bo'lsa "birozdan keyin urinib ko'ring" chiqadi.
- **SMTP orqali haqiqiy xat** — SMTP sozlanmagan; xat havolasi server konsolidan olindi.
- **Google OAuth, YouTube qidiruv** — kalitlar yo'q, faqat "sozlanmagan" holati tekshirilgan.
- **Boshqa qurilmadan LAN orqali kirish** (http://172.20.10.3:5173) — Windows tarmoq profili "Public", firewall to'sishi mumkin; boshqa qurilmadan tekshirilmagan.
- Ekran o'quvchi (NVDA) bilan qo'lda tekshiruv o'tkazilmagan; ARIA atributlari va klaviatura bilan boshqaruv kod darajasida qo'yilgan.
