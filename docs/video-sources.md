# Videodarslar manbalari (tekshiruv jurnali)

Bu hujjatda demo videokurslarda (`npm run seed:video-lessons`) ishlatilgan **har bir video** va u qanday tekshirilgani yozilgan.
Ro'yxatning o'zi kodda: [`backend/prisma/video-lessons.data.js`](../backend/prisma/video-lessons.data.js).

**Tekshiruv sanasi:** 2026-12-04.

## Qanday tekshirildi

1. **oEmbed (rasmiy):** `https://www.youtube.com/oembed?url=...` va `https://vimeo.com/api/oembed.json?url=...`.
   `200` bo'lsa video bor, ommaviy va egasi uni boshqa saytlarga joylashtirishga **ruxsat bergan**.
   `401/403` bo'lsa joylashtirish taqiqlangan, `404` bo'lsa video yo'q.
2. **Haqiqiy o'ynatish:** Microsoft Edge (Playwright, headless) brauzerida video rasmiy pleer
   (YouTube IFrame API, Vimeo Player SDK) orqali ochildi va ovozsiz ishga tushirildi.
   Pleer holati «playing» bo'lsa va vaqt 1.5 soniyadan oshsa, video **«Brauzerda o'ynadi: Ha»** deb belgilandi.
   Davomiylikni pleerning o'zi bergan.
3. **EduLearn ichida (E2E):** vaqtinchalik talaba ro'yxatdan o'tdi va kursga yozildi, darsni ochib «Videoni ko'rish» tugmasini bosdi.
   Ikki xizmatda video sayt ichida o'ynadi: YouTube `W6NZfCO5SIk` (2.2 s), Vimeo `420282499` (2.2 s).
   Keyin «Tugallandi» bosildi va progress saqlandi. Test akkaunti oxirida o'chirildi.

«verified» faqat 1- va 2-bosqichlardan **ikkalasi** o'tgan videoga qo'yilgan.

