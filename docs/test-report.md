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

