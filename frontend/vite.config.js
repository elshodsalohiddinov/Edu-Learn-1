// Vite sozlamalari. /api so'rovlari backendga (3000-port) yo'naltiriladi —
// shunda frontend va backend bitta "origin" da ishlaydi va HttpOnly cookie muammosiz yuradi.
//
// Ikkala rejim ham BIR XIL manzilda ochiladi: http://localhost:5173 (telefondan: http://<kompyuter-IP>:5173)
//  - npm run dev  — kod yozish uchun (fayllar siqilmagan, ~15 MB; hotspotda sekin);
//  - npm run prod — tayyor (build) versiya: siqilgan (gzip) va keshlanadigan fayllar, ~240 KB — telefon uchun shu.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const PORT = 5173;
const proxy = {
  // xfwd: haqiqiy mijoz IP'si X-Forwarded-For orqali uzatiladi — rate limit har bir qurilmaga alohida ishlaydi
  '/api': { target: 'http://localhost:3000', changeOrigin: false, xfwd: true },
};

// Tayyor versiyada /assets/* fayllari nomida xesh bor (index-DPR-SuVz.js): mazmuni o'zgarsa nomi ham o'zgaradi.
// Shuning uchun telefon ularni 1 yil saqlaydi va qayta so'ramaydi; index.html esa har safar tekshiriladi.
const cacheAssets = {
  name: 'edulearn-cache-assets',
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url?.startsWith('/assets/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      next();
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), cacheAssets],
  server: {
    port: PORT,
    strictPort: true, // port band bo'lsa jimgina 5174 ga o'tmaydi — havola hech qachon o'zgarmaydi
    host: true, // lokal tarmoqdagi telefonlardan ham ochish mumkin
    proxy,
  },
  preview: {
    port: PORT,
    strictPort: true,
    host: true,
    proxy,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './tests/setup.js',
    globals: true,
  },
});
