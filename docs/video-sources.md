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

## Tasdiqlangan videolar (27 ta: YouTube 26, Vimeo 1)

### HTML va CSS: videokurs (`demo-html-css-video`)

| # | Video (asl nomi) | Muallif | Manba | Til | Davomiylik | oEmbed | Brauzerda o'ynadi | Holat |
|---|---|---|---|---|---|---|---|---|
| 1 | [Learn HTML5 and CSS3 From Scratch - Full Course](https://www.youtube.com/watch?v=mU6anWqZJcc) | freeCodeCamp.org | YouTube | Inglizcha | 11 soat 31 daq | 200 | Ha (1.6 s) | **verified** |
| 2 | [HTML Full Course - Build a Website Tutorial](https://www.youtube.com/watch?v=pQN-pnXPaVg) | freeCodeCamp.org | YouTube | Inglizcha | 2 soat 3 daq | 200 | Ha (1.8 s) | **verified** |
| 3 | [CSS Tutorial – Full Course for Beginners](https://www.youtube.com/watch?v=OXGznpKZ_sA) | freeCodeCamp.org | YouTube | Inglizcha | 11 soat 8 daq | 200 | Ha (1.6 s) | **verified** |
| 4 | [CSS Tutorial - Zero to Hero (Complete Course)](https://www.youtube.com/watch?v=1Rs2ND1ryYc) | freeCodeCamp.org | YouTube | Inglizcha | 6 soat 19 daq | 200 | Ha (2.4 s) | **verified** |
| 5 | [Coding From Scratch - Live CSS Coding Example](https://vimeo.com/420282499) | Woz U | Vimeo | Inglizcha | 9 daq | 200 | Ha (2.3 s) | **verified** |

### JavaScript: boshlang'ichlar uchun videokurs (`demo-javascript-video`)

| # | Video (asl nomi) | Muallif | Manba | Til | Davomiylik | oEmbed | Brauzerda o'ynadi | Holat |
|---|---|---|---|---|---|---|---|---|
| 1 | [JavaScript Course for Beginners – Your First Step to Web Development](https://www.youtube.com/watch?v=W6NZfCO5SIk) | Programming with Mosh | YouTube | Inglizcha | 48 daq | 200 | Ha (1.6 s) | **verified** |
| 2 | [JavaScript Crash Course For Beginners](https://www.youtube.com/watch?v=hdI2bqOjy3c) | Traversy Media | YouTube | Inglizcha | 1 soat 41 daq | 200 | Ha (2.5 s) | **verified** |
| 3 | [Learn JavaScript - Full Course for Beginners](https://www.youtube.com/watch?v=PkZNo7MFNFg) | freeCodeCamp.org | YouTube | Inglizcha | 3 soat 27 daq | 200 | Ha (2.2 s) | **verified** |
| 4 | [JavaScript Programming - Full Course](https://www.youtube.com/watch?v=jS4aFq5-91M) | freeCodeCamp.org | YouTube | Inglizcha | 7 soat 44 daq | 200 | Ha (1.5 s) | **verified** |

### Python: boshlang'ichlar uchun videokurs (`demo-python-video`)

| # | Video (asl nomi) | Muallif | Manba | Til | Davomiylik | oEmbed | Brauzerda o'ynadi | Holat |
|---|---|---|---|---|---|---|---|---|
| 1 | [Python for Beginners - Learn Coding with Python in 1 Hour](https://www.youtube.com/watch?v=kqtD5dpn9C8) | Programming with Mosh | YouTube | Inglizcha | 1 soat 0 daq | 200 | Ha (1.7 s) | **verified** |
| 2 | [Learn Python - Full Course for Beginners [Tutorial]](https://www.youtube.com/watch?v=rfscVS0vtbw) | freeCodeCamp.org | YouTube | Inglizcha | 4 soat 27 daq | 200 | Ha (2.5 s) | **verified** |
| 3 | [Python for Beginners – Full Course [Programming Tutorial]](https://www.youtube.com/watch?v=eWRfhZUzrAc) | freeCodeCamp.org | YouTube | Inglizcha | 4 soat 40 daq | 200 | Ha (1.6 s) | **verified** |
| 4 | [Python Full Course for Beginners](https://www.youtube.com/watch?v=_uQrJ0TkZlc) | Programming with Mosh | YouTube | Inglizcha | 6 soat 14 daq | 200 | Ha (1.7 s) | **verified** |

### React asoslari: videokurs (`demo-react-video`)

| # | Video (asl nomi) | Muallif | Manba | Til | Davomiylik | oEmbed | Brauzerda o'ynadi | Holat |
|---|---|---|---|---|---|---|---|---|
| 1 | [React Tutorial for Beginners](https://www.youtube.com/watch?v=SqcY0GlETPk) | Programming with Mosh | YouTube | Inglizcha | 1 soat 20 daq | 200 | Ha (2.4 s) | **verified** |
| 2 | [React JS Crash Course](https://www.youtube.com/watch?v=w7ejDZ8SWv8) | Traversy Media | YouTube | Inglizcha | 1 soat 49 daq | 200 | Ha (2.2 s) | **verified** |
| 3 | [React JS - React Tutorial for Beginners](https://www.youtube.com/watch?v=Ke90Tje7VS0) | Programming with Mosh | YouTube | Inglizcha | 2 soat 25 daq | 200 | Ha (1.6 s) | **verified** |
| 4 | [React Course - Beginner's Tutorial for React JavaScript Library [2022]](https://www.youtube.com/watch?v=bMknfKXIFA8) | freeCodeCamp.org | YouTube | Inglizcha | 11 soat 55 daq | 200 | Ha (1.6 s) | **verified** |

### SQL va PostgreSQL: videokurs (`demo-sql-postgresql-video`)

| # | Video (asl nomi) | Muallif | Manba | Til | Davomiylik | oEmbed | Brauzerda o'ynadi | Holat |
|---|---|---|---|---|---|---|---|---|
| 1 | [SQL Tutorial - Full Database Course for Beginners](https://www.youtube.com/watch?v=HXV3zeQKqGY) | freeCodeCamp.org | YouTube | Inglizcha | 4 soat 21 daq | 200 | Ha (2.3 s) | **verified** |
| 2 | [SQL Course for Beginners [Full Course]](https://www.youtube.com/watch?v=7S_tz1z_5bA) | Programming with Mosh | YouTube | Inglizcha | 3 soat 10 daq | 200 | Ha (2.4 s) | **verified** |
| 3 | [PostgreSQL Tutorial for Beginners](https://www.youtube.com/watch?v=SpfIwlAYaKk) | freeCodeCamp.org | YouTube | Inglizcha | 2 soat 53 daq | 200 | Ha (2.4 s) | **verified** |
| 4 | [Learn PostgreSQL Tutorial - Full Course for Beginners](https://www.youtube.com/watch?v=qw--VYLpxG4) | freeCodeCamp.org | YouTube | Inglizcha | 4 soat 20 daq | 200 | Ha (1.6 s) | **verified** |

### UI/UX va Figma: videokurs (`demo-ui-ux-figma-video`)

| # | Video (asl nomi) | Muallif | Manba | Til | Davomiylik | oEmbed | Brauzerda o'ynadi | Holat |
|---|---|---|---|---|---|---|---|---|
| 1 | [Figma UI Design Tutorial: Get Started in Just 24 Minutes!](https://www.youtube.com/watch?v=FTFaQWZBqQ8) | AJ&Smart | YouTube | Inglizcha | 24 daq | 200 | Ha (2.3 s) | **verified** |
| 2 | [Figma Tutorial for Beginners](https://www.youtube.com/watch?v=ezldKx-jPag) | Kevin Stratvert | YouTube | Inglizcha | 1 soat 13 daq | 200 | Ha (2.4 s) | **verified** |
| 3 | [UI / UX Design Tutorial – Wireframe, Mockup & Design in Figma](https://www.youtube.com/watch?v=c9Wg6Cb_YlU) | freeCodeCamp.org | YouTube | Inglizcha | 1 soat 26 daq | 200 | Ha (2.3 s) | **verified** |
| 4 | [Figma Tutorial for UI Design - Course for Beginners](https://www.youtube.com/watch?v=jwCmIBJ8Jtc) | freeCodeCamp.org | YouTube | Inglizcha | 10 soat 17 daq | 200 | Ha (2.4 s) | **verified** |

### Git va GitHub: videokurs (`demo-git-github-video`)

| # | Video (asl nomi) | Muallif | Manba | Til | Davomiylik | oEmbed | Brauzerda o'ynadi | Holat |
|---|---|---|---|---|---|---|---|---|
| 1 | [Git Tutorial for Beginners: Learn Git in 1 Hour](https://www.youtube.com/watch?v=8JJ101D3knE) | Programming with Mosh | YouTube | Inglizcha | 1 soat 9 daq | 200 | Ha (2.4 s) | **verified** |
| 2 | [Git and GitHub for Beginners - Crash Course](https://www.youtube.com/watch?v=RGOj5yH7evk) | freeCodeCamp.org | YouTube | Inglizcha | 1 soat 9 daq | 200 | Ha (2.4 s) | **verified** |

## Rad etilgan / ishlatilmagan nomzodlar

| Video | Natija | Sabab |
|---|---|---|
| [YouTube G3e-cpL7ofc](https://www.youtube.com/watch?v=G3e-cpL7ofc) | oEmbed 401, pleer xatosi 150 | Egasi joylashtirishni taqiqlagan. Faqat «Video ishlamadi» holatini tekshirish uchun ishlatildi |
| [YouTube kMT54MPz9iM](https://www.youtube.com/watch?v=kMT54MPz9iM) | oEmbed 404 | Video topilmadi |
| [YouTube xAimadkTWCs](https://www.youtube.com/watch?v=xAimadkTWCs) | oEmbed 401 | Joylashtirish taqiqlangan |
| [Vimeo 165468093](https://vimeo.com/165468093) | oEmbed 200, lekin brauzerda **o'ynamadi** | Ehtimol domen bo'yicha cheklov (Vimeo domain privacy). Ishlatilmadi |
| [Vimeo 678158117](https://vimeo.com/678158117), [159989046](https://vimeo.com/159989046) | oEmbed 404 | Video yo'q yoki yopiq |

Qo'shimcha tasdiqlangan, lekin seed'ga kiritilmagan Figma videolari: `HoKD1qIcchQ`, `WqWldGvZdNw`, `zbVrPZeXZc0`, `G2SacVzoqCs`, `iNXO24JFZy8`.
Ular oEmbed 200 bergan, lekin brauzerda o'ynatib tekshirilmagan.

## Muhim eslatmalar

- Videolar **asl mualliflarniki** (freeCodeCamp.org, Programming with Mosh, Traversy Media, AJ&Smart, Kevin Stratvert, Woz U).
  EduLearn ularni yuklab olmaydi va nusxalamaydi, faqat rasmiy pleer orqali ko'rsatadi. Har bir darsda manba, muallif va «Manbada ochish» havolasi bor.
- Barcha videolar **ingliz tilida**. Kurs va dars tavsiflari o'zbekcha, lekin o'zbekcha ovoz yo'q (darsda «Video tili: Inglizcha» deb yozilgan).
- Video keyinchalik o'chirilishi yoki yopilishi mumkin. Unda plyer «Video ishlamadi» deb halol xabar beradi.
  Ro'yxatni vaqti-vaqti bilan qayta tekshiring.
- Demo kurslar `isDemo = true` bilan belgilangan (katalogda «Namuna» belgisi chiqadi) va alohida
  `demo.oqituvchi@edulearn.uz` akkauntiga tegishli. Haqiqiy o'qituvchilarning kurslariga tegilmagan.
- `seed:video-lessons` productionda `--force` bayrog'isiz ishlamaydi.

## Qo'lda qayta tekshirish

```powershell
# 1) oEmbed (200 bo'lishi kerak)
curl "https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=PkZNo7MFNFg"
# 2) Saytda: talaba sifatida demo kursga yoziling, darsni oching, «Videoni ko'rish» tugmasini bosing,
#    video sahifaning o'zida o'ynashi va pastida «Manba: ...» chiqishi kerak.
```
