// Ochiq sahifa: sertifikat haqiqiyligini raqami bo'yicha tekshirish. Faqat ism, kurs va sana ko'rsatiladi.
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Award, SearchCheck, XCircle } from 'lucide-react';
import { Spinner } from '../../components/ui';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { certificatesApi } from '../../services/ultraApi';
import { formatDate } from '../../utils/format';

function Result({ code }) {
  const r = useFetch(() => certificatesApi.verify(code), [code]);
  if (r.loading) return <div className="grid place-items-center py-8"><Spinner /></div>;
  if (r.error) {
    return (
      <div role="alert" className="mt-6 rounded-2xl bg-red-50 p-5 text-red-800">
        <p className="flex items-center gap-2 font-bold"><XCircle className="size-5" /> Sertifikat topilmadi</p>
        <p className="mt-1 text-sm">«{code}» raqamli sertifikat EduLearn bazasida yo'q. Raqamni tekshirib qayta kiriting.</p>
      </div>
    );
  }
  const c = r.data;
  return (
    <div role="status" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
      <p className="flex items-center gap-2 font-bold"><Award className="size-5" /> Sertifikat haqiqiy</p>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[140px_1fr]">
        <dt className="font-semibold">Egasi</dt><dd>{c.fullName}</dd>
        <dt className="font-semibold">Kurs</dt><dd>{c.courseTitle}</dd>
        <dt className="font-semibold">Berilgan sana</dt><dd>{formatDate(c.issuedAt)}</dd>
        <dt className="font-semibold">Raqami</dt><dd className="font-mono">{c.code}</dd>
      </dl>
    </div>
  );
}

export default function VerifyCertificate() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [value, setValue] = useState(code || '');
  useTitle('Sertifikatni tekshirish');
  return (
    <div className="container-page max-w-2xl py-10 sm:py-16">
      <h1 className="text-3xl font-bold">Sertifikatni tekshirish</h1>
      <p className="mt-2 text-muted">Sertifikatdagi raqamni kiriting (masalan: EL-ABCD-EFGH-JKLM).</p>
      <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); const v = value.trim().toUpperCase(); if (v) navigate(`/certificates/verify/${encodeURIComponent(v)}`); }}>
        <label htmlFor="cert-code" className="sr-only">Sertifikat raqami</label>
        <input id="cert-code" className="input flex-1 font-mono uppercase" value={value} onChange={(e) => setValue(e.target.value)} maxLength={20} placeholder="EL-XXXX-XXXX-XXXX" />
        <button type="submit" className="btn btn-primary"><SearchCheck className="size-5" /> <span className="hidden sm:inline">Tekshirish</span></button>
      </form>
      {code && <Result key={code} code={code.toUpperCase()} />}
    </div>
  );
}
