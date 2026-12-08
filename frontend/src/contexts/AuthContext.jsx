// Kim tizimga kirganini butun ilova bo'ylab saqlaydi.
// Sahifa yangilanganda (F5) foydalanuvchi /auth/me orqali qayta tiklanadi — cookie brauzerda turibdi.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services/authApi';

const AuthContext = createContext(null);

// Har bir rolning bosh sahifasi — login'dan keyin shu yerga yo'naltiriladi
export const HOME_BY_ROLE = {
  STUDENT: '/student/dashboard',
  TEACHER: '/teacher/dashboard',
  SUPER_ADMIN: '/admin/dashboard',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Sessiyani tekshirib bo'lmadi (server ishlamayapti, 429, 5xx) — bu "kirmagan" degani emas.
  // Bunday holatda foydalanuvchi login sahifasiga otilmaydi, "Qayta urinish" ko'rsatiladi.
  const [authError, setAuthError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const { user: u } = await authApi.me();
      setUser(u);
      setAuthError(null);
      return u;
    } catch (e) {
      // Faqat 401/403 — haqiqatan kirmagan (yoki bloklangan)
      if (e?.status === 401 || e?.status === 403) {
        setUser(null);
        setAuthError(null);
      } else {
        setAuthError(e);
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const retryAuth = useCallback(() => {
    setLoading(true);
    return refresh();
  }, [refresh]);

  useEffect(() => { refresh(); }, [refresh]);

  // admin: true — /auth/admin/login orqali (faqat SUPER_ADMIN); teacher: true — /auth/teacher/login (faqat TEACHER)
  const login = useCallback(async (credentials, { admin = false, teacher = false } = {}) => {
    const call = admin ? authApi.adminLogin : teacher ? authApi.teacherLogin : authApi.login;
    const { user: u } = await call(credentials);
    setUser(u);
    setAuthError(null);
    return u;
  }, []);

  const register = useCallback(async (body) => {
    const { user: u, verification } = await authApi.register(body);
    setUser(u);
    return { user: u, verification };
  }, []);

  const logout = useCallback(async () => {
    try { await authApi.logout(); } finally { setUser(null); }
  }, []);

  const value = useMemo(
    () => ({ user, loading, authError, retryAuth, login, register, logout, refresh, setUser, homePath: user ? HOME_BY_ROLE[user.role] : '/' }),
    [user, loading, authError, retryAuth, login, register, logout, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth faqat AuthProvider ichida ishlaydi');
  return ctx;
}
