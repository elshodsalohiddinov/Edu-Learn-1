// Mavzu almashtirgich: Yorug' / Qorong'i / Tizim.
// variant="segmented" — menyu ichida uchta tugma; variant="icon" — sarlavhadagi bitta tugma (bosilganda aylanadi).
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { cn } from '../utils/format';

export const THEME_OPTIONS = [
  ['light', Sun, "Yorug'"],
  ['dark', Moon, "Qorong'i"],
  ['system', Monitor, 'Tizim'],
];

export default function ThemeToggle({ variant = 'segmented', className = '' }) {
  const { theme, resolved, setTheme } = useTheme();

  // Sarlavhadagi tugma: tanish quyosh/oy belgisi, bosilsa yorug' <-> qorong'i almashadi
  // ("Tizim" varianti foydalanuvchi menyusida va mobil menyuda qoladi)
  if (variant === 'icon') {
    const dark = resolved === 'dark';
    const Icon = dark ? Moon : Sun;
    const label = dark ? "Yorug' mavzuga o'tish" : "Qorong'i mavzuga o'tish";
    return (
      <button
        type="button"
        className={cn('btn btn-ghost btn-icon btn-sm', className)}
        onClick={() => setTheme(dark ? 'light' : 'dark')}
        aria-label={`${label} (hozir: ${dark ? "qorong'i" : "yorug'"}${theme === 'system' ? ', tizim sozlamasi' : ''})`}
        title={label}
      >
        <Icon className="size-5" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div className={cn('grid grid-cols-3 gap-1 rounded-xl bg-canvas p-1', className)} role="radiogroup" aria-label="Mavzu">
      {THEME_OPTIONS.map(([k, Icon, label]) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={theme === k}
          onClick={() => setTheme(k)}
          className={cn(
            'flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-semibold transition',
            theme === k ? 'bg-surface text-brand-700 shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          <Icon className="size-4" aria-hidden="true" /> {label}
        </button>
      ))}
    </div>
  );
}
