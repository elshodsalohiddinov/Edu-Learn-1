// Demo videokurslar uchun TEKSHIRILGAN videolar ro'yxati.
// Har bir video 2026-12-04 da tekshirilgan:
//   1) rasmiy oEmbed javobi 200 (video bor, ommaviy, saytga joylashtirish ruxsat etilgan);
//   2) Microsoft Edge brauzerida iframe ichida haqiqatan o'ynadi (IFrame API holati "playing", vaqt > 1.5 s).
// Davomiylik (seconds) — pleer o'zi bergan qiymat. Batafsil: docs/video-sources.md
// Yangi video qo'shishdan oldin uni xuddi shunday tekshiring — ID'larni taxmin qilib yozmang.

const yt = (videoId, videoTitle, videoAuthor, seconds, title, content) => ({
  provider: 'YOUTUBE', videoId, url: `https://www.youtube.com/watch?v=${videoId}`, videoTitle, videoAuthor, seconds, title, content, videoLanguage: 'en',
});
const vimeo = (videoId, videoTitle, videoAuthor, seconds, title, content) => ({
  provider: 'VIMEO', videoId, url: `https://vimeo.com/${videoId}`, videoTitle, videoAuthor, seconds, title, content, videoLanguage: 'en',
});

const NOTE = "Video tili: inglizcha. O'zbekcha ovoz yo'q — tushunmagan joylaringizni «Savol-javob» bo'limida so'rang.";

