// Dars videosi: YouTube yoki Vimeo pleeri (iframe) — sahifadan chiqmasdan, EduLearn ichida.
//
// Qanday ishlaydi:
// 1) Avval faqat muqova rasmi va "Videoni ko'rish" tugmasi ko'rinadi — tashqi pleer foydalanuvchi bosgandan
//    keyin yuklanadi (sahifa tez ochiladi, YouTube cookie'lari keraksiz yuklanmaydi).
// 2) iframe manzili FAQAT provider + videoId dan yasaladi (utils/format.js -> embedUrl) — foydalanuvchi
//    kiritgan ixtiyoriy URL hech qachon iframe'ga tushmaydi.
// 3) Pleer xato bersa (video o'chirilgan, yopiq yoki egasi joylashtirishni taqiqlagan) — buni rasmiy
//    postMessage hodisasi orqali bilamiz va halol xabar + "Manbada ochish" tugmasini ko'rsatamiz.
//    Cheklovni aylanib o'tishga urinilmaydi.
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ExternalLink, PlayCircle, RotateCcw } from 'lucide-react';
import { VIDEO_LANGUAGES, cn, embedUrl, sourceUrl } from '../utils/format';

const PROVIDER_NAME = { YOUTUBE: 'YouTube', VIMEO: 'Vimeo' };
const ORIGINS = { YOUTUBE: ['https://www.youtube-nocookie.com', 'https://www.youtube.com'], VIMEO: ['https://player.vimeo.com'] };

// YouTube IFrame API xato kodlari: https://developers.google.com/youtube/iframe_api_reference#onError
const YT_ERRORS = {
  2: "Video havolasi noto'g'ri.",
  5: "Bu videoni brauzeringiz o'ynata olmadi.",
  100: "Video topilmadi: o'chirilgan yoki yopiq (private) qilingan.",
  101: "Video egasi uni boshqa saytlarda ko'rsatishni taqiqlagan.",
  150: "Video egasi uni boshqa saytlarda ko'rsatishni taqiqlagan.",
  153: "Video egasi uni boshqa saytlarda ko'rsatishni taqiqlagan.",
};

function parseMessage(data) {
  if (typeof data === 'object' && data) return data;
  try { return JSON.parse(data); } catch { return null; }
}

export function VideoAttribution({ provider, videoId, videoTitle, videoAuthor, videoLanguage, className = '' }) {
  const src = sourceUrl(provider, videoId);
  if (!src) return null;
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted', className)}>
      <span className="min-w-0">
        Manba: {videoTitle ? <span className="font-medium text-ink/80">«{videoTitle}»</span> : PROVIDER_NAME[provider]}
        {videoAuthor && <> — {videoAuthor}</>} · {PROVIDER_NAME[provider]}
      </span>
      {videoLanguage && <span className="badge bg-canvas text-ink/70">Video tili: {VIDEO_LANGUAGES[videoLanguage] || videoLanguage}</span>}
      <a href={src} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline">
        Manbada ochish <ExternalLink className="size-3.5" aria-hidden="true" />
      </a>
    </div>
  );
}

export default function VideoPlayer({ provider, videoId, title, className = '', autoLoad = false, thumbnailUrl }) {
  const [state, setState] = useState(autoLoad ? 'loading' : 'idle'); // idle | loading | ready | error
  const [error, setError] = useState('');
  const frame = useRef(null);
  const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
  const src = embedUrl(provider, videoId, { autoplay: !autoLoad, origin });

  // Video almashsa — pleer boshlang'ich holatga qaytadi
  useEffect(() => { setState(autoLoad ? 'loading' : 'idle'); setError(''); }, [provider, videoId, autoLoad]);

  // Pleerdan keladigan xabarlarni tinglaymiz (faqat rasmiy pleer domenlaridan)
  useEffect(() => {
    if (state !== 'loading' && state !== 'ready') return undefined;
    const onMessage = (e) => {
      if (!ORIGINS[provider]?.includes(e.origin) || e.source !== frame.current?.contentWindow) return;
      const msg = parseMessage(e.data);
      if (!msg) return;
      if (provider === 'YOUTUBE' && msg.event === 'onError') {
        setError(YT_ERRORS[msg.info] || "Video o'ynatilmadi.");
        setState('error');
      } else if (provider === 'VIMEO' && msg.event === 'error') {
        setError("Video o'ynatilmadi: u yopiq yoki egasi boshqa saytlarda ko'rsatishni cheklagan.");
        setState('error');
      } else if ((provider === 'YOUTUBE' && msg.event === 'onReady') || (provider === 'VIMEO' && msg.event === 'ready')) {
        setState('ready');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [state, provider]);

