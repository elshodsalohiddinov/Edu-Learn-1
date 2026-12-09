// Vercel (serverless) uchun kirish nuqtasi.
// Ilova ishga tushishda xato bersa, Vercel uni qayta yuklashga urinadi va asl xato o'rniga
// chalg'ituvchi ikkinchi xato ("argument handler must be a function") ko'rinadi.
// Shu yerda asl xato ushlanadi, logga yoziladi va 500 javobida qisqa ko'rinishda qaytariladi.
let app;
try {
  app = require('./app');
} catch (err) {
  console.error('[startup] Ilova ishga tushmadi:', err);
  const express = require('express');
  const reason = String((err && err.stack) || err).split('\n').slice(0, 8).join('\n');
  app = express();
  app.use((_req, res) => {
    res.status(500).json({ success: false, message: 'Server ishga tushmadi', startupError: reason });
  });
}

module.exports = app;
