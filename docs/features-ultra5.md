# EduLearn ULTRA 5.0 — imkoniyatlar

Har bir bo'limda: nima qilindi, qanday ishlaydi va nimasi cheklangan. "Sozlash kerak" — kod tayyor, lekin tashqi kalit kerak.

## 1. Videodarslar
- 7 ta namuna kurs, 27 ta video (26 YouTube, 1 Vimeo). Har biri uch bosqichda tekshirilgan: rasmiy oEmbed, brauzerda haqiqiy o'ynatish, EduLearn ichida E2E. Manbalar va rad etilganlar: [video-sources.md](video-sources.md).
- `npm run seed:video-lessons --prefix backend` — takror ishga tushirish xavfsiz (slug va videoId bo'yicha upsert). Productionda `--force` siz ishlamaydi.
- Pleer: avval muqova, bosilganda iframe (`youtube-nocookie`, Vimeo `dnt=1`). iframe manzili faqat provider + ID dan yasaladi. Video o'chirilgan yoki joylashtirish taqiqlangan bo'lsa — "Video ishlamadi" + "Manbada ochish".
- O'qituvchi formasida havola darhol tekshiriladi (mavjudmi, joylashtirish mumkinmi); "Video izlash" — `YOUTUBE_API_KEY` bo'lsa.

## 2. Qidiruv
- Bir nechta so'z (AND), har biri kurs nomi, tavsif, kategoriya, o'qituvchi ismi, dars nomi va video muallifida qidiriladi. Kirillcha yozilsa lotinchasi ham qidiriladi.
- `%` va `_` ekranlanadi. "Faqat videodarsli" filtri. Telefonda filtrlar pastdan chiqadigan panelda; filtrlar brauzer tarixiga yoziladi (Orqaga tugmasi ishlaydi).

## 3. Savol-javob (dars ostida)
- Talaba savol beradi (email tasdiqlangan bo'lishi kerak), o'qituvchi javob beradi, har ikkisiga bildirishnoma. O'qituvchida "Savol-javob" sahifasi — barcha kurslardagi savollar, "javob kutmoqda" filtri.
- Moderatsiya (yashirish), muallif 15 daqiqa ichida javobsiz savolni tahrirlay oladi.

## 4. Dars materiallari
- Fayl (10 MB, 11 ta format; kengaytma + MIME + fayl imzosi) yoki https havola. Fayl tasodifiy nom bilan `backend/uploads/materials` da (gitga kirmaydi), yuklab olish faqat API orqali va kirish huquqi bilan.

## 5. Testlar va sertifikatlar
- 4 variantli savollar, bitta to'g'ri javob. O'tish bali, urinishlar soni, vaqt chegarasi — hammasi serverda hisoblanadi; sahifa yangilansa urinish davom etadi.
- To'g'ri javoblar topshirishdan oldin hech qachon yuborilmaydi; keyin ham faqat o'tganda yoki urinishlar tugaganda ko'rsatiladi.
- Talabalar topshirgan testning savollarini o'zgartirib bo'lmaydi (eski natijalar buzilmasin).
- Sertifikat: barcha darslar + yakuniy test (bo'lsa). PDF — A4, DejaVu shrifti (oʻ, gʻ, kirill harflari to'g'ri). Ochiq tekshirish sahifasi: `/certificates/verify/EL-XXXX-XXXX-XXXX` (email ko'rsatilmaydi).
- Bu EduLearn ichki sertifikati, davlat namunasidagi hujjat emas (PDF da yozilgan).

## 6. Baholar va sharhlar
- Faqat kursga yozilgan talaba, bitta kursga bitta sharh (tahrirlanadi). O'rtacha baho katalog kartasi va kurs sahifasida; bo'lmasa "Hali baho yo'q". Kurs egasi sharhni yashira oladi — yashirilgan sharh o'rtachaga kirmaydi.

## 7. Bildirishnomalar
- Sarlavhada qo'ng'iroqcha (30 soniyada yangilanadi, faqat sahifa ochiq turganda), ro'yxat sahifasi, "hammasini o'qildi". Hodisalar: yangi dars, savol, javob, yozilish, rol o'zgarishi/ariza qarori, test natijasi, sertifikat. Takroriy xabarlar `dedupeKey` bilan oldi olinadi.

## 8. Email tasdiqlash
- Ro'yxatdan o'tganda 24 soatlik bir martalik havola (bazada faqat hash). Panelda ogohlantirish va "Xatni qayta yuborish" (60 soniya kutish).
- **SOZLASH KERAK:** SMTP. Sozlanmagan bo'lsa development'da havola server konsoliga chiqadi; foydalanuvchiga "xat yuborilmadi" deb halol aytiladi.
- Bu funksiyadan oldin ro'yxatdan o'tganlar "tasdiqlangan" deb belgilandi (migratsiya).

## 9. AI yordamchi
- Anthropic Claude API (`@anthropic-ai/sdk`, model `claude-opus-5-5`, `effort: low`, xavfsizlik rad etsa server tomonidagi fallback). Dars sahifasida yon panel (telefonda to'liq ekran) va alohida sahifa. Tugmalar: "Mavzuni tushuntir", "Test tuzib ber", "O'qish rejasini tuz", "Yana misol", "Kurs tavsiya qil".
- Kontekst: kurs, darslar ro'yxati, joriy dars matni, talaba progressi — kirish huquqi tekshirilgandan keyin. Kurs tavsiyalari bazadan (AI o'ylab topgan havola emas). Javob xavfsiz markdown bilan ko'rsatiladi (HTML bajarilmaydi, havolalar bosilmaydi).
- **SOZLASH KERAK:** `AI_API_KEY`. Kalit yo'q — "AI yordamchi hozircha sozlanmagan", hech qanday soxta javob yo'q. Haqiqiy API bilan javob olish **tekshirilmagan** (kalit yo'q); avtomatik testlar soxta mijoz bilan so'rov shaklini va xatolarni tekshiradi.

## 10. Statistika
- Talaba: Progress sahifasida 14 kunlik faollik grafigi, ketma-ket kunlar, testlar, sertifikatlar.
- O'qituvchi: "Statistika" — talabalar, o'rtacha progress, tugatganlar, 6 oylik yozilishlar, kurslar kesimida jadval, test o'tish ulushi, o'rtacha baho.
- Admin: mavjud statistika + "Tizim holati" (baza, papka, integratsiyalar — kalitlarsiz).
- Hamma raqam bazadan; ma'lumot yo'q bo'lsa — bo'sh holat matni. Grafik ostida "Jadval ko'rinishi".

## 11. Qorong'i mavzu
- Yorug' / Qorong'i / Tizim — foydalanuvchi menyusida va sayt sarlavhasida. Tanlov saqlanadi, sahifa ochilishida "oq chaqnash" yo'q. Asosiy rang #4F46E5 o'zgarmaydi; grafik rangi qorong'i fonda #818CF8 (kontrast tekshirilgan).

## 12. Xavfsizlik
- Har bir yangi endpoint: autentifikatsiya → rol → cheklov → validatsiya (Zod) → resursga egalik (IDOR) tekshiruvi.
- Parol tiklash/almashtirishda barcha eski sessiyalar bekor (`tokenVersion`).
- Cheklovlar: savol-javob/sharh, AI (10 daqiqada 20), email (15 daqiqada 5), video tekshiruvi.
- CSP: iframe faqat YouTube/Vimeo. Foydalanuvchi matni hech qachon HTML sifatida chiqarilmaydi.