module.exports = [
  {
    slug: 'demo-html-css-video',
    title: 'HTML va CSS: videokurs',
    category: 'dasturlash',
    level: 'BEGINNER',
    shortDescription: "freeCodeCamp va Woz U videodarslari asosida HTML va CSS asoslari.",
    description: "Veb-sahifa qanday tuziladi: HTML teglari, CSS bilan bezash, Flexbox va Grid.\n\nKurs ochiq (bepul) videodarslar asosida tuzilgan. " + NOTE,
    lessons: [
      yt('mU6anWqZJcc', 'Learn HTML5 and CSS3 From Scratch - Full Course', 'freeCodeCamp.org', 41452, 'HTML5 va CSS3 noldan: to\'liq kurs', "HTML5 va CSS3 ni noldan o'rganish: teglar, atributlar, selektorlar, rang va shriftlar, sahifa joylashuvi. Video uzun — bo'limlarga bo'lib ko'ring."),
      yt('pQN-pnXPaVg', 'HTML Full Course - Build a Website Tutorial', 'freeCodeCamp.org', 7351, 'HTML: birinchi veb-sayt', "HTML yordamida oddiy veb-sayt yaratish: sarlavhalar, ro'yxatlar, havolalar, rasmlar va formalar."),
      yt('OXGznpKZ_sA', 'CSS Tutorial – Full Course for Beginners', 'freeCodeCamp.org', 40090, 'CSS: boshlang\'ichlar uchun to\'liq kurs', "CSS asoslari: box model, display, position, Flexbox, Grid va moslashuvchan dizayn."),
      yt('1Rs2ND1ryYc', 'CSS Tutorial - Zero to Hero (Complete Course)', 'freeCodeCamp.org', 22718, 'CSS: noldan yuqori darajagacha', "CSS ni amaliy misollar bilan chuqurroq o'rganish: animatsiyalar, o'zgaruvchilar va real loyiha."),
      vimeo('420282499', 'Coding From Scratch - Live CSS Coding Example', 'Woz U', 567, 'CSS amaliyot: jonli kodlash (Vimeo)', "Qisqa amaliy dars: CSS qoidalari qanday yoziladi va sahifaga qanday ta'sir qiladi."),
    ],
  },
  {
    slug: 'demo-javascript-video',
    title: "JavaScript: boshlang'ichlar uchun videokurs",
    category: 'dasturlash',
    level: 'BEGINNER',
    shortDescription: "O'zgaruvchilar, funksiyalar, massivlar va DOM — ochiq videodarslar asosida.",
    description: "JavaScript dasturlash tilining asoslari: o'zgaruvchilar, shartlar, sikllar, funksiyalar, obyektlar va brauzerda ishlash.\n\n" + NOTE,
    lessons: [
      yt('W6NZfCO5SIk', 'JavaScript Course for Beginners – Your First Step to Web Development', 'Programming with Mosh', 2897, 'JavaScript bilan birinchi qadam', "JavaScript nima, u qayerda ishlaydi va birinchi dasturni qanday yozish kerak — 48 daqiqalik kirish darsi."),
      yt('hdI2bqOjy3c', 'JavaScript Crash Course For Beginners', 'Traversy Media', 6030, 'JavaScript tezkor kursi', "Asosiy sintaksis, massivlar, obyektlar, sikllar va DOM bilan ishlash bir darsda."),
      yt('PkZNo7MFNFg', 'Learn JavaScript - Full Course for Beginners', 'freeCodeCamp.org', 12403, 'JavaScript: to\'liq kurs', "JavaScript asoslarini bosqichma-bosqich, ko'plab kichik mashqlar bilan o'rganish."),
      yt('jS4aFq5-91M', 'JavaScript Programming - Full Course', 'freeCodeCamp.org', 27860, 'JavaScript dasturlash: chuqurroq', "Dasturlash tafakkuri, murakkabroq misollar va kichik loyihalar orqali JavaScript."),
    ],
  },
  {
    slug: 'demo-python-video',
    title: "Python: boshlang'ichlar uchun videokurs",
    category: 'dasturlash',
    level: 'BEGINNER',
    shortDescription: "Python asoslari: o'zgaruvchilar, shartlar, sikllar va funksiyalar.",
    description: "Python — o'rganish uchun eng qulay tillardan biri. Kursda asosiy tushunchalar va kichik dasturlar.\n\n" + NOTE,
    lessons: [
      yt('kqtD5dpn9C8', 'Python for Beginners - Learn Coding with Python in 1 Hour', 'Programming with Mosh', 3606, 'Python 1 soatda: kirish', "Python o'rnatish, birinchi dastur, o'zgaruvchilar, shartlar va sikllar — 1 soatlik kirish."),
      yt('rfscVS0vtbw', 'Learn Python - Full Course for Beginners [Tutorial]', 'freeCodeCamp.org', 16012, 'Python: to\'liq kurs', "Python asoslari: ma'lumot turlari, ro'yxatlar, lug'atlar, funksiyalar, fayllar va sinflar."),
      yt('eWRfhZUzrAc', 'Python for Beginners – Full Course [Programming Tutorial]', 'freeCodeCamp.org', 16800, 'Python: amaliy mashqlar bilan', "Python'ni ko'plab amaliy misollar va kichik loyihalar orqali o'rganish."),
      yt('_uQrJ0TkZlc', 'Python Full Course for Beginners', 'Programming with Mosh', 22447, 'Python: chuqurroq kurs', "Python bo'yicha kengroq kurs: modullar, paketlar va real loyihalar."),
    ],
  },
  {
    slug: 'demo-react-video',
    title: 'React asoslari: videokurs',
    category: 'dasturlash',
    level: 'INTERMEDIATE',
    shortDescription: "Komponentlar, props, state va hook'lar — ochiq videodarslar asosida.",
    description: "React bilan zamonaviy foydalanuvchi interfeysi yaratish. Avval JavaScript asoslarini bilish tavsiya etiladi.\n\n" + NOTE,
    lessons: [
      yt('SqcY0GlETPk', 'React Tutorial for Beginners', 'Programming with Mosh', 4804, 'React: boshlang\'ichlar uchun', "React nima, komponent qanday yoziladi, props va state — 1 soat 20 daqiqalik kirish."),
      yt('w7ejDZ8SWv8', 'React JS Crash Course', 'Traversy Media', 6527, 'React tezkor kursi', "Kichik loyiha orqali React: komponentlar, hook'lar va ma'lumot bilan ishlash."),
      yt('Ke90Tje7VS0', 'React JS - React Tutorial for Beginners', 'Programming with Mosh', 8727, 'React: amaliy misollar', "React komponentlari, hodisalar va ro'yxatlarni ko'rsatish amaliy misollarda."),
      yt('bMknfKXIFA8', "React Course - Beginner's Tutorial for React JavaScript Library [2022]", 'freeCodeCamp.org', 42927, 'React: to\'liq kurs', "Bir nechta loyiha orqali React'ni to'liq o'rganish (uzun kurs, bo'limlarga bo'lib ko'ring)."),
    ],
  },
  {
    slug: 'demo-sql-postgresql-video',
    title: 'SQL va PostgreSQL: videokurs',
    category: 'dasturlash',
    level: 'BEGINNER',
    shortDescription: "Ma'lumotlar bazasi, SELECT, JOIN va PostgreSQL bilan ishlash.",
    description: "Ma'lumotlar bazasi nima, jadvallar qanday tuziladi, SQL so'rovlari va PostgreSQL amaliyoti.\n\n" + NOTE,
    lessons: [
      yt('HXV3zeQKqGY', 'SQL Tutorial - Full Database Course for Beginners', 'freeCodeCamp.org', 15639, 'SQL: ma\'lumotlar bazasi kursi', "Ma'lumotlar bazasi tushunchasi, jadval yaratish, SELECT, WHERE, JOIN va boshqa asosiy so'rovlar."),
      yt('7S_tz1z_5bA', 'SQL Course for Beginners [Full Course]', 'Programming with Mosh', 11419, 'SQL: boshlang\'ichlar uchun', "SQL so'rovlarini aniq misollar bilan yozish: filtrlash, saralash, guruhlash."),
      yt('SpfIwlAYaKk', 'PostgreSQL Tutorial for Beginners', 'freeCodeCamp.org', 10406, 'PostgreSQL bilan tanishuv', "PostgreSQL o'rnatish va unda jadvallar, so'rovlar bilan ishlash."),
      yt('qw--VYLpxG4', 'Learn PostgreSQL Tutorial - Full Course for Beginners', 'freeCodeCamp.org', 15574, 'PostgreSQL: to\'liq kurs', "PostgreSQL'ni chuqurroq o'rganish: kalitlar, bog'lanishlar, indekslar."),
    ],
  },
  {
    slug: 'demo-ui-ux-figma-video',
    title: 'UI/UX va Figma: videokurs',
    category: 'dizayn',
    level: 'BEGINNER',
    shortDescription: "Wireframe, maket va Figma'da interfeys dizayni.",
    description: "Foydalanuvchi interfeysi dizayni asoslari va Figma dasturida amaliy ish.\n\n" + NOTE,
    lessons: [
      yt('FTFaQWZBqQ8', 'Figma UI Design Tutorial: Get Started in Just 24 Minutes!', 'AJ&Smart', 1463, 'Figma: 24 daqiqada boshlash', "Figma interfeysi, freym, shakl va matn bilan ishlash — tezkor kirish."),
      yt('ezldKx-jPag', 'Figma Tutorial for Beginners', 'Kevin Stratvert', 4397, 'Figma: boshlang\'ichlar uchun', "Figma'da birinchi dizaynni noldan yaratish bosqichma-bosqich."),
      yt('c9Wg6Cb_YlU', 'UI / UX Design Tutorial – Wireframe, Mockup & Design in Figma', 'freeCodeCamp.org', 5181, 'UI/UX: wireframe va maket', "Wireframe, mockup va tayyor dizayn — UI/UX jarayoni Figma misolida."),
      yt('jwCmIBJ8Jtc', 'Figma Tutorial for UI Design - Course for Beginners', 'freeCodeCamp.org', 37011, 'Figma: UI dizayn kursi', "Figma'da interfeys dizayni bo'yicha to'liq kurs: komponentlar, auto layout, prototip."),
    ],
  },
  {
    slug: 'demo-git-github-video',
    title: 'Git va GitHub: videokurs',
    category: 'dasturlash',
    level: 'BEGINNER',
    shortDescription: "Versiyalarni boshqarish: commit, branch, merge va GitHub.",
    description: "Git yordamida kod tarixini saqlash va GitHub'da jamoa bilan ishlash.\n\n" + NOTE,
    lessons: [
      yt('8JJ101D3knE', 'Git Tutorial for Beginners: Learn Git in 1 Hour', 'Programming with Mosh', 4153, 'Git 1 soatda', "Git nima, repozitoriy, commit, branch va merge — 1 soatlik kirish."),
      yt('RGOj5yH7evk', 'Git and GitHub for Beginners - Crash Course', 'freeCodeCamp.org', 4110, 'Git va GitHub: tezkor kurs', "GitHub'da repozitoriy ochish, push/pull, pull request bilan ishlash."),
    ],
  },
];
