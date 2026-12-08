// O'qituvchi: faqat o'ziga admin biriktirgan to'garaklar va ularning arizalari.
// O'qituvchi tavsif/jadval/manzilni o'zgartira oladi; nashr, joylar soni va rahbar — admin vakolati.
import { useState } from 'react';
import { Link } from 'react-router';
import toast from 'react-hot-toast';
import { ClipboardList, ExternalLink, Pencil, Users } from 'lucide-react';
import { EmptyState, ErrorState, PageHeader, SkeletonGrid } from '../../components/ui';
import { Modal } from '../../components/Modal';
import ClubApplicationsBoard from '../../components/ClubApplicationsBoard';
import { EnrollmentBadge } from '../../components/ClubCard';
import { clubsApi } from '../../services/clubsApi';
import { useFetch, useTitle } from '../../hooks/useFetch';
import { CLUB_STATUS, MODES } from '../../utils/clubs';

export function TeacherClubs() {
  useTitle("Mening to'garaklarim");
  const list = useFetch(() => clubsApi.teacherClubs(), []);
  const [edit, setEdit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setErrors({});
    const f = new FormData(e.currentTarget);
    try {
      await clubsApi.teacherUpdate(edit.id, Object.fromEntries(['shortDescription', 'description', 'scheduleText', 'locationText'].map((k) => [k, f.get(k)])));
      toast.success("O'zgarishlar saqlandi");
      setEdit(null); list.reload();
    } catch (err) {
      setErrors(Object.fromEntries((err.errors || []).map((x) => [x.field, x.message])));
      toast.error(err.message);
    } finally { setSaving(false); }
  };
  return (
    <div>
      <PageHeader title="Mening to'garaklarim" subtitle="Administrator sizga biriktirgan to'garaklar" actions={<Link to="/teacher/club-applications" className="btn btn-primary"><ClipboardList /> Arizalar</Link>} />
      {list.loading && <SkeletonGrid count={2} className="h-40" />}
      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {list.data && (list.data.length === 0 ? (
        <EmptyState icon={Users} title="Sizga hali to'garak biriktirilmagan" text="To'garak rahbarligini faqat administrator biriktiradi." />
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {list.data.map((c) => (
            <li key={c.id} className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <EnrollmentBadge state={c.enrollment} />
                <span className="badge bg-canvas text-ink/70">{CLUB_STATUS[c.status]}</span>
                {c.pendingCount > 0 && <span className="badge bg-amber-100 text-amber-800">{c.pendingCount} ta yangi ariza</span>}
              </div>
              <h2 className="mt-2 text-lg font-bold">{c.title}</h2>
              <p className="text-sm text-muted">{MODES[c.mode]} · {c.scheduleText || "jadval ko'rsatilmagan"}</p>
              <p className="mt-1 text-sm">{c.capacity != null ? `Bo'sh joy: ${c.seatsLeft} / ${c.capacity}` : 'Joylar soni cheklanmagan'}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to={`/teacher/club-applications?clubId=${c.id}`} className="btn btn-soft btn-sm"><ClipboardList className="size-4" /> Arizalar</Link>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => { setErrors({}); setEdit(c); }}><Pencil className="size-4" /> Jadval va tavsif</button>
                {c.status === 'PUBLISHED' && <Link to={`/clubs/${c.slug}`} className="btn btn-ghost btn-sm"><ExternalLink className="size-4" /> Sahifasi</Link>}
              </div>
            </li>
          ))}
        </ul>
      ))}
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={edit?.title || ''}>
        {edit && <ClubTextForm club={edit} errors={errors} saving={saving} onSubmit={save} onCancel={() => setEdit(null)} />}
      </Modal>
    </div>
  );
}

function ClubTextForm({ club, errors, saving, onSubmit, onCancel }) {
  const field = (name, label, props = {}) => (
    <div className="mb-4">
      <label className="label" htmlFor={`tc-${name}`}>{label}</label>
      {props.as === 'textarea'
        ? <textarea id={`tc-${name}`} name={name} className="input" rows={5} defaultValue={club[name] || ''} aria-invalid={errors[name] ? 'true' : 'false'} maxLength={props.max} />
        : <input id={`tc-${name}`} name={name} className="input" defaultValue={club[name] || ''} aria-invalid={errors[name] ? 'true' : 'false'} maxLength={props.max} />}
      {errors[name] && <p className="field-error">{errors[name]}</p>}
    </div>
  );
  return (
    <form onSubmit={onSubmit} noValidate>
      {field('scheduleText', 'Jadval', { max: 200 })}
      {field('locationText', 'Manzil', { max: 200 })}
      {field('shortDescription', 'Qisqa tavsif', { max: 220 })}
      {field('description', "To'liq tavsif", { as: 'textarea', max: 5000 })}
      <div className="flex justify-end gap-2 max-sm:[&>.btn]:flex-1">
        <button type="button" className="btn btn-outline" onClick={onCancel}>Bekor</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saqlanmoqda...' : 'Saqlash'}</button>
      </div>
    </form>
  );
}

export function TeacherClubApplications() {
  useTitle("To'garak arizalari");
  const clubs = useFetch(() => clubsApi.teacherClubs(), []);
  return (
    <div>
      <PageHeader title="To'garak arizalari" subtitle="Faqat sizning to'garaklaringizga kelgan arizalar" />
      <ClubApplicationsBoard load={clubsApi.teacherApplications} decide={clubsApi.teacherDecide} clubs={clubs.data || []} />
    </div>
  );
}
