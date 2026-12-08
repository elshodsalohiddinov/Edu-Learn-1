# EduLearn API — ULTRA 5.0 endpointlari

Prefiks: `/api/v1`. Autentifikatsiya — HttpOnly cookie (`/auth/login` yoki `/auth/admin/login` javobida o'rnatiladi).
Oldingi endpointlar (auth, kurslar, darslar, yozilish, admin) — [README.md](../README.md#rest-api) va `docs/EduLearn.postman_collection.json`.

**Javob formati:** `{ "success": true, "data": ..., "meta": ... }` yoki `{ "success": false, "message": "...", "code": "...", "errors": [...] }`.
`code` — mashina o'qiydigan xato kodi (masalan `AI_NOT_CONFIGURED`, `EMAIL_NOT_VERIFIED`), frontend unga qarab xabar ko'rsatadi.

Rollar: **G** — mehmon, **S** — talaba, **T** — o'qituvchi, **A** — super admin. "Egasi" — kurs muallifi (o'qituvchi) yoki admin.

