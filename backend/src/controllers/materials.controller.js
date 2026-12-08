// Dars materiallari: HTTPS havola yoki yuklangan fayl.
// Fayl xavfsizligi:
//  - faqat ruxsat etilgan turlar (kengaytma + MIME + fayl boshidagi "sehrli baytlar" uchalasi tekshiriladi);
//  - hajm 10 MB gacha; diskda tasodifiy nom bilan saqlanadi (foydalanuvchi bergan nom yo'lga tushmaydi);
//  - yuklab olish faqat API orqali va faqat darsga kirish huquqi bor foydalanuvchiga (to'g'ridan-to'g'ri havola yo'q);
//  - har doim "attachment" sifatida beriladi — brauzer faylni sayt ichida ishga tushirmaydi.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const multer = require('multer');
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/http');
const { lessonAccess } = require('../services/lessonAccess');

const UPLOAD_DIR = path.resolve(__dirname, '../../uploads/materials');
const MAX_BYTES = 10 * 1024 * 1024;

const PDF = [0x25, 0x50, 0x44, 0x46]; // %PDF
const ZIP = [0x50, 0x4b, 0x03, 0x04]; // docx, pptx, xlsx, zip
const OLE = [0xd0, 0xcf, 0x11, 0xe0]; // eski doc, ppt, xls
const PNG = [0x89, 0x50, 0x4e, 0x47];
const JPG = [0xff, 0xd8, 0xff];
const TYPES = {
  '.pdf': { mime: ['application/pdf'], magic: PDF },
  '.docx': { mime: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'], magic: ZIP },
  '.pptx': { mime: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'], magic: ZIP },
  '.xlsx': { mime: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], magic: ZIP },
  '.zip': { mime: ['application/zip', 'application/x-zip-compressed'], magic: ZIP },
  '.doc': { mime: ['application/msword'], magic: OLE },
  '.ppt': { mime: ['application/vnd.ms-powerpoint'], magic: OLE },
  '.xls': { mime: ['application/vnd.ms-excel'], magic: OLE },
  '.png': { mime: ['image/png'], magic: PNG },
  '.jpg': { mime: ['image/jpeg'], magic: JPG },
  '.jpeg': { mime: ['image/jpeg'], magic: JPG },
  '.txt': { mime: ['text/plain'], text: true },
  '.md': { mime: ['text/markdown', 'text/plain', 'application/octet-stream'], text: true },
};
const startsWith = (buf, sig) => sig.every((b, i) => buf[i] === b);

function checkFile(file) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const t = TYPES[ext];
  if (!t) throw ApiError.unprocessable(`Bu fayl turi ruxsat etilmagan. Ruxsat: ${Object.keys(TYPES).join(', ')}`);
  if (!t.mime.includes(file.mimetype)) throw ApiError.unprocessable('Fayl turi kengaytmasiga mos emas');
  if (t.magic && !startsWith(file.buffer, t.magic)) throw ApiError.unprocessable('Fayl mazmuni uning turiga mos emas');
  if (t.text && file.buffer.includes(0)) throw ApiError.unprocessable('Matnli fayl ichida ikkilik ma\'lumot bor');
  return ext;
}

// Fayl nomini xavfsiz holatga keltiradi (faqat ko'rsatish va yuklab olishdagi nom uchun)
const safeName = (name) => path.basename(String(name || 'fayl'))
  .replace(/[^\p{L}\p{N}._ ()-]/gu, '_')
  .slice(0, 150) || 'fayl';

// multer: fayl xotirada (10 MB gacha), keyin tekshirilib diskka yoziladi
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1, fields: 5 } }).single('file');
function uploadMiddleware(req, res, next) {
  upload(req, res, (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE') return next(ApiError.unprocessable('Fayl hajmi 10 MB dan oshmasligi kerak'));
    if (err) return next(ApiError.badRequest('Faylni yuklab bo\'lmadi'));
    return next();
  });
}

