// Video haqida ma'lumot olish (nomi, muallifi, rasm) va YouTube qidiruvi.
//
// Xavfsizlik (SSRF yo'q): server hech qachon foydalanuvchi bergan ixtiyoriy URL'ga so'rov yubormaydi.
// So'rov faqat ikki rasmiy manzilga ketadi (YouTube oEmbed va Vimeo oEmbed) va ularga
// faqat tekshirilgan provider + videoId dan yasalgan havola beriladi.
const config = require('../config/env');

const TIMEOUT_MS = 6000;
const CACHE_MS = 60 * 60 * 1000; // 1 soat
const cache = new Map();

function cached(key, loader) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = loader().then((v) => {
    // Tarmoq xatosi keshlanmaydi — keyingi urinishda qayta tekshiriladi
    if (v?.checked === false) cache.delete(key);
    return v;
  });
  cache.set(key, { value, expires: Date.now() + CACHE_MS });
  if (cache.size > 500) cache.delete(cache.keys().next().value);
  return value;
}

const canonicalUrl = (provider, videoId) => (provider === 'YOUTUBE'
  ? `https://www.youtube.com/watch?v=${videoId}`
  : `https://vimeo.com/${videoId}`);

const thumbnailOf = (provider, videoId, fromApi) => fromApi
  || (provider === 'YOUTUBE' ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);

// oEmbed javobi: 200 — video bor va saytga joylashtirish (embed) ruxsat etilgan;
// 401/403 — egasi joylashtirishni taqiqlagan yoki video yopiq; 404 — video yo'q.
async function fetchOembed(provider, videoId) {
  const target = encodeURIComponent(canonicalUrl(provider, videoId));
  const endpoint = provider === 'YOUTUBE'
    ? `https://www.youtube.com/oembed?format=json&url=${target}`
    : `https://vimeo.com/api/oembed.json?url=${target}`;
  let res;
  try {
    res = await fetch(endpoint, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'user-agent': 'EduLearn/1.0' } });
  } catch {
    return { checked: false, embeddable: null, reason: 'NETWORK' };
  }
  if (res.status === 401 || res.status === 403) return { checked: true, embeddable: false, reason: 'EMBED_DISABLED' };
  if (res.status === 404 || res.status === 400) return { checked: true, embeddable: false, reason: 'NOT_FOUND' };
  if (!res.ok) return { checked: false, embeddable: null, reason: 'PROVIDER_ERROR' };
  const d = await res.json().catch(() => ({}));
  return {
    checked: true,
    embeddable: true,
    title: String(d.title || '').slice(0, 200),
    author: String(d.author_name || '').slice(0, 120),
    thumbnailUrl: thumbnailOf(provider, videoId, d.thumbnail_url),
    durationSeconds: Number.isFinite(d.duration) ? d.duration : null, // Vimeo beradi, YouTube oEmbed bermaydi
  };
}

function getVideoMeta(provider, videoId) {
  return cached(`meta:${provider}:${videoId}`, () => fetchOembed(provider, videoId));
}

// ISO 8601 davomiylik (PT1H2M3S) -> soniya
function isoDuration(s) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s || '');
  return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : null;
}

// YouTube Data API v3: search.list (faqat joylashtirish mumkin bo'lgan videolar) + videos.list (aniq holat).
// Kalit bo'lmasa null qaytaradi — controller "sozlanmagan" deb javob beradi.
async function searchYoutube({ q, pageToken, language }) {
  if (!config.youtubeApiKey) return null;
  return cached(`search:${q}:${pageToken || ''}:${language || ''}`, async () => {
    const p = new URLSearchParams({
      part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '12', safeSearch: 'strict',
      q, key: config.youtubeApiKey,
    });
    if (pageToken) p.set('pageToken', pageToken);
    if (language) p.set('relevanceLanguage', language);
    const sr = await fetch(`https://www.googleapis.com/youtube/v3/search?${p}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!sr.ok) {
      const err = new Error('YOUTUBE_API_ERROR');
      err.status = sr.status;
      throw err;
    }
    const sd = await sr.json();
    const ids = (sd.items || []).map((i) => i.id?.videoId).filter(Boolean);
    let details = {};
    if (ids.length) {
      const vp = new URLSearchParams({ part: 'contentDetails,status', id: ids.join(','), key: config.youtubeApiKey });
      const vr = await fetch(`https://www.googleapis.com/youtube/v3/videos?${vp}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (vr.ok) details = Object.fromEntries(((await vr.json()).items || []).map((v) => [v.id, v]));
    }
    const items = (sd.items || [])
      .filter((i) => i.id?.videoId)
      .map((i) => {
        const d = details[i.id.videoId];
        return {
          provider: 'YOUTUBE',
          videoId: i.id.videoId,
          url: canonicalUrl('YOUTUBE', i.id.videoId),
          title: i.snippet?.title || '',
          author: i.snippet?.channelTitle || '',
          publishedAt: i.snippet?.publishedAt || null,
          thumbnailUrl: i.snippet?.thumbnails?.medium?.url || thumbnailOf('YOUTUBE', i.id.videoId),
          durationSeconds: d ? isoDuration(d.contentDetails?.duration) : null,
          // videos.list bo'yicha aniq holat: ommaviy va joylashtirishga ruxsat bor
          embeddable: d ? Boolean(d.status?.embeddable) && d.status?.privacyStatus === 'public' : null,
        };
      })
      .filter((v) => v.embeddable !== false);
    return { items, nextPageToken: sd.nextPageToken || null };
  });
}

module.exports = { getVideoMeta, searchYoutube, canonicalUrl, isoDuration, _cache: cache };
