// Kurs kartasi va muqovasi (rasm bo'lmasa — kategoriya rangidagi gradient va ikon)
import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, BookOpen, CheckCircle2, Signal, Star, Users } from 'lucide-react';
import { LEVELS, categoryStyle, cn, fullName } from '../utils/format';
import { Avatar } from './ui';
import FavoriteButton from './FavoriteButton';

// Muqova: rasm bo'lsa kesib ko'rsatiladi (object-cover), bo'lmasa yoki yuklanmasa — kategoriya rangidagi zaxira muqova.
// O'lchamni chaqiruvchi beradi (masalan aspect-[16/10]) — rasm yuklanguncha joy band, sahifa "sakramaydi".
export function CourseThumb({ course, className = 'h-40', iconSize = 'size-16' }) {
  const [broken, setBroken] = useState(false);
  const style = categoryStyle(course?.category?.slug);
  const Icon = style.icon;
  if (course?.thumbnailUrl && !broken) {
    return <img src={course.thumbnailUrl} alt="" loading="lazy" onError={() => setBroken(true)} className={cn('w-full object-cover', className)} />;
  }
  return (
    <div className={cn('relative grid place-items-center overflow-hidden bg-gradient-to-br', style.gradient, className)} aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_15%,rgb(255_255_255/0.28),transparent_55%)]" />
      <span className={cn('relative grid place-items-center rounded-2xl bg-white/95 shadow-lg', iconSize, style.tint)}>
        <Icon className="size-1/2" />
      </span>
    </div>
  );
}

// Ixcham vertikal karta. Telefonda 2 ustunli to'rda ≈144px kenglikka sig'adi.
// Karta o'z kengligiga qarab moslashadi (@container): tor kartada faqat asosiysi
// (nom, o'qituvchi, darslar soni, baho), kengroq kartada — tavsif, daraja, talabalar soni.
export default function CourseCard({ course, className = '' }) {
  const rated = course.rating?.count > 0;
  return (
    <div className={cn('@container relative h-full min-w-0', className)}>
      <Link
        to={`/courses/${course.slug}`}
        className="card group flex h-full flex-col overflow-hidden rounded-[14px] transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-pop focus-visible:-translate-y-0.5 active:scale-[0.98] active:duration-100 @min-[220px]:rounded-[18px]"
      >
        <div className="relative">
          <CourseThumb course={course} className="aspect-[16/10] w-full" iconSize="size-10 @min-[220px]:size-14" />
          {course.isDemo && (
            <span className="badge absolute left-1.5 top-1.5 bg-amber-100 px-1.5 py-px text-[10px] text-amber-800 shadow-sm @min-[220px]:left-2.5 @min-[220px]:top-2.5 @min-[220px]:text-[11px]" title="Ochiq videodarslar asosida tuzilgan namuna kurs">Namuna</span>
          )}
          {/* Daraja yorlig'i — chap pastki burchakda: muqovaning asosiy qismini va yurakchani yopmaydi */}
          {LEVELS[course.level] && (
            <span className="badge absolute bottom-1.5 left-1.5 bg-surface/95 px-1.5 py-px text-[10px] text-ink shadow-sm @min-[220px]:bottom-2.5 @min-[220px]:left-2.5 @min-[220px]:px-2 @min-[220px]:text-[11px]">
              {LEVELS[course.level]}
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1 p-2.5 @min-[220px]:gap-2 @min-[220px]:p-4">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-brand-600 @min-[220px]:text-xs">
            {course.category?.name}
          </p>
          <h3 className="line-clamp-2 break-words text-[13px] font-bold leading-[1.35] group-hover:text-brand-700 @min-[220px]:text-base @min-[300px]:text-[17px]">{course.title}</h3>
          <p className="hidden text-sm text-muted line-clamp-2 @min-[260px]:block">{course.shortDescription}</p>

          <div className="flex min-w-0 items-center gap-2 text-[11px] text-muted @min-[220px]:text-sm @min-[220px]:text-ink">
            <span className="hidden @min-[220px]:contents"><Avatar user={course.teacher} size="size-7 text-[11px]" /></span>
            <span className="truncate">{fullName(course.teacher)}</span>
          </div>

          {/* Tor kartada 2 ta ko'rsatkich (darslar, baho); kengida — daraja va talabalar ham */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted @min-[220px]:gap-x-4 @min-[220px]:text-[13px]">
            <span className="inline-flex items-center gap-1"><BookOpen className="size-3.5 @min-[220px]:size-4" aria-hidden="true" />{course.lessonCount} dars</span>
            {course.rating && (rated ? (
              <span className="inline-flex items-center gap-1" aria-label={`O'rtacha baho ${course.rating.average}, ${course.rating.count} ta baho`}>
                <Star className="size-3.5 fill-amber-400 text-amber-400 @min-[220px]:size-4" aria-hidden="true" />{course.rating.average}
                <span className="hidden @min-[220px]:inline">({course.rating.count})</span>
              </span>
            ) : <span className="hidden @min-[220px]:inline">Hali baho yo'q</span>)}
            <span className="hidden items-center gap-1 @min-[260px]:inline-flex"><Signal className="size-4" aria-hidden="true" />{LEVELS[course.level]}</span>
            <span className="hidden items-center gap-1 @min-[220px]:inline-flex"><Users className="size-4" aria-hidden="true" />{course.studentCount}</span>
          </div>

          <div className="mt-auto pt-1.5">
            {course.isEnrolled && (
              <span className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-emerald-700 @min-[220px]:text-xs">
                <CheckCircle2 className="size-3.5" aria-hidden="true" /> Yozilgansiz
              </span>
            )}
            {/* Butun karta havola; bu — ko'rinadigan "tugma" (barmoq uchun ≥40px balandlik) */}
            <span className="flex h-10 w-full items-center justify-center gap-1 rounded-xl bg-brand-50 text-[13px] font-semibold text-brand-700 transition group-hover:bg-brand-600 group-hover:text-white @min-[220px]:h-11 @min-[220px]:text-sm">
              {course.isEnrolled ? 'Davom etish' : "Ko'rish"} <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </div>
        </div>
      </Link>
      {/* Yurakcha — havoladan tashqarida (tugma havola ichida bo'lmasligi kerak). Bosiladigan joy 44×44, ko'rinishi ixcham */}
      <FavoriteButton course={course} compact className="absolute right-0 top-0 z-10 @min-[220px]:right-1 @min-[220px]:top-1" />
    </div>
  );
}

// Kartalar to'ri (katalog, sevimlilar, bosh sahifa, o'qituvchi kurslari) — telefonda 2 ustun
export function CourseGrid({ children, className = '' }) {
  return (
    <div className="card-grid-wrap">
      <div className={cn('card-grid', className)}>{children}</div>
    </div>
  );
}
