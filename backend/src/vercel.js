// Vercel (serverless) uchun kirish nuqtasi.
// Ilova ishga tushishda xato bersa, Vercel uni qayta yuklashga urinadi va asl xato o'rniga
// chalg'ituvchi ikkinchi xato ("argument handler must be a function") ko'rinadi.
// Shu yerda asl xato ushlanadi va to'liq holda Vercel loglariga yoziladi;
// foydalanuvchiga esa tafsilotsiz 503 javobi qaytadi (ichki yo'llar va xato matni oshkor qilinmaydi).
let app;
try {
  app = require('./app');
} catch (err) {
  console.error('[startup] Ilova ishga tushmadi:', err);
  const express = require('express');
  app = express();
  app.use((_req, res) => {
    res.status(503).json({ success: false, message: 'Server vaqtincha ishlamayapti. Birozdan keyin urinib ko\'ring.' });
  });
}

module.exports = app;
