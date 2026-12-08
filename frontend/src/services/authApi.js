import { api, dataOf } from './api';

export const authApi = {
  register: (body) => api.post('/auth/register', body).then(dataOf),
  login: (body) => api.post('/auth/login', body).then(dataOf),
  // Administrator alohida endpoint orqali kiradi ("EduLearn Control Center")
  adminLogin: (body) => api.post('/auth/admin/login', body).then(dataOf),
  // O'qituvchilar paneli uchun alohida kirish (faqat TEACHER)
  teacherLogin: (body) => api.post('/auth/teacher/login', body).then(dataOf),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me').then(dataOf),
  config: () => api.get('/auth/config').then(dataOf),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }).then(dataOf),
  resetPassword: (body) => api.post('/auth/reset-password', body).then(dataOf),
};

// Google bilan kirish — bu fetch emas, brauzer to'liq sahifa sifatida o'tadi (Google sahifasiga yo'naltiriladi)
export function googleUrl({ mode = 'login', returnTo } = {}) {
  const base = import.meta.env.VITE_API_URL || '/api/v1';
  const params = new URLSearchParams({ mode });
  if (returnTo) params.set('returnTo', returnTo);
  return `${base}/auth/google?${params}`;
}

export const usersApi = {
  me: () => api.get('/users/me').then(dataOf),
  update: (body) => api.patch('/users/me', body).then(dataOf),
  changePassword: (body) => api.patch('/users/me/password', body),
};