function toMaterial(m) {
  return {
    id: m.id,
    lessonId: m.lessonId,
    title: m.title,
    kind: m.kind,
    url: m.kind === 'LINK' ? m.url : null,
    fileName: m.fileName,
    mimeType: m.mimeType,
    sizeBytes: m.sizeBytes,
    createdAt: m.createdAt,
  };
}

// GET /api/v1/lessons/:lessonId/materials
async function list(req, res) {
  const { lessonId } = req.valid.params;
  const { manager } = await lessonAccess(req.user, lessonId);
  const rows = await prisma.lessonMaterial.findMany({ where: { lessonId }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
  sendSuccess(res, rows.map(toMaterial), { meta: { canManage: manager } });
}

async function requireManager(user, lessonId) {
  const access = await lessonAccess(user, lessonId);
  if (!access.manager) throw ApiError.forbidden('Materialni faqat kurs o\'qituvchisi yoki admin qo\'sha oladi');
  return access;
}

// POST /api/v1/lessons/:lessonId/materials/link
async function addLink(req, res) {
  const { lessonId } = req.valid.params;
  await requireManager(req.user, lessonId);
  const m = await prisma.lessonMaterial.create({ data: { lessonId, kind: 'LINK', title: req.valid.body.title, url: req.valid.body.url } });
  sendSuccess(res, toMaterial(m), { status: 201 });
}

// POST /api/v1/lessons/:lessonId/materials/file  (multipart: file, title)
async function addFile(req, res) {
  const { lessonId } = req.valid.params;
  await requireManager(req.user, lessonId);
  if (!req.file) throw ApiError.unprocessable('Fayl tanlanmagan', [{ field: 'file', message: 'Fayl tanlang' }]);
  const ext = checkFile(req.file);
  const title = String(req.body?.title || '').trim().slice(0, 150) || safeName(req.file.originalname);
  const storedName = `${crypto.randomBytes(16).toString('hex')}${ext}`;
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, storedName), req.file.buffer, { flag: 'wx' });
  const m = await prisma.lessonMaterial.create({
    data: {
      lessonId, kind: 'FILE', title, fileName: safeName(req.file.originalname), storedName, mimeType: req.file.mimetype, sizeBytes: req.file.size,
    },
  });
  sendSuccess(res, toMaterial(m), { status: 201 });
}

async function findMaterial(user, materialId) {
  const m = await prisma.lessonMaterial.findUnique({ where: { id: materialId } });
  if (!m) throw ApiError.notFound('Material topilmadi');
  const access = await lessonAccess(user, m.lessonId);
  return { m, ...access };
}

// DELETE /api/v1/materials/:materialId
async function remove(req, res) {
  const { m, manager } = await findMaterial(req.user, req.valid.params.materialId);
  if (!manager) throw ApiError.forbidden('Materialni faqat kurs o\'qituvchisi yoki admin o\'chira oladi');
  await prisma.lessonMaterial.delete({ where: { id: m.id } });
  if (m.storedName) await fs.unlink(path.join(UPLOAD_DIR, m.storedName)).catch(() => {});
  res.status(204).end();
}

// GET /api/v1/materials/:materialId/download — faqat darsga kirish huquqi borlarga
async function download(req, res) {
  const { m } = await findMaterial(req.user, req.valid.params.materialId);
  if (m.kind !== 'FILE' || !m.storedName) throw ApiError.notFound('Fayl topilmadi');
  const file = path.join(UPLOAD_DIR, path.basename(m.storedName));
  try {
    await fs.access(file);
  } catch {
    throw ApiError.notFound('Fayl serverda topilmadi');
  }
  res.setHeader('Cache-Control', 'private, no-store');
  res.download(file, m.fileName || 'fayl', { headers: { 'Content-Type': m.mimeType || 'application/octet-stream' } });
}

module.exports = { list, addLink, addFile, remove, download, uploadMiddleware, UPLOAD_DIR };
