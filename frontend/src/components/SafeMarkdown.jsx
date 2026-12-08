// AI javobini xavfsiz ko'rsatish: kichik markdown to'plami (paragraf, ro'yxat, **qalin**, `kod`, ``` bloklar, ### sarlavha).
// HTML hech qachon sahifaga qo'yilmaydi (dangerouslySetInnerHTML yo'q) — hammasi React elementlari, matn avtomatik ekranlanadi.
// Havolalar: faqat `internalLinks` yoqilganda va faqat sayt ichidagi oq ro'yxatdagi manzillar bosiladi —
// /courses/<slug>, /courses?category=<slug>, /clubs/<slug>, /teachers/<id>, /student/learn/<id>/<id> va ochiq sahifalar (/courses, /clubs, /register, /login,
// /forgot-password, /certificates/verify, /teachers, /about, /contact, /privacy). Tashqi, javascript: va boshqa URL'lar bosilmaydi (faqat matn).
import { Fragment, useState } from 'react';
import { Link } from 'react-router';
import { Check, Copy } from 'lucide-react';

const INTERNAL = /^\/(courses\/[a-z0-9-]{1,160}|courses\?category=[a-z0-9-]{1,80}|clubs\/[a-z0-9-]{1,140}|teachers\/\d{1,9}|student\/learn\/\d{1,9}(\/\d{1,9})?|courses|clubs|register|login|forgot-password|certificates\/verify|teachers|about|contact|privacy)\/?$/;
export const isSafeInternalHref = (href) => INTERNAL.test(href);

function inline(text, keyBase, internalLinks, onLink) {
  const out = [];
  const re = internalLinks ? /(\[[^\]\n]{1,200}\]\([^)\s]{1,300}\)|\*\*[^*]+\*\*|`[^`]+`)/g : /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${keyBase}-${i++}`;
    if (tok.startsWith('[')) {
      const label = tok.slice(1, tok.indexOf(']('));
      const href = tok.slice(tok.indexOf('](') + 2, -1);
      if (isSafeInternalHref(href)) {
        out.push(<Link key={key} to={href} onClick={onLink} className="font-semibold text-brand-700 underline decoration-brand-300 underline-offset-2 hover:decoration-brand-600">{label}</Link>);
      } else {
        out.push(<span key={key} className="font-semibold">{label}</span>); // tashqi/xavfli manzil — faqat nomi
      }
    } else if (tok.startsWith('**')) out.push(<strong key={key}>{tok.slice(2, -2)}</strong>);
    else out.push(<code key={key} className="rounded bg-canvas px-1 py-0.5 font-mono text-[0.9em]">{tok.slice(1, -1)}</code>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

// Kod bloki + "Nusxa olish" tugmasi (clipboard bo'lmasa tugma ko'rsatilmaydi)
function CodeBlock({ code }) {
  const [copied, setCopied] = useState(false);
  const canCopy = typeof navigator !== 'undefined' && Boolean(navigator.clipboard?.writeText);
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* ruxsat yo'q */ }
  };
  return (
    <div className="relative min-w-0">
      <pre className="overflow-x-auto rounded-lg border border-white/10 bg-[#0f172a] p-3 pr-11 font-mono text-xs leading-5 text-[#e2e8f0]">{code}</pre>
      {canCopy && (
        <button type="button" onClick={copy} className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-md text-[#94a3b8] hover:bg-white/10 hover:text-white" aria-label={copied ? 'Nusxa olindi' : 'Kodni nusxalash'} title={copied ? 'Nusxa olindi' : 'Nusxa olish'}>
          {copied ? <Check className="size-4 text-emerald-400" /> : <Copy className="size-4" />}
        </button>
      )}
    </div>
  );
}

export default function SafeMarkdown({ text, internalLinks = false, onLink }) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('```')) {
      const code = [];
      for (i += 1; i < lines.length && !lines[i].startsWith('```'); i++) code.push(lines[i]);
      blocks.push({ type: 'code', text: code.join('\n') });
    } else if (/^\s*([-*•]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]/.test(line);
      const items = [];
      for (; i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i]); i++) items.push(lines[i].replace(/^\s*([-*•]|\d+[.)])\s+/, ''));
      i -= 1;
      blocks.push({ type: ordered ? 'ol' : 'ul', items });
    } else if (/^#{1,4}\s+/.test(line)) {
      blocks.push({ type: 'h', text: line.replace(/^#{1,4}\s+/, '') });
    } else if (line.trim()) {
      const para = [line];
      for (i += 1; i < lines.length && lines[i].trim() && !/^(```|#{1,4}\s|\s*([-*•]|\d+[.)])\s)/.test(lines[i]); i++) para.push(lines[i]);
      i -= 1;
      blocks.push({ type: 'p', text: para.join('\n') });
    }
  }
  const il = (t, k) => inline(t, k, internalLinks, onLink);
  return (
    <div className="grid gap-2 break-words text-sm leading-6">
      {blocks.map((b, k) => {
        if (b.type === 'code') return <CodeBlock key={k} code={b.text} />;
        if (b.type === 'h') return <p key={k} className="font-bold">{il(b.text, k)}</p>;
        if (b.type === 'ul' || b.type === 'ol') {
          const L = b.type;
          return <L key={k} className={`${L === 'ol' ? 'list-decimal' : 'list-disc'} grid gap-1 pl-5`}>{b.items.map((it, j) => <li key={j}>{il(it, `${k}-${j}`)}</li>)}</L>;
        }
        return <p key={k} className="whitespace-pre-line">{b.text.split('\n').map((ln, j) => <Fragment key={j}>{j > 0 && '\n'}{il(ln, `${k}-${j}`)}</Fragment>)}</p>;
      })}
    </div>
  );
}
