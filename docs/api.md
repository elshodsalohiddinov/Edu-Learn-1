# EduLearn API — ULTRA 5.0 endpointlari

Prefiks: `/api/v1`. Autentifikatsiya — HttpOnly cookie (`/auth/login` yoki `/auth/admin/login` javobida o'rnatiladi).
Oldingi endpointlar (auth, kurslar, darslar, yozilish, admin) — [README.md](../README.md#rest-api) va `docs/EduLearn.postman_collection.json`.

**Javob formati:** `{ "success": true, "data": ..., "meta": ... }` yoki `{ "success": false, "message": "...", "code": "...", "errors": [...] }`.
`code` — mashina o'qiydigan xato kodi (masalan `AI_NOT_CONFIGURED`, `EMAIL_NOT_VERIFIED`), frontend unga qarab xabar ko'rsatadi.

Rollar: **G** — mehmon, **S** — talaba, **T** — o'qituvchi, **A** — super admin. "Egasi" — kurs muallifi (o'qituvchi) yoki admin.

## Email tasdiqlash

| Metod | Yo'l | Kim | Tavsif |
|---|---|---|---|
| POST | `/auth/verify-email` | hamma | `{ token }` (64 ta hex). Bir martalik, 24 soat. Xato — 400 `VERIFY_TOKEN_INVALID` |
| POST | `/auth/resend-verification` | kirgan | Yangi xat. 60 soniyada bir marta (429 `RESEND_COOLDOWN` + `Retry-After`), tasdiqlangan bo'lsa 400 `ALREADY_VERIFIED`. Javobda `verification.sent` — SMTP sozlanmagan bo'lsa `false` |

`POST /auth/register` javobida ham `verification: { sent, mode }` qaytadi. Tasdiqlanmagan talaba savol bera olmaydi (403 `EMAIL_NOT_VERIFIED`).

## Videolar (o'qituvchi uchun)

| Metod | Yo'l | Kim | Tavsif |
|---|---|---|---|
| GET | `/videos/preview?url=` | T, A | Havolani tekshiradi (YouTube/Vimeo oEmbed): mavjudmi, joylashtirish mumkinmi, nomi, muallifi |
| GET | `/videos/search?q=&language=` | T, A | YouTube qidiruv. `YOUTUBE_API_KEY` yo'q bo'lsa 503 `YOUTUBE_SEARCH_NOT_CONFIGURED` |

Katalog: `GET /courses?q=&hasVideo=true` — ko'p so'zli qidiruv (kirillcha ham), `%` va `_` oddiy belgi sifatida.

## Savol-javob

| Metod | Yo'l | Kim | Tavsif |
|---|---|---|---|
| GET | `/lessons/:lessonId/questions?filter=all\|mine\|unanswered` | yozilgan S, egasi | Dars savollari va javoblari |
| POST | `/lessons/:lessonId/questions` | yozilgan S (email tasdiqlangan) | `{ text }` 10–2000 belgi. O'qituvchiga bildirishnoma |
| PATCH / DELETE | `/questions/:questionId` | muallif (15 daqiqa, javobsiz) / admin | Tahrirlash, o'chirish |
| PATCH | `/questions/:questionId/status` | egasi | `{ status: VISIBLE\|HIDDEN }` |
| POST | `/questions/:questionId/answers` | egasi | Javob. Talabaga bildirishnoma |
| PATCH / DELETE | `/answers/:answerId` | javob muallifi / admin | |
| PATCH | `/answers/:answerId/status` | egasi | Moderatsiya |
| GET | `/teacher/questions?status=unanswered\|answered\|all` | T, A | Barcha kurslar bo'yicha savollar; `meta.unanswered` |

## Dars materiallari

| Metod | Yo'l | Kim | Tavsif |
|---|---|---|---|
| GET | `/lessons/:lessonId/materials` | yozilgan S, egasi | Ro'yxat; `meta.canManage` |
| POST | `/lessons/:lessonId/materials/link` | egasi | `{ title, url }`, faqat `https://` |
| POST | `/lessons/:lessonId/materials/file` | egasi | `multipart/form-data`: `file`, `title`. 10 MB gacha; PDF, DOC(X), PPT(X), XLS(X), ZIP, TXT, MD, PNG, JPG — kengaytma + MIME + fayl imzosi tekshiriladi |
| DELETE | `/materials/:materialId` | egasi | Fayl diskdan ham o'chadi |
| GET | `/materials/:materialId/download` | yozilgan S, egasi | Har doim `attachment` |

## Testlar (quiz)

| Metod | Yo'l | Kim | Tavsif |
|---|---|---|---|
| GET | `/courses/:courseId/quizzes` | egasi (to'liq) / yozilgan S (nashr qilinganlar + holat) | |
| POST | `/courses/:courseId/quizzes` | egasi | `{ title, description, passPercent, maxAttempts (0=cheksiz), timeLimitMinutes\|null, isFinal, isPublished, questions: [{ text, options: [4 ta { text, isCorrect }] }] }` — aynan bitta to'g'ri |
| GET | `/teacher/quizzes` | T, A | O'z kurslaridagi testlar |
| GET | `/quizzes/:quizId/manage` | egasi | Tahrirlash uchun (to'g'ri javoblar bilan) |
| PUT | `/quizzes/:quizId` | egasi | Urinishlar bo'lsa savollarni o'zgartirib bo'lmaydi — 409 `QUIZ_HAS_ATTEMPTS` |
| DELETE | `/quizzes/:quizId` | egasi | |
| GET | `/students/me/quizzes` | S | Yozilgan kurslardagi testlar va holati |
| POST | `/quizzes/:quizId/start` | yozilgan S | Urinish (ochiq bo'lsa — o'sha). `isCorrect` yuborilmaydi. `deadline`, `serverNow`. 409 `QUIZ_NO_ATTEMPTS` / `QUIZ_ALREADY_PASSED` |
| POST | `/quizzes/:quizId/submit` | urinish egasi | `{ attemptId, answers: [{ questionId, optionId }] }`. Vaqt + 1 daqiqadan kech — 0 ball. To'g'ri javoblar faqat o'tganda yoki urinishlar tugaganda. Yakuniy testdan o'tilsa sertifikat avtomatik |

## Sertifikatlar

| Metod | Yo'l | Kim | Tavsif |
|---|---|---|---|
| GET | `/courses/:courseId/certificate` | S | Shartlar: `{ eligible, lessons: { completed, total }, finalQuiz: { required, passed }, certificate }` |
| POST | `/courses/:courseId/certificate` | S | Olish. Shart bajarilmagan — 422 `CERT_NOT_ELIGIBLE` |
| GET | `/certificates/me` | S | Mening sertifikatlarim |
| GET | `/certificates/:code/pdf` | egasi, A | PDF (A4, DejaVu shrift) |
| GET | `/certificates/verify/:code` | hamma | Faqat ism, kurs, sana (email yo'q). Kod: `EL-XXXX-XXXX-XXXX` |

Shart: barcha nashr qilingan darslar tugatilgan (kamida 1 ta) + nashr qilingan yakuniy test bo'lsa — undan o'tilgan.

## Baholar va sharhlar

| Metod | Yo'l | Kim | Tavsif |
|---|---|---|---|
| GET | `/courses/:courseId/reviews` | hamma | `meta.summary { average\|null, count, distribution }`, `meta.mine`, `meta.canReview`, `meta.canModerate` |
| PUT | `/courses/:courseId/review` | yozilgan S | `{ rating 1–5, comment ≤1000 }` — bitta talaba, bitta sharh (yangilanadi) |
| DELETE | `/courses/:courseId/review` | S | O'z sharhini o'chirish |
| PATCH | `/reviews/:reviewId/status` | egasi | `{ status: VISIBLE\|HIDDEN }` — yashirilgan sharh o'rtachaga kirmaydi |

Kurs kartalari va kurs sahifasida `rating: { average, count }` qaytadi.

## Bildirishnomalar

| Metod | Yo'l | Kim | Tavsif |
|---|---|---|---|
| GET | `/notifications?unread=true&page=` | kirgan | `meta.unread` |
| GET | `/notifications/unread-count` | kirgan | Qo'ng'iroqcha uchun |
| PATCH | `/notifications/:notificationId/read` | egasi | Begonaniki — 404 |
| POST | `/notifications/read-all` | kirgan | |

Turlari: `NEW_LESSON` (dars nashr qilinganda, bir marta), `NEW_QUESTION`, `QUESTION_ANSWERED`, `ENROLLED` (o'qituvchiga), `ROLE_CHANGED` (admin rol o'zgartirganda, ariza qarori), `QUIZ_GRADED`, `CERTIFICATE_ISSUED`.

## AI yordamchi

| Metod | Yo'l | Kim | Tavsif |
|---|---|---|---|
| GET | `/ai/status` | kirgan | `{ configured }` |
| POST | `/ai/chat` | kirgan | `{ courseId?, lessonId?, action: chat\|explain\|quiz\|plan\|example\|recommend, message ≤1500, history ≤12 }`. Avval kirish huquqi (yozilmagan dars — 403), keyin `AI_API_KEY`: yo'q bo'lsa 503 `AI_NOT_CONFIGURED`. Xatolar: `AI_KEY_INVALID` 503, `AI_RATE_LIMITED` 429, `AI_TIMEOUT` 504, `AI_UPSTREAM` 502. `recommend` — tavsiyalar faqat bazadagi nashr qilingan kurslardan |
| POST | `/ai/chat/stream` | hamma (mehmon ham) | `/ai/chat` bilan bir xil so'rov, javob **Server-Sent Events** (`text/event-stream`): `{t:'delta', v}` — matn bo'lagi, `{t:'tool'}` — sayt bazasidan qidirilmoqda, `{t:'done', data}` — yakuniy javob (`/ai/chat` shakli), `{t:'error', status, code, message}`. Oqim boshlanishidan oldingi xatolar (422, 403, 429, 503) — oddiy JSON. Mijoz uzilsa AI so'rovi to'xtatiladi |

Cheklov: 10 daqiqada 20 so'rov.

## Statistika va tizim

| Metod | Yo'l | Kim | Tavsif |
|---|---|---|---|
| GET | `/stats/student` | S | Kurslar bo'yicha progress, 14 kunlik faollik, ketma-ket kunlar, testlar, sertifikatlar |
| GET | `/stats/teacher` | T (o'z kurslari), A (hammasi) | Talabalar, o'rtacha progress, tugatganlar, 6 oylik yozilishlar, savollar, test o'tish ulushi, o'rtacha baho |
| GET | `/admin/stats` | A | Platforma statistikasi (oldindan bor) |
| GET | `/admin/system` | A | Baza va papka tekshiruvi, integratsiyalar holati (kalitlarsiz), sonlar |

## To'garaklar (ULTRA 6)

`GET /clubs`, `GET /clubs/:slug`, `POST /clubs/:id/applications`, `GET /my/club-applications`, `POST /my/club-applications/:id/cancel`, `GET|PATCH /teacher/clubs[/:id]`, `GET /teacher/club-applications`, `PATCH /teacher/club-applications/:id/status`, `GET|POST|PATCH|DELETE /admin/clubs[/:id]`, `GET /admin/club-applications`, `PATCH /admin/club-applications/:id/status`, `GET /admin/clubs/statistics`. Rollar, holatlar va himoya: [clubs.md](clubs.md).
