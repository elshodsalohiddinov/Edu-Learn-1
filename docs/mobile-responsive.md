# EduLearn — mobil moslashuv (mobile-first) hisoboti

Sana: 2026-12-04. Faqat frontend o'zgardi. Backend, API, marshrutlar va ruxsat tekshiruvlari o'zgarmadi.

## O'lchamlar tizimi

| Ekran | Kurs/dars kartalari | Konteyner chekkasi | Sarlavha |
|---|---|---|---|
| 320–639px (telefon) | **har doim 2 ustun**, oraliq 8px (400px dan 12px) | 12px (360px dan 16px) | 56px |
| 640–1023px | 3 ustun (joy ≥576px bo'lsa) | 24px | 64px |
| 1024px+ | 4 ustun (joy ≥896px bo'lsa) | 24–32px | 72px |
| 1440px+ | 4 ustun, kontent markazda (max 1280px) | — | — |

Ustunlar soni viewport bo'yicha emas, haqiqiy joy bo'yicha (`container queries`) hisoblanadi. Shuning uchun yon menyu ochiq panelda ham kartalar siqilib qolmaydi. Bir istisno bor: 640px dan tor ekranda doim 2 ustun.
Klasslar: `.card-grid-wrap` + `.card-grid` ([index.css](../frontend/src/styles/index.css)), komponent `CourseGrid` ([CourseCard.jsx](../frontend/src/components/CourseCard.jsx)).

