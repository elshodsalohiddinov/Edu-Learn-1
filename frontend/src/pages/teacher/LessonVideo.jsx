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

export function VideoSearchModal({ open, onClose, onPick }) {
  const [q, setQ] = useState('');
  const [language, setLanguage] = useState('');
  const [st, setSt] = useState({ loading: false, items: [], next: null, error: null, code: null });

  const run = async (pageToken) => {
    if (q.trim().length < 2) return;
    setSt((s) => ({ ...s, loading: true, error: null }));
    try {
      const r = await videosApi.search({ q: q.trim(), language: language || undefined, pageToken });
      setSt((s) => ({ loading: false, items: pageToken ? [...s.items, ...r.items] : r.items, next: r.nextPageToken, error: null, code: null }));
    } catch (e) {
      setSt((s) => ({ ...s, loading: false, error: e.message, code: e.code }));
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Video izlash (YouTube)" size="max-w-3xl">
      <form className="mb-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <label className="sr-only" htmlFor="vsq">Qidiruv so'zi</label>
        <input id="vsq" className="input min-w-0 flex-1" placeholder="Masalan: HTML tutorial for beginners" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Video tili">
          <option value="">Har qanday til</option>
          <option value="uz">O'zbekcha</option>
          <option value="ru">Ruscha</option>
          <option value="en">Inglizcha</option>
        </select>
        <button type="submit" className="btn btn-primary" disabled={st.loading || q.trim().length < 2}><Search /> Izlash</button>
      </form>

      {st.code === 'YOUTUBE_SEARCH_NOT_CONFIGURED' ? (
        <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Avtomatik qidiruv hozircha sozlanmagan.</p>
          <p className="mt-1">Administrator serverdagi <code>YOUTUBE_API_KEY</code> ni sozlashi kerak. Ungacha YouTube yoki Vimeo'dan video havolasini nusxalab, «Video havolasi» maydoniga qo'yishingiz mumkin — bu doim ishlaydi.</p>
        </div>
      ) : st.error ? (
        <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700" role="alert">{st.error}</p>
      ) : null}

      <ul className="grid gap-3">
        {st.items.map((v) => (
          <li key={v.videoId} className="flex flex-col gap-3 rounded-xl border border-line p-3 sm:flex-row">
            <img src={v.thumbnailUrl} alt="" loading="lazy" className="aspect-video w-full shrink-0 rounded-lg object-cover sm:w-44" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 font-semibold">{v.title}</p>
              <p className="mt-1 text-sm text-muted">{v.author} · YouTube{v.publishedAt ? ` · ${formatDate(v.publishedAt)}` : ''}</p>
              {v.durationSeconds && <p className="mt-1 flex items-center gap-1 text-xs text-muted"><Clock className="size-3.5" /> {durationLabel(v.durationSeconds)}</p>}
            </div>
            <button type="button" className="btn btn-soft btn-sm self-start" onClick={() => { onPick(v); onClose(); }}><Plus /> Darsga qo'shish</button>
          </li>
        ))}
      </ul>
      {st.loading && <p className="mt-3 flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Yuklanmoqda...</p>}
      {st.next && !st.loading && <button type="button" className="btn btn-outline mt-3 w-full" onClick={() => run(st.next)}>Yana ko'rsatish</button>}
      {!st.loading && !st.error && st.items.length === 0 && (
        <p className="text-sm text-muted">Mavzu bo'yicha so'z yozing. Natijalarda faqat boshqa saytlarga joylashtirish ruxsat etilgan videolar ko'rsatiladi; baribir qo'shishdan oldin ko'rib chiqing.</p>
      )}
    </Modal>
  );
}
