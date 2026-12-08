// Video havolasini tekshirish: faqat YouTube va Vimeo qabul qilinadi.
// Bazaga asl havola + xizmat nomi + video ID saqlanadi. Iframe manzili keyin faqat shu ID dan yasaladi,
// shuning uchun foydalanuvchi kiritgan ixtiyoriy URL hech qachon iframe'ga tushmaydi (XSS'dan himoya).

// YouTube video ID: aynan 11 belgi — harf, raqam, "-" va "_"
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID = /^\d{6,12}$/;

const YOUTUBE_HOSTS = new Set(['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com']);

function hostOf(u) {
  return u.hostname.toLowerCase().replace(/^www\./, '');
}

// Havoladan { provider, videoId } ni ajratadi. Qo'llab-quvvatlanmasa null qaytaradi.
function parseVideoUrl(raw) {
  let u;
  try {
    u = new URL(String(raw).trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = hostOf(u);
  const parts = u.pathname.split('/').filter(Boolean);

  let id = null;
  if (host === 'youtu.be') {
    id = parts[0]; // youtu.be/ID
  } else if (YOUTUBE_HOSTS.has(host)) {
    if (parts[0] === 'watch') id = u.searchParams.get('v'); // youtube.com/watch?v=ID
    else if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) id = parts[1]; // /shorts/ID, /embed/ID
  }
  if (id !== null) return YOUTUBE_ID.test(id || '') ? { provider: 'YOUTUBE', videoId: id } : null;

  if (host === 'vimeo.com') id = parts[0]; // vimeo.com/123456789
  else if (host === 'player.vimeo.com' && parts[0] === 'video') id = parts[1];
  if (id && VIMEO_ID.test(id)) return { provider: 'VIMEO', videoId: id };

  return null;
}

// Bazaga yoziladigan maydonlar. Bo'sh qiymat (null/"") — darsdan videoni olib tashlash.
function videoFields(raw) {
  if (raw === undefined) return {};
  if (raw === null || raw === '') return { originalVideoUrl: null, videoProvider: null, videoId: null };
  const parsed = parseVideoUrl(raw);
  return { originalVideoUrl: String(raw).trim(), videoProvider: parsed.provider, videoId: parsed.videoId };
}

module.exports = { parseVideoUrl, videoFields, YOUTUBE_ID };
