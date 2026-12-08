// Mavzu (tema): Yorug' / Qorong'i / Tizim. Tanlov localStorage'da saqlanadi.
// "Tizim" — operatsion tizim sozlamasiga ergashadi va u o'zgarsa darhol moslashadi.
// <html> ga `dark` klassi qo'yiladi; index.html dagi kichik skript sahifa ochilishidagi "oq chaqnash"ni oldini oladi.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const THEME_KEY = 'edulearn-theme';
const ThemeContext = createContext(null);

const readStored = () => {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
  } catch { return 'system'; }
};
const systemDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readStored);
  const [sysDark, setSysDark] = useState(systemDark);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return undefined;
    const on = (e) => setSysDark(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const resolved = theme === 'system' ? (sysDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolved === 'dark');
    root.style.colorScheme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#0b1020' : '#4F46E5');
  }, [resolved]);

  // Boshqa oynada tema o'zgarsa — shu oynada ham
  useEffect(() => {
    const on = (e) => { if (e.key === THEME_KEY) setThemeState(readStored()); };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);

  const setTheme = useCallback((t) => {
    setThemeState(t);
    try { localStorage.setItem(THEME_KEY, t); } catch { /* maxfiy rejim */ }
  }, []);

  const value = useMemo(() => ({ theme, resolved, setTheme }), [theme, resolved, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext) || { theme: 'light', resolved: 'light', setTheme: () => {} };
}
