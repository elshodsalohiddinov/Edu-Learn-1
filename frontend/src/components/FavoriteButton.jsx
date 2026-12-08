// Yurakcha tugmasi: kursni sevimlilarga qo'shadi yoki olib tashlaydi.
// - talaba: bosilganda darhol to'ladi (optimistic), xato bo'lsa qaytadi;
// - mehmon: kirish sahifasiga yuboriladi va kirgach shu sahifaga qaytadi;
// - o'qituvchi va admin: tugma ko'rinmaydi (sevimlilar faqat talabalar uchun).
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Heart } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useFavorites } from '../contexts/FavoritesContext';
import { cn } from '../utils/format';

// compact: bosiladigan joy 44×44 (barmoq uchun), ko'rinadigan doira esa kichik (32px) — tor kartalar uchun
export default function FavoriteButton({ course, className = '', withLabel = false, compact = false }) {
  const { user } = useAuth();
  const { isFavorite, toggle } = useFavorites();
  const navigate = useNavigate();
  const location = useLocation();
  const [pop, setPop] = useState(false);

  if (user && user.role !== 'STUDENT') return null;
  const active = user ? isFavorite(course) : false;
  const label = active ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo\'shish';

  const onClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    if (!active) setPop(true); // faqat qo'shilganda kichik "urish" animatsiyasi
    toggle(course);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={withLabel ? undefined : label}
      title={label}
      className={cn(
        'fav-btn inline-flex items-center justify-center gap-2 rounded-full transition-[background-color,color,box-shadow,transform] duration-200',
        withLabel ? 'btn btn-outline' : compact ? 'group/fav size-11' : 'size-11 bg-surface/95 shadow-md hover:bg-surface',
        active ? 'text-pink-600' : 'text-ink/70 hover:text-pink-600',
        className,
      )}
    >
      {compact ? (
        <span className="grid size-8 place-items-center rounded-full bg-surface/95 shadow-md transition group-hover/fav:bg-surface">
          <Heart
            className={cn('size-4 transition-[fill,transform] duration-150', active && 'fill-current', pop && 'fav-pop')}
            onAnimationEnd={() => setPop(false)}
            aria-hidden="true"
          />
        </span>
      ) : (
        <Heart
          className={cn('size-5 transition-[fill,transform] duration-150', active && 'fill-current', pop && 'fav-pop')}
          onAnimationEnd={() => setPop(false)}
          aria-hidden="true"
        />
      )}
      {withLabel && <span>{active ? 'Sevimlilarda' : 'Sevimlilarga qo\'shish'}</span>}
    </button>
  );
}
