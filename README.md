# EduLearn — kurslarga yozilish platformasi

"Web texnologiyalar" fanidan semestr yakuniy jamoaviy loyihasi (mavzu №3).

EduLearn — onlayn kurslar platformasi:

- **mehmon** kurslar katalogini ko'radi, qidiradi va filtrlaydi;
- **talaba** ro'yxatdan o'tadi, kursga yoziladi, darslarni o'qiydi va progressini kuzatadi;
- **o'qituvchi** kurs va darslar yaratadi, o'z talabalarining natijalarini ko'radi;
- **super admin** foydalanuvchilar va rollarni boshqaradi, kurslarni tasdiqlaydi, statistikani ko'radi;
- **to'garaklar** (ULTRA 6): jonli mashg'ulotlarga ism, familiya va telefon bilan ariza qoldirish; arizani to'garak rahbari yoki admin ko'rib chiqadi. Batafsil: [docs/clubs.md](docs/clubs.md).

**ULTRA 5.0 imkoniyatlari:** tekshirilgan videodarslar, kengaytirilgan qidiruv, dars ostida savol-javob, dars materiallari, testlar va PDF sertifikat, baholar va sharhlar, sayt ichidagi bildirishnomalar, email tasdiqlash, **EduLearn AI ustoz** — sayt bo'ylab o'ng pastki burchakdagi AI chat (Google Gemini yoki Anthropic Claude — kalitga qarab; savolga ustoz kabi javob beradi, sayt bazasidan kurs va darslarni topib havola beradi), real statistika grafiklari, yorug'/qorong'i mavzu. Batafsil: [docs/features-ultra5.md](docs/features-ultra5.md), API: [docs/api.md](docs/api.md), testlar: [docs/test-report.md](docs/test-report.md).

**Mobil moslashuv:** telefonda (320–639px) kurs va dars kartalari doim 2 ustunda, videopleer to'liq kenglikda; talaba uchun pastki menyu, jadvallar tor joyda kartaga aylanadi, modal oynalar telefonda pastdan chiqadi. 13 ekran o'lchamida tekshirilgan: [docs/mobile-responsive.md](docs/mobile-responsive.md).

Login sahifasida rol tanlash yo'q. Talaba va o'qituvchilar `/login` sahifasida email + parol yoki **Google** orqali kiradi, rol esa bazadagi `role` maydonidan olinadi. Administrator alohida **`/admin/login`** ("EduLearn Control Center") sahifasidan kiradi.

## Texnologiyalar

| Qism | Texnologiyalar |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, Axios, React Hook Form + Zod, Recharts, lucide-react, react-hot-toast |
| Backend | Node.js, Express 5, Prisma ORM 7, Zod, JWT (HttpOnly cookie), bcryptjs, helmet, cors, express-rate-limit |
| Ma'lumotlar bazasi | PostgreSQL. Lokalda `embedded-postgres` orqali ishlaydi, o'rnatish shart emas |
| Testlar | Vitest + Supertest (backend, 185 ta), Vitest + React Testing Library (frontend, 52 ta), e2e skript (36 ta tekshiruv) |
| ULTRA 5.0 | Google Gemini REST (`fetch`) yoki `@anthropic-ai/sdk` (AI ustoz), `pdfkit` + DejaVu shrifti (sertifikat PDF), `multer` (materiallar), YouTube/Vimeo oEmbed (video tekshiruvi) |

