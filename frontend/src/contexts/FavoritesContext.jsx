// Sevimlilar holatini butun ilova bo'ylab bir xil saqlaydi: katalogda yurakcha bosilsa,
// kurs sahifasi va "Sevimlilar" sahifasi ham sahifa yangilanmasdan shu o'zgarishni ko'radi.
//
// Boshlang'ich qiymat serverdan keladi (course.isFavorite). Foydalanuvchi bosganda biz uni
// darhol o'zgartiramiz (optimistic UI), so'rov xato bo'lsa — eski holatga qaytaramiz (rollback).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { favoritesApi } from '../services/coursesApi';
import { useAuth } from './AuthContext';

const FavoritesContext = createContext(null);

export function FavoritesProvider({ children }) {
  const { user } = useAuth();
  // courseId -> true/false. Faqat shu sessiyada o'zgartirilgan kurslar saqlanadi.
  const [overrides, setOverrides] = useState({});
  const pending = useRef(new Set()); // bir kursga ketma-ket ikki so'rov yuborilmasin

  // Boshqa foydalanuvchi kirsa yoki chiqsa — eski belgilar tozalanadi
  useEffect(() => { setOverrides({}); }, [user?.id]);

  const isFavorite = useCallback((course) => overrides[course.id] ?? Boolean(course.isFavorite), [overrides]);

  const toggle = useCallback(async (course) => {
    if (pending.current.has(course.id)) return;
    const next = !(overrides[course.id] ?? Boolean(course.isFavorite));
    pending.current.add(course.id);
    setOverrides((o) => ({ ...o, [course.id]: next }));
    try {
      if (next) await favoritesApi.add(course.id);
      else await favoritesApi.remove(course.id);
      toast.success(next ? 'Kurs sevimlilarga qo\'shildi' : 'Kurs sevimlilardan olib tashlandi');
    } catch (e) {
      setOverrides((o) => ({ ...o, [course.id]: !next })); // xato — orqaga qaytaramiz
      toast.error(e.message || 'Saqlab bo\'lmadi. Qayta urinib ko\'ring.');
    } finally {
      pending.current.delete(course.id);
    }
  }, [overrides]);

  const value = useMemo(() => ({ isFavorite, toggle, overrides }), [isFavorite, toggle, overrides]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites faqat FavoritesProvider ichida ishlaydi');
  return ctx;
}
