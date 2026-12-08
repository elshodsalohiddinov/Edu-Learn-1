// Backend bilan ishlash uchun yagona axios mijoz.
// withCredentials: true — HttpOnly cookie (JWT) har bir so'rov bilan avtomatik yuboriladi.
// Token JavaScript'da umuman saqlanmaydi (localStorage ishlatilmaydi) — XSS dan himoya.
import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Backend xatosini bir xil ko'rinishga keltiramiz: { status, message, errors }
export class ApiError extends Error {
  constructor(status, message, errors = [], code) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.code = code; // masalan AI_NOT_CONFIGURED — aniq holatni bilish uchun
  }
}

api.interceptors.response.use(
  (res) => res,
  (err) => {
    // Foydalanuvchi so'rovni o'zi bekor qilgan (masalan, yangi harf yozdi) — bu xato emas
    if (err.code === 'ERR_CANCELED') return Promise.reject(err);
    if (!err.response) {
      return Promise.reject(new ApiError(0, 'Server bilan aloqa yo\'q. Internetni tekshiring.'));
    }
    const { status, data } = err.response;
    // API umuman javob bermadi (server o'chiq — dev proksi bo'sh 500/502/504 qaytaradi)
    if (!data?.message && status >= 500) {
      return Promise.reject(new ApiError(status, "Server vaqtincha ishlamayapti. Bir ozdan keyin qayta urinib ko'ring.", [], 'SERVER_DOWN'));
    }
    return Promise.reject(new ApiError(status, data?.message || 'Xatolik yuz berdi', data?.errors || [], data?.code));
  },
);

// { success, data, meta } -> { data, meta }
export const unwrap = (res) => ({ data: res.data?.data, meta: res.data?.meta });
export const dataOf = (res) => res.data?.data;
