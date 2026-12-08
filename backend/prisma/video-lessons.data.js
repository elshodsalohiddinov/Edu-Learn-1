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

