// Dars materiallari: fayllar (PDF, taqdimot, arxiv...) va foydali havolalar.
// Talaba ko'radi va yuklab oladi; kurs o'qituvchisi (canManage) qo'shadi va o'chiradi.
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Download, ExternalLink, File, FileArchive, FileImage, FileSpreadsheet, FileText, Link2, Paperclip, Presentation, Trash2, Upload,
} from 'lucide-react';
import { EmptyState, ErrorState, Spinner } from './ui';
import { useConfirm } from './Modal';
import { useFetch } from '../hooks/useFetch';
import { materialsApi } from '../services/ultraApi';
import { formatDate } from '../utils/format';

const ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.txt,.md,.png,.jpg,.jpeg';

export const fileSize = (b) => {
  if (!b && b !== 0) return '';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
};

function iconFor(m) {
  if (m.kind === 'LINK') return Link2;
  const n = (m.fileName || '').toLowerCase();
  if (n.endsWith('.pdf') || n.endsWith('.doc') || n.endsWith('.docx') || n.endsWith('.txt') || n.endsWith('.md')) return FileText;
  if (n.endsWith('.ppt') || n.endsWith('.pptx')) return Presentation;
  if (n.endsWith('.xls') || n.endsWith('.xlsx')) return FileSpreadsheet;
  if (n.endsWith('.zip')) return FileArchive;
  if (n.endsWith('.png') || n.endsWith('.jpg') || n.endsWith('.jpeg')) return FileImage;
  return File;
}

const typeLabel = (m) => (m.kind === 'LINK' ? 'Havola' : (m.fileName?.split('.').pop() || 'fayl').toUpperCase());

function AddForms({ lessonId, onAdded }) {
  const [mode, setMode] = useState('file');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileRef = useRef(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'link') {
        await materialsApi.addLink(lessonId, { title, url });
      } else {
        const f = fileRef.current?.files?.[0];
        if (!f) { toast.error('Fayl tanlang'); return; }
        if (f.size > 10 * 1024 * 1024) { toast.error('Fayl hajmi 10 MB dan oshmasligi kerak'); return; }
        const fd = new FormData();
        fd.append('title', title);
        fd.append('file', f);
        await materialsApi.upload(lessonId, fd, (ev) => setProgress(ev.total ? Math.round((ev.loaded / ev.total) * 100) : 0));
      }
      toast.success("Material qo'shildi");
      setTitle(''); setUrl(''); setProgress(0);
      if (fileRef.current) fileRef.current.value = '';
      onAdded();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mb-5 rounded-2xl border border-dashed border-brand-200 bg-brand-50/40 p-4">
      <div className="mb-3 flex gap-1.5" role="tablist" aria-label="Material turi">
        <button type="button" role="tab" aria-selected={mode === 'file'} className={`btn btn-sm ${mode === 'file' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMode('file')}><Upload className="size-4" /> Fayl</button>
        <button type="button" role="tab" aria-selected={mode === 'link'} className={`btn btn-sm ${mode === 'link' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMode('link')}><Link2 className="size-4" /> Havola</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label">Nomi {mode === 'file' && '(ixtiyoriy)'}</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} required={mode === 'link'} placeholder="Masalan: Dars konspekti" />
        </label>
        {mode === 'link' ? (
          <label className="block">
            <span className="label">Havola (https://)</span>
            <input className="input" type="url" value={url} onChange={(e) => setUrl(e.target.value)} required placeholder="https://developer.mozilla.org/..." />
          </label>
        ) : (
          <label className="block">
            <span className="label">Fayl (10 MB gacha)</span>
            <input ref={fileRef} className="input py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-600 file:px-3 file:py-1 file:text-white" type="file" accept={ACCEPT} required />
          </label>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">Ruxsat etilgan: PDF, Word, PowerPoint, Excel, ZIP, TXT, MD, PNG, JPG. Havolalar faqat https://.</p>
      {busy && mode === 'file' && progress > 0 && <div className="mt-2 h-1.5 rounded-full bg-line"><div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${progress}%` }} /></div>}
      <button type="submit" className="btn btn-primary btn-sm mt-3" disabled={busy}>{busy ? <Spinner className="size-4" /> : <Paperclip className="size-4" />} Qo'shish</button>
    </form>
  );
}

export default function LessonMaterials({ lessonId }) {
  const confirm = useConfirm();
  const list = useFetch(() => materialsApi.list(lessonId), [lessonId]);
  const canManage = list.meta?.canManage;

  const remove = async (m) => {
    if (!(await confirm({ title: "Materialni o'chirish", message: `"${m.title}" o'chiriladi.`, confirmText: "O'chirish", danger: true }))) return;
    try {
      await materialsApi.remove(m.id);
      toast.success("Material o'chirildi");
      list.reload();
    } catch (e) { toast.error(e.message); }
  };

  if (list.loading) return <div className="grid gap-2">{[1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-canvas" />)}</div>;
  if (list.error) return <ErrorState error={list.error} onRetry={list.reload} />;

  return (
    <div>
      {canManage && <AddForms lessonId={lessonId} onAdded={list.reload} />}
      {list.data?.length ? (
        <ul className="grid gap-2">
          {list.data.map((m) => {
            const Icon = iconFor(m);
            const href = m.kind === 'LINK' ? m.url : materialsApi.downloadUrl(m.id);
            return (
              <li key={m.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon className="size-5" aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{m.title}</p>
                  <p className="truncate text-xs text-muted">
                    {typeLabel(m)}{m.sizeBytes ? ` · ${fileSize(m.sizeBytes)}` : ''} · {formatDate(m.createdAt)}
                    {m.kind === 'LINK' && <> · {new URL(m.url).hostname}</>}
                  </p>
                </div>
                <a
                  href={href}
                  className="btn btn-soft btn-sm shrink-0"
                  {...(m.kind === 'LINK' ? { target: '_blank', rel: 'noopener noreferrer' } : { download: m.fileName })}
                  aria-label={m.kind === 'LINK' ? `Ochish: ${m.title}` : `Yuklab olish: ${m.title}`}
                >
                  {m.kind === 'LINK' ? <ExternalLink className="size-4" /> : <Download className="size-4" />}
                  <span className="hidden sm:inline">{m.kind === 'LINK' ? 'Ochish' : 'Yuklab olish'}</span>
                </a>
                {canManage && <button type="button" className="btn btn-ghost btn-sm btn-icon text-red-600" onClick={() => remove(m)} aria-label={`O'chirish: ${m.title}`}><Trash2 className="size-4" /></button>}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState icon={Paperclip} title="Material yo'q" text={canManage ? "Konspekt, taqdimot yoki foydali havolani qo'shing." : "O'qituvchi bu darsga hali material qo'shmagan."} />
      )}
    </div>
  );
}
