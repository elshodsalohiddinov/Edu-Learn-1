// To'garaklar: ochiq katalog, ariza yuborish, talabaning arizalari, o'qituvchi va admin boshqaruvi.
// Shaxsiy ma'lumot (telefon, email) faqat ariza egasiga, to'garak o'qituvchisiga va adminga qaytadi.
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { sendSuccess, paginate, pageMeta } = require('../utils/http');
const { escapeLike, searchTerms } = require('../utils/search');
const { uniqueSlug } = require('../utils/slugify');
const { audit } = require('../services/audit');
const { notifySafe } = require('../services/notify');
const C = require('../services/clubs');

const skipTake = (pg) => { const { skip, take } = paginate(pg); return { skip, take }; };

// ---------- Ochiq katalog ----------
function searchWhere(search) {
  const terms = searchTerms(search || '');
  if (!terms.length) return {};
  return {
    AND: terms.map((variants) => ({
      OR: variants.flatMap((v) => {
        const c = { contains: escapeLike(v), mode: 'insensitive' };
        return [{ title: c }, { shortDescription: c }, { description: c }, { category: { name: c } }, { teacher: { OR: [{ firstName: c }, { lastName: c }] } }];
      }),
    })),
  };
}

// GET /clubs — faqat nashr qilinganlar
async function list(req, res) {
  const { search, mode, category, open, ...pg } = req.valid.query;
  const where = {
    status: 'PUBLISHED',
    ...(mode ? { mode } : {}),
    ...(category ? { category: { slug: category } } : {}),
    ...(open ? { enrollmentOpen: true } : {}),
    ...searchWhere(search),
  };
  const [rows, total] = await Promise.all([
    prisma.club.findMany({ where, include: C.CLUB_INCLUDE, orderBy: [{ enrollmentOpen: 'desc' }, { createdAt: 'desc' }], ...skipTake(pg) }),
    prisma.club.count({ where }),
  ]);
  let clubs = await C.toClubs(rows);
  // "Faqat ochiq" filtrida to'lganlar ham chiqmaydi
  if (open) clubs = clubs.filter((c) => c.enrollment === 'OPEN');
  sendSuccess(res, clubs, { meta: pageMeta(pg, total) });
}

