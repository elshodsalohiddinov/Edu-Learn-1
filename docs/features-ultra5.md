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

