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

