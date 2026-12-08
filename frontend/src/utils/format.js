// Matnlar va formatlash yordamchilari (UI o'zbek tilida)
import { BookOpen, Briefcase, Code2, Languages, Megaphone, Palette } from 'lucide-react';

export const LEVELS = { BEGINNER: 'Boshlang\'ich', INTERMEDIATE: 'O\'rta', ADVANCED: 'Yuqori' };
export const ROLES = { STUDENT: 'Talaba', TEACHER: 'O\'qituvchi', SUPER_ADMIN: 'Super admin' };
export const PROVIDERS = { PASSWORD: 'Email va parol', GOOGLE: 'Google' };
export const STATUSES = {
  DRAFT: { label: 'Qoralama', cls: 'bg-slate-100 text-slate-600' },
  PENDING: { label: 'Kutilmoqda', cls: 'bg-amber-50 text-amber-700' },
  PUBLISHED: { label: 'Nashr qilingan', cls: 'bg-emerald-50 text-emerald-700' },
  ARCHIVED: { label: 'Yashirilgan', cls: 'bg-red-50 text-red-600' },
};

export const fullName = (u) => (u ? `${u.firstName} ${u.lastName}` : '');
export const initials = (u) => (u ? `${u.firstName?.[0] ?? ''}${u.lastName?.[0] ?? ''}`.toUpperCase() : '?');

export function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('uz-UZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('uz-UZ', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function minutesLabel(min) {
  if (!min) return '0 daqiqa';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} soat${m ? ` ${m} daqiqa` : ''}` : `${m} daqiqa`;
}

// Kategoriya slug -> ikon va rang (rasm yo'q kurslar uchun chiroyli muqova)
const CATEGORY_STYLE = {
  dasturlash: { icon: Code2, gradient: 'from-indigo-950 via-violet-800 to-violet-500', tint: 'text-brand-600' },
  dizayn: { icon: Palette, gradient: 'from-indigo-900 via-violet-600 to-pink-500', tint: 'text-fuchsia-600' },
  marketing: { icon: Megaphone, gradient: 'from-purple-950 via-violet-700 to-violet-400', tint: 'text-rose-500' },
  'ingliz-tili': { icon: Languages, gradient: 'from-sky-900 via-indigo-700 to-indigo-400', tint: 'text-blue-600' },
  biznes: { icon: Briefcase, gradient: 'from-indigo-950 via-violet-800 to-pink-400', tint: 'text-amber-600' },
};
export const categoryStyle = (slug) =>
  CATEGORY_STYLE[slug] || { icon: BookOpen, gradient: 'from-indigo-950 via-brand-700 to-brand-400', tint: 'text-brand-600' };

// ---------- Video ----------
// Havoladan video turini va ID sini ajratadi (backenddagi utils/video.js bilan bir xil qoidalar).
// Faqat dars formasida "oldindan ko'rish" uchun: haqiqiy tekshiruv serverda.
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = ['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'];

export function parseVideoUrl(raw) {
  if (!raw) return null;
  let u;
  try {
    u = new URL(String(raw).trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const parts = u.pathname.split('/').filter(Boolean);
  let id = null;
  if (host === 'youtu.be') id = parts[0];
  else if (YOUTUBE_HOSTS.includes(host)) {
    if (parts[0] === 'watch') id = u.searchParams.get('v');
    else if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) id = parts[1];
  } else if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const vid = host === 'vimeo.com' ? parts[0] : parts[0] === 'video' && parts[1];
    return /^\d{6,12}$/.test(vid || '') ? { provider: 'VIMEO', videoId: vid } : null;
  }
  return id && YOUTUBE_ID.test(id) ? { provider: 'YOUTUBE', videoId: id } : null;
}

// iframe manzili FAQAT provider + ID dan yasaladi — foydalanuvchi kiritgan ixtiyoriy URL iframe'ga tushmaydi
// autoplay — foydalanuvchi "Videoni ko'rish" tugmasini bosgandan keyingina iframe yuklanadi, shuning uchun darhol o'ynaydi.
// enablejsapi/origin — pleer xatolarini (masalan "joylashtirish taqiqlangan") postMessage orqali bilish uchun.
export function embedUrl(provider, videoId, { autoplay = false, origin } = {}) {
  if (provider === 'YOUTUBE' && YOUTUBE_ID.test(videoId || '')) {
    const p = new URLSearchParams({ rel: '0', playsinline: '1', enablejsapi: '1' });
    if (autoplay) p.set('autoplay', '1');
    if (origin) p.set('origin', origin);
    return `https://www.youtube-nocookie.com/embed/${videoId}?${p}`;
  }
  if (provider === 'VIMEO' && /^\d{6,12}$/.test(videoId || '')) {
    return `https://player.vimeo.com/video/${videoId}?dnt=1${autoplay ? '&autoplay=1' : ''}`;
  }
  return null;
}

// Asl manbadagi sahifa (yangi oynada ochish uchun) — u ham faqat ID dan yasaladi
export function sourceUrl(provider, videoId) {
  if (provider === 'YOUTUBE' && YOUTUBE_ID.test(videoId || '')) return `https://www.youtube.com/watch?v=${videoId}`;
  if (provider === 'VIMEO' && /^\d{6,12}$/.test(videoId || '')) return `https://vimeo.com/${videoId}`;
  return null;
}

export const VIDEO_LANGUAGES = { uz: "O'zbekcha", ru: 'Ruscha', en: 'Inglizcha', tr: 'Turkcha', other: 'Boshqa' };

export const cn = (...classes) => classes.filter(Boolean).join(' ');
