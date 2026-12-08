# EduLearn — mobil moslashuv (mobile-first) hisoboti

Sana: 2026-12-04. Faqat frontend o'zgardi. Backend, API, marshrutlar va ruxsat tekshiruvlari o'zgarmadi.

## O'lchamlar tizimi

| Ekran | Kurs/dars kartalari | Konteyner chekkasi | Sarlavha |
|---|---|---|---|
| 320–639px (telefon) | **har doim 2 ustun**, oraliq 8px (400px dan 12px) | 12px (360px dan 16px) | 56px |
| 640–1023px | 3 ustun (joy ≥576px bo'lsa) | 24px | 64px |
| 1024px+ | 4 ustun (joy ≥896px bo'lsa) | 24–32px | 72px |
| 1440px+ | 4 ustun, kontent markazda (max 1280px) | — | — |

Ustunlar soni viewport bo'yicha emas, haqiqiy joy bo'yicha (`container queries`) hisoblanadi. Shuning uchun yon menyu ochiq panelda ham kartalar siqilib qolmaydi. Bir istisno bor: 640px dan tor ekranda doim 2 ustun.
Klasslar: `.card-grid-wrap` + `.card-grid` ([index.css](../frontend/src/styles/index.css)), komponent `CourseGrid` ([CourseCard.jsx](../frontend/src/components/CourseCard.jsx)).

## Nima o'zgardi

**Kurs kartasi** ([CourseCard.jsx](../frontend/src/components/CourseCard.jsx)):
- Vertikal ixcham karta. Muqova 16:10, rasm yuklanguncha joy band (sahifa "sakramaydi").
- Daraja va "Namuna" yorliqlari muqovada, yurakchani va asosiy qismini yopmaydi.
- Nom ko'pi bilan 2 qator (13px, telefonda), o'qituvchi 1 qator. Tor kartada 2 ko'rsatkich (darslar, baho), kengida ko'proq.
- Pastda 40–44px balandlikdagi "Ko'rish" / "Davom etish".
- Yurakcha: bosiladigan joy 44×44, ko'rinishi 32px.
- Karta o'z kengligiga qarab moslashadi (`@container`).
- Katalog, bosh sahifa, sevimlilar, tavsiyalar va o'qituvchi sahifasida bitta komponent ishlatiladi. Skelet ham shu to'rda.

**Talabaning "Mening kurslarim" kartasi**: progress va "Davom ettirish" bilan, telefonda 2 ustun.

**Dars sahifasi** ([Learn.jsx](../frontend/src/pages/student/Learn.jsx)):
- Videopleer bitta, to'liq kenglikda, 16:9.
- Ostida dars nomi va progress, keyin 3 tugma bitta qatorda: oldingi, "Tugatildi deb belgilash", keyingi.
- Undan keyin darslar plitkalari (telefonda 2 ustun). Plitkada raqam yoki ✓, davomiylik, video belgisi, nom (2 qator) bor; joriy dars ajratib ko'rsatiladi; yopiq dars ochilmaydi.
- 8 tadan ko'p dars bo'lsa, "Barcha darslar" tugmasi chiqadi.
- Dars matni bitta o'qishga qulay ustunda (max 72 belgi). Savol-javob va materiallar oxirida.
- Kompyuterda (≥1280px): "pleer + o'ngda darslar ro'yxati".

**Kurs sahifasi** ([CourseDetail.jsx](../frontend/src/pages/public/CourseDetail.jsx)):
- Kurs dasturi: "Kartalar / Ro'yxat" almashtirgichi (tanlov eslab qolinadi), kartalar telefonda 2 ustun.
- Sarlavha va tugmalar 320px da kesilmaydi.

**Navigatsiya**:
- Talaba: telefonda pastki menyu (Bosh sahifa, Kurslar, Sevimlilar, Kurslarim, Profil). `safe-area-inset-bottom` hisobga olinadi. Matn maydoniga yozilayotganda menyu yashiriladi, klaviaturani yopmaydi.
- O'qituvchi va admin: chapdan chiqadigan menyu (240ms), Esc bilan yopiladi.
- Sayt sarlavhasi telefonda 56px: logotip, bildirishnoma, profil va menyu. Mavzu tanlash menyu ichida.
- Admin panelida telefondagi to'q sarlavhada foydalanuvchi ismi ko'rinmas edi; tuzatildi.

**Jadvallar**: jadval joylashgan konteyner 1100px dan tor bo'lsa, har bir qator karta bo'ladi (ustun nomi chapda, qiymat o'ngda). Planshet va yon menyu ochiq noutbukda ham yon tomonga aylantirish kerak emas.

**Modal oynalar** ([Modal.jsx](../frontend/src/components/Modal.jsx)): telefonda pastdan chiqadigan, deyarli to'liq ekranli oyna (92dvh). Sarlavha va "Yopish" tugmasi yuqorida qotib turadi. Kompyuterda markazda chiqadi.

**Boshqa o'zgarishlar**:
- Bosh sahifa: telefonda sarlavha 28–32px va bitta asosiy tugma; bo'limlar orasidagi bo'sh joy qisqardi.
- KPI kartalari telefonda 2 ustun.
- Email ogohlantirishi ixchamlashdi.
- Filtrlar paneli (bottom sheet) uchun `safe-area` qo'shildi; filtrlar URL da saqlanadi.
- AI paneli telefonda to'liq ekran (`dvh`) bo'ladi.

**Animatsiyalar**:
- Faqat `transform`/`opacity` animatsiya qilinadi: karta ustiga kelganda 200ms, bosilganda 100ms, menyu 200ms, drawer 240ms, panel/modal 220ms.
- `prefers-reduced-motion` yoqilgan bo'lsa hammasi o'chadi.
- Hover faqat sichqonchali qurilmada ishlaydi (Tailwind 4); muhim amallar hoverga bog'liq emas.

## Tekshiruv

- Edge (headless) da 13 o'lcham × 4 rol × 45 sahifa = **585 holat**, gorizontal toshish **0**. Karta ichida kesilgan element qolmadi.
- Kartalar o'lchab tekshirildi: 320px da 2 ustun × 144px; 640px da 3 ustun; 1024px da 4 ustun.
- Testlar: frontend 34/34, build xatosiz, e2e rollar testi 36/36. Backend o'zgarmagan (oldingi natija 166/166).
- Skrinshotlar: [screenshots/mobile/](screenshots/mobile/).

## Tekshirilmagan / cheklovlar

- Haqiqiy telefonda (iOS Safari, Android Chrome) tekshirilmagan, faqat brauzer emulyatsiyasida. Klaviatura ochilganda pastki menyuning yashirinishi kod darajasida qilingan, haqiqiy qurilmada sinalmagan.
- Google OAuth tugmasi kalit sozlanmaganligi sababli haqiqiy kirish bilan tekshirilmagan; sahifa joylashuvi tekshirildi.
- Sevimlilar sahifasi QA talabasida bo'sh edi, shuning uchun bo'sh holat tekshirildi. To'r katalog bilan bir xil komponent (`CourseGrid`).
