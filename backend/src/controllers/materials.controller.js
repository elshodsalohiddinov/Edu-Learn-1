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

