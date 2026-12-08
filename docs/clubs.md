# To'garaklar moduli (ULTRA 6)

Sana: 2026-12-04. Stack o'zgarmagan: React 19 + Vite + Tailwind 4 (frontend), Node.js + Express 5 + Prisma 7 + PostgreSQL (backend), Zod, JWT cookie.

## 1. Nima bu?

To'garak — muntazam jonli mashg'ulot (masalan, robototexnika, ingliz tili klubi). Kursdan farqi: videodars emas, jadval, rahbar (o'qituvchi) va **joylar soni** bor. Foydalanuvchi to'garakka **ariza** qoldiradi, rahbar yoki administrator uni ko'rib chiqadi.

## 2. Yozilish qanday ishlaydi?

1. Mehmon yoki talaba `/clubs` katalogini ochadi (qidiruv, format filtri, "Faqat qabul ochiq").
2. To'garak sahifasida (`/clubs/:slug`) forma: **Ism, Familiya, Telefon** (majburiy), Email, yosh guruhi (faqat yosh chegarasi bo'lsa), izoh (ixtiyoriy), **rozilik** belgisi (majburiy, Maxfiylik siyosatiga havola bilan).
3. Telefon maydoni `+998 XX XXX XX XX` niqobi bilan; `type="tel"`, `inputmode="tel"`, `autocomplete="tel"`. Xalqaro raqam (`+7 ...`) ham qabul qilinadi. Serverda raqam `+998901234567` ko'rinishiga keltiriladi.
4. Yuborilgach: ariza raqami (`TG-XXXXXXXX`, tasodifiy, ketma-ket emas) va holat "Ko'rib chiqilmoqda" ko'rsatiladi. Kirgan talaba holatni **"To'garak arizalarim"** (`/student/club-applications`) bo'limida kuzatadi va arizani bekor qila oladi.
5. Rahbar va administratorlarga sayt ichidagi bildirishnoma boradi. Qaror qabul qilinganda talabaga ham bildirishnoma boradi.

Akkaunt shart emas — mehmon ham ariza yubora oladi. O'qituvchi/admin akkaunti bilan ariza yuborib bo'lmaydi (403).

## 3. Holatlar

| Holat | Ma'nosi | Kim o'zgartiradi |
|---|---|---|
| `PENDING` | Ko'rib chiqilmoqda | — (yangi ariza) |
| `APPROVED` | Qabul qilindi (joy band) | rahbar / admin: `PENDING → APPROVED` |
| `REJECTED` | Rad etildi (sabab yozish mumkin, arizachiga ko'rinadi) | rahbar / admin: `PENDING → REJECTED` |
| `CANCELLED` | Bekor qilindi (joy bo'shaydi) | talaba o'zi (`PENDING/APPROVED`) yoki rahbar/admin (`APPROVED → CANCELLED`) |

Boshqa o'tishlar (masalan, rad etilganni qabul qilish) — **409**.

