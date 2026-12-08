// Email yuborish xizmati (SMTP, nodemailer). Faqat backendda ishlaydi — parollar .env da.
//
// Rejimlar:
//   SMTP sozlangan (SMTP_HOST + SMTP_FROM)  -> haqiqiy xat yuboriladi;
//   sozlanmagan + development               -> xat matni server konsoliga chiqadi ("Faqat development");
//   sozlanmagan + production                -> xat YUBORILMAYDI va bu ochiq aytiladi (soxta "yuborildi" yo'q).
const nodemailer = require('nodemailer');
const config = require('../config/env');

let transporter = null;
function getTransporter() {
  if (!config.mail.enabled) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.secure, // 465-port uchun true, 587 (STARTTLS) uchun false
      auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }
  return transporter;
}

// Natija: { sent: true } | { sent: false, mode: 'development' | 'disabled' | 'error' }
async function sendMail({ to, subject, text, html }) {
  const t = getTransporter();
  if (!t) {
    if (config.isTest) return { sent: false, mode: 'development' };
    if (!config.isProd) {
      console.log(`\n[email — faqat development, yuborilmadi] Kimga: ${to}\nMavzu: ${subject}\n${text}\n`);
      return { sent: false, mode: 'development' };
    }
    console.warn('[email] SMTP sozlanmagan — xat yuborilmadi.');
    return { sent: false, mode: 'disabled' };
  }
  try {
    await t.sendMail({ from: config.mail.from, to, subject, text, html });
    return { sent: true };
  } catch (err) {
    // Xato matnida parol bo'lmaydi; faqat sababini yozamiz
    console.error('[email] yuborib bo\'lmadi:', err.message);
    return { sent: false, mode: 'error' };
  }
}

// Foydalanuvchi matnini HTML ichiga qo'yishdan oldin xavfsizlantirish
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Bir xil ko'rinishdagi xat: sarlavha, matn, katta tugma, havola va amal qilish muddati
function actionEmail({ title, intro, buttonText, link, note }) {
  const text = `${title}\n\n${intro}\n\n${buttonText}: ${link}\n\n${note}\n\nEduLearn`;
  const html = `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:Arial,sans-serif;color:#0f172a">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px">
      <tr><td style="font-size:22px;font-weight:bold;color:#4f46e5">EduLearn</td></tr>
      <tr><td style="padding-top:20px;font-size:20px;font-weight:bold">${escapeHtml(title)}</td></tr>
      <tr><td style="padding-top:12px;font-size:15px;line-height:1.6;color:#475569">${escapeHtml(intro)}</td></tr>
      <tr><td style="padding-top:24px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:10px">${escapeHtml(buttonText)}</a></td></tr>
      <tr><td style="padding-top:20px;font-size:13px;color:#64748b">${escapeHtml(note)}</td></tr>
      <tr><td style="padding-top:12px;font-size:12px;color:#94a3b8;word-break:break-all">${escapeHtml(link)}</td></tr>
    </table>
  </td></tr></table></body></html>`;
  return { text, html };
}

module.exports = { sendMail, actionEmail };
