// To'garak kartasi: telefonda 2 ustunli to'rda (≈144px) ham sig'adi. Butun karta bitta havola (bitta bosish zonasi).
// Batafsil jadval/manzil — to'garak sahifasida; kartada faqat eng kerakli ma'lumot.
import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, CalendarDays, MonitorSmartphone, Users } from 'lucide-react';
import { categoryStyle, cn } from '../utils/format';
import { ENROLLMENT, MODES_SHORT, ageText } from '../utils/clubs';

export function ClubCover({ club, className = '', iconSize = 'size-10' }) {
  const [broken, setBroken] = useState(false);
  const style = categoryStyle(club?.category?.slug);
  const Icon = style.icon;
  if (club?.coverUrl && !broken) return <img src={club.coverUrl} alt="" loading="lazy" onError={() => setBroken(true)} className={cn('w-full object-cover', className)} />;
  return (
    <div className={cn('relative grid place-items-center overflow-hidden bg-gradient-to-br from-violet-700 via-brand-600 to-sky-500', className)} aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgb(255_255_255/0.25),transparent_55%)]" />
      <span className={cn('relative grid place-items-center rounded-2xl bg-white/95 shadow-lg', iconSize, style.tint)}><Icon className="size-1/2" /></span>
    </div>
  );
}

export function EnrollmentBadge({ state, className = '' }) {
  const [label, cls] = ENROLLMENT[state] || ENROLLMENT.CLOSED;
  return <span className={cn('badge', cls, className)}>{label}</span>;
}

export default function ClubCard({ club }) {
  const age = ageText(club);
  return (
    <div className="@container h-full min-w-0">
      <Link
        to={`/clubs/${club.slug}`}
        aria-label={`${club.title} — batafsil`}
        title={club.title}
        className="card group flex h-full flex-col overflow-hidden rounded-[14px] transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-pop active:scale-[0.98] active:duration-100 @min-[220px]:rounded-[18px]"
      >
        <div className="relative">
          <ClubCover club={club} className="aspect-[16/10]" iconSize="size-10 @min-[220px]:size-14" />
          {club.isDemo && <span className="badge absolute left-1.5 top-1.5 bg-amber-100 px-1.5 py-px text-[10px] text-amber-800 shadow-sm @min-[220px]:left-2.5 @min-[220px]:top-2.5 @min-[220px]:text-[11px]" title="Namuna to'garak (haqiqiy jadval emas)">Namuna</span>}
          <EnrollmentBadge state={club.enrollment} className="absolute bottom-1.5 left-1.5 px-1.5 py-px text-[10px] shadow-sm @min-[220px]:bottom-2.5 @min-[220px]:left-2.5 @min-[220px]:text-[11px]" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1 p-2.5 @min-[220px]:gap-2 @min-[220px]:p-4">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300 @min-[220px]:text-xs">{club.category?.name || "To'garak"}</p>
          <h3 className="line-clamp-2 break-words text-[13px] font-bold leading-[1.35] group-hover:text-brand-700 @min-[220px]:text-base @min-[300px]:text-[17px]">{club.title}</h3>
          <p className="hidden text-sm text-muted line-clamp-2 @min-[260px]:block">{club.shortDescription}</p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted @min-[220px]:gap-x-4 @min-[220px]:text-[13px]">
            <span className="inline-flex items-center gap-1"><MonitorSmartphone className="size-3.5 @min-[220px]:size-4" aria-hidden="true" />{MODES_SHORT[club.mode]}</span>
            {age && <span className="inline-flex items-center gap-1"><Users className="size-3.5 @min-[220px]:size-4" aria-hidden="true" />{age}</span>}
            {club.seatsLeft != null && <span className="hidden items-center gap-1 @min-[220px]:inline-flex"><CalendarDays className="size-4" aria-hidden="true" />{club.seatsLeft} ta joy</span>}
          </div>
          <div className="mt-auto pt-1.5">
            <span className={cn('flex h-10 w-full items-center justify-center gap-1 rounded-xl text-[13px] font-semibold transition @min-[220px]:h-11 @min-[220px]:text-sm',
              club.enrollment === 'OPEN' ? 'bg-violet-50 text-violet-700 group-hover:bg-violet-600 group-hover:text-white dark:bg-violet-500/15 dark:text-violet-200' : 'bg-canvas text-muted')}>
              {club.enrollment === 'OPEN' ? 'Yozilish' : 'Batafsil'} <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
}
