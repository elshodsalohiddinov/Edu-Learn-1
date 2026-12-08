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

