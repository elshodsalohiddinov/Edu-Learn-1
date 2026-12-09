// Express ilovasi: xavfsizlik middleware'lari, API marshrutlari, frontend build, xatolar.
// server.js uni ishga tushiradi; testlar esa shu `app` ni to'g'ridan-to'g'ri ishlatadi.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const config = require('./config/env');
const routes = require('./routes/index'); // Vercel papka nomini (./routes) .cjs ga o'girganda topa olmaydi — fayl aniq ko'rsatiladi
const { apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render/Railway kabi proksi ortida to'g'ri IP uchun

// index.html dagi kichik ichki skript (qorong'i mavzuni sahifa chizilishidan oldin yoqadi — "oq chaqnash" bo'lmasin).
// CSP ichki skriptlarni taqiqlaydi; faqat aynan shu skriptga uning SHA-256 xeshi orqali ruxsat beriladi
// ('unsafe-inline' ishlatilmaydi). Xesh build'dagi faylning o'zidan hisoblanadi — skript o'zgarsa ham mos keladi.
const indexHtml = path.join(config.clientDist, 'index.html');
const inlineScriptHashes = fs.existsSync(indexHtml)
  ? [...fs.readFileSync(indexHtml, 'utf8').matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    // Brauzer HTML'ni o'qiyotganda qator oxirlarini (Windows CRLF) LF ga aylantiradi — xesh shu matndan hisoblanadi
    .map((m) => `'sha256-${crypto.createHash('sha256').update(m[1].replace(/\r\n?/g, '\n')).digest('base64')}'`)
  : [];

// Xavfsizlik sarlavhalari (CSP, clickjacking himoyasi va h.k.)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", ...inlineScriptHashes],
        imgSrc: ["'self'", 'data:', 'https:'],
        frameSrc: ['https://www.youtube-nocookie.com', 'https://www.youtube.com', 'https://player.vimeo.com'],
        connectSrc: ["'self'"],
        // Lokal tarmoqda (http://192.168...) ishlashi uchun https ga majburlamaymiz
        upgradeInsecureRequests: null,
      },
    },
    crossOriginEmbedderPolicy: false,
    // COOP faqat https'da ishlaydi; lokal tarmoqda (http://172.20...) brauzer uni rad etib, konsolga xato yozadi.
    // Haqiqiy serverda (production, https) yoqilgan qoladi.
    crossOriginOpenerPolicy: config.isProd ? { policy: 'same-origin' } : false,
    originAgentCluster: config.isProd,
  }),
);

// gzip siqish: JS/CSS/JSON ~3–4 barobar kichrayadi (telefon/hotspotda sezilarli tezlashadi).
// AI oqimi (text/event-stream, "no-transform") siqilmaydi — bo'laklar darhol yetib boradi.
app.use(compression({ threshold: 1024 }));

// CORS: faqat ruxsat etilgan frontend manzillari, cookie bilan
app.use(cors({ origin: config.corsOrigins, credentials: true }));
app.use(express.json({ limit: '200kb' }));
app.use(cookieParser());

app.get('/api/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));
app.use('/api/v1', apiLimiter, routes);
app.use('/api', notFound);

// Production: React build (frontend/dist) ni ham shu server tarqatadi — bitta port, bitta domen.
if (fs.existsSync(path.join(config.clientDist, 'index.html'))) {
  // /assets/* fayllari nomida xesh bor (index-DPR-SuVz.js) — mazmuni o'zgarsa nomi ham o'zgaradi.
  // Shuning uchun brauzer ularni 1 yil saqlaydi va qayta so'ramaydi (ikkinchi ochilish deyarli bir zumda).
  app.use('/assets', express.static(path.join(config.clientDist, 'assets'), { index: false, immutable: true, maxAge: '365d', fallthrough: false }));
  app.use(express.static(config.clientDist, { index: false, maxAge: '1h' }));
  // React Router sahifalari (/courses/react, /admin/users ...) — hammasiga index.html.
  // index.html keshlanmaydi: yangi build chiqsa, foydalanuvchi darhol yangi versiyani oladi.
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(config.clientDist, 'index.html'));
  });
}

app.use(errorHandler);

module.exports = app;
