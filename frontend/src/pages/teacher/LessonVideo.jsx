// O'qituvchi uchun video yordamchilari:
//  - VideoCheck: havola kiritilishi bilan server orqali tekshiradi (nomi, muallifi, joylashtirish mumkinmi) va pleerni ko'rsatadi;
//  - VideoSearchModal: YouTube'dan o'quv videolarini qidirish (faqat server YOUTUBE_API_KEY bilan sozlangan bo'lsa).
import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Loader2, Plus, Search, Info } from 'lucide-react';
import { Modal } from '../../components/Modal';
import VideoPlayer from '../../components/VideoPlayer';
import { videosApi } from '../../services/coursesApi';
import { formatDate, parseVideoUrl } from '../../utils/format';

export const durationLabel = (sec) => {
  if (!sec) return null;
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return h ? `${h} soat ${m} daqiqa` : `${m} daqiqa`;
};

export function VideoCheck({ url, onMeta }) {
  const parsed = parseVideoUrl(url || '');
  const key = parsed ? `${parsed.provider}:${parsed.videoId}` : '';
  const [st, setSt] = useState({ loading: false, data: null, error: null });

  useEffect(() => {
    if (!key) { setSt({ loading: false, data: null, error: null }); return undefined; }
    const ctrl = new AbortController();
    setSt({ loading: true, data: null, error: null });
    // 400 ms kutamiz — har bir harfda serverga so'rov yubormaslik uchun
    const t = setTimeout(() => {
      videosApi.preview(url, ctrl.signal)
        .then((data) => { setSt({ loading: false, data, error: null }); onMeta?.(data); })
        .catch((e) => { if (e.code !== 'ERR_CANCELED') setSt({ loading: false, data: null, error: e.message }); });
    }, 400);
    return () => { clearTimeout(t); ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!parsed) return null;
  const d = st.data;
  return (
    <div className="mb-4 rounded-xl border border-line p-3" aria-live="polite">
      <div className="mb-3 flex items-start gap-2 text-sm">
        {st.loading && <><Loader2 className="size-4 shrink-0 animate-spin text-brand-600" /> Video tekshirilmoqda...</>}
        {st.error && <><AlertTriangle className="size-4 shrink-0 text-amber-500" /> {st.error}</>}
        {d?.embeddable === true && (
          <span className="flex min-w-0 items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <span className="min-w-0">
              <span className="block font-semibold">{d.title}</span>
              <span className="text-muted">{d.author} · {parsed.provider === 'YOUTUBE' ? 'YouTube' : 'Vimeo'}{d.durationSeconds ? ` · ${durationLabel(d.durationSeconds)}` : ''} · saytga joylashtirish mumkin</span>
            </span>
          </span>
        )}
        {d && d.embeddable === false && <><AlertTriangle className="size-4 shrink-0 text-red-600" /> <span className="text-red-700">{d.message}</span></>}
        {d && d.embeddable === null && <><Info className="size-4 shrink-0 text-amber-500" /> {d.message}</>}
      </div>
      <VideoPlayer key={key} provider={parsed.provider} videoId={parsed.videoId} title="Video ko'rinishi" thumbnailUrl={d?.thumbnailUrl} />
    </div>
  );
}

