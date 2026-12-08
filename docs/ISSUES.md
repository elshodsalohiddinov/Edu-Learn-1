# GitHub Issues ro'yxati

Har bir qatorni GitHub'da alohida Issue qilib oching: **Issues → New issue**. Mas'ul a'zoni **Assignees** ga, haftani **Milestone** ga qo'ying.

Har bir issue uchun alohida branch oching, ishni Pull Request orqali yuboring va PR tavsifiga `Closes #N` yozing. PR'ni boshqa a'zo review qilgandan keyin merge qilinadi.

Belgilar: **TL** — team lead, **BE** — backend, **DB** — ma'lumotlar bazasi, **FE** — frontend.

## Milestone: 11-hafta (28-noyabrgacha)
| # | Issue | Mas'ul | Branch |
|---|---|---|---|
| 1 | Repo tuzilmasi, .gitignore, .env.example, README skeleti | TL | `chore/repo-setup` |
| 2 | DB sxemasi (ERD) va endpointlar ro'yxatini docs/PLAN.md ga yozish | TL + DB | `docs/plan` |
| 3 | Prisma sxemasi: users, categories, courses, lessons, enrollments, lesson_progress | DB | `feature/prisma-schema` |
| 4 | Lokal PostgreSQL skripti va birinchi migratsiya | DB | `feature/local-db` |

