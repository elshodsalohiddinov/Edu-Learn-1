// Sertifikat PDF (pdfkit). Shrift — DejaVu Sans (lotin, kirill va o'zbekcha ʻ belgilarini to'liq qo'llaydi).
const path = require('node:path');
const PDFDocument = require('pdfkit');
const config = require('../config/env');

const FONT_DIR = path.join(path.dirname(require.resolve('dejavu-fonts-ttf/package.json')), 'ttf');
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const uzDate = (d) => `${d.getDate()}-${MONTHS[d.getMonth()]}, ${d.getFullYear()}-yil`;

function renderCertificate(cert, stream) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, info: { Title: `Sertifikat ${cert.code}`, Author: 'EduLearn' } });
  doc.registerFont('regular', path.join(FONT_DIR, 'DejaVuSans.ttf'));
  doc.registerFont('bold', path.join(FONT_DIR, 'DejaVuSans-Bold.ttf'));
  doc.pipe(stream);
  const W = doc.page.width;
  const H = doc.page.height;
  const BRAND = '#4F46E5';

  doc.rect(0, 0, W, H).fill('#F8F9FD');
  doc.lineWidth(3).strokeColor(BRAND).rect(24, 24, W - 48, H - 48).stroke();
  doc.lineWidth(0.8).strokeColor('#C7D2FE').rect(34, 34, W - 68, H - 68).stroke();

  doc.fillColor(BRAND).font('bold').fontSize(22).text('EduLearn', 0, 70, { align: 'center', width: W });
  doc.fillColor('#64748B').font('regular').fontSize(11).text('Onlayn ta\'lim platformasi', 0, 98, { align: 'center', width: W });
  doc.fillColor('#0F172A').font('bold').fontSize(34).text('SERTIFIKAT', 0, 145, { align: 'center', width: W, characterSpacing: 4 });
  doc.fillColor('#475569').font('regular').fontSize(13).text('Ushbu sertifikat shuni tasdiqlaydiki', 0, 200, { align: 'center', width: W });
  doc.fillColor('#0F172A').font('bold').fontSize(28).text(cert.fullName, 60, 228, { align: 'center', width: W - 120 });
  doc.fillColor('#475569').font('regular').fontSize(13).text('quyidagi kursni muvaffaqiyatli yakunladi:', 0, 280, { align: 'center', width: W });
  doc.fillColor(BRAND).font('bold').fontSize(20).text(`«${cert.courseTitle}»`, 80, 306, { align: 'center', width: W - 160 });

  const y = H - 150;
  doc.fillColor('#0F172A').font('bold').fontSize(11).text('Berilgan sana', 90, y);
  doc.font('regular').fillColor('#475569').text(uzDate(new Date(cert.issuedAt)), 90, y + 16);
  doc.font('bold').fillColor('#0F172A').text('Sertifikat raqami', W - 290, y, { width: 200, align: 'right' });
  doc.font('regular').fillColor('#475569').text(cert.code, W - 290, y + 16, { width: 200, align: 'right' });
  doc.fontSize(9).fillColor('#64748B').text(
    `Haqiqiyligini tekshirish: ${config.appUrl}/certificates/verify/${cert.code}`,
    0, H - 78, { align: 'center', width: W },
  );
  doc.fontSize(8).text('EduLearn platformasining ichki sertifikati. Davlat namunasidagi hujjat emas.', 0, H - 62, { align: 'center', width: W });
  doc.end();
}

module.exports = { renderCertificate };
