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

  // iframe yuklangach pleerga "hodisalarni yuborib tur" deymiz (rasmiy postMessage protokoli)
  const onLoad = () => {
    const w = frame.current?.contentWindow;
    if (!w) return;
    if (provider === 'YOUTUBE') {
      w.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), 'https://www.youtube-nocookie.com');
    } else if (provider === 'VIMEO') {
      w.postMessage(JSON.stringify({ method: 'addEventListener', value: 'error' }), 'https://player.vimeo.com');
      w.postMessage(JSON.stringify({ method: 'addEventListener', value: 'play' }), 'https://player.vimeo.com');
    }
    // Ba'zi pleerlar "ready" xabarini yubormasligi mumkin — iframe yuklangani ham yetarli belgi
    setState((s) => (s === 'loading' ? 'ready' : s));
  };

  if (!src) {
    return (
      <div className={cn('grid aspect-video place-items-center rounded-xl bg-canvas text-muted', className)}>
        <span className="flex items-center gap-2 text-sm"><PlayCircle className="size-5" aria-hidden="true" /> Video mavjud emas</span>
      </div>
    );
  }

  const poster = thumbnailUrl || (provider === 'YOUTUBE' ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);

  return (
    <div className={cn('relative aspect-video w-full overflow-hidden rounded-xl bg-slate-900', className)}>
      {state === 'idle' && (
        <button
          type="button"
          onClick={() => setState('loading')}
          className="group absolute inset-0 grid size-full place-items-center text-white"
          aria-label={`Videoni ko'rish: ${title || 'dars videosi'}`}
        >
          {poster && <img src={poster} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-80 transition duration-200 group-hover:opacity-95" />}
          <span className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/10 to-transparent" />
          <span className="relative flex flex-col items-center gap-2">
            <span className="grid size-16 place-items-center rounded-full bg-brand-600 shadow-[0_10px_30px_rgb(79_70_229/0.5)] transition duration-200 group-hover:scale-105 sm:size-20">
              <PlayCircle className="size-9 sm:size-11" aria-hidden="true" />
            </span>
            <span className="rounded-full bg-slate-950/60 px-3 py-1 text-sm font-semibold">Videoni ko'rish · {PROVIDER_NAME[provider]}</span>
          </span>
        </button>
      )}

      {(state === 'loading' || state === 'ready') && (
        <>
          {state === 'loading' && (
            <div className="absolute inset-0 grid place-items-center" role="status">
              <span className="size-10 animate-spin rounded-full border-4 border-white/20 border-t-white" />
              <span className="sr-only">Video yuklanmoqda...</span>
            </div>
          )}
          <iframe
            ref={frame}
            className="relative size-full"
            src={src}
            title={title || 'Dars videosi'}
            onLoad={onLoad}
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </>
      )}

      {state === 'error' && (
        <div className="absolute inset-0 grid place-items-center p-5 text-center text-white" role="alert">
          <div className="max-w-md">
            <AlertTriangle className="mx-auto mb-3 size-10 text-amber-400" aria-hidden="true" />
            <p className="text-lg font-bold">Video ishlamadi</p>
            <p className="mt-1 text-sm text-white/80">{error}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <a href={sourceUrl(provider, videoId)} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-white text-slate-900 hover:bg-indigo-50">
                <ExternalLink className="size-4" /> Manbada ochish
              </a>
              <button type="button" className="btn btn-sm border-white/40 text-white hover:bg-white/10" onClick={() => { setError(''); setState('loading'); }}>
                <RotateCcw className="size-4" /> Qayta urinish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
