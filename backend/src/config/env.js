// Muhit o'zgaruvchilari (.env) shu yerda bir marta o'qiladi va tekshiriladi.
// Boshqa fayllar process.env ga to'g'ridan-to'g'ri murojaat qilmaydi — faqat `config` orqali.
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const isTest = process.env.NODE_ENV === 'test';
const isProd = process.env.NODE_ENV === 'production';

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`.env faylida ${name} topilmadi. backend/.env.example dan nusxa oling.`);
  }
  return value;
}

const jwtSecret = required('JWT_SECRET');
if (isProd && jwtSecret.length < 32) {
  throw new Error('Productionda JWT_SECRET kamida 32 belgidan iborat bo\'lishi kerak.');
}

const config = {
  isProd,
  isTest,
  port: Number(process.env.PORT) || 3000,
  databaseUrl: required('DATABASE_URL'),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: 'edulearn_token',
  // Frontend boshqa domenda bo'lsa (masalan Vercel + Render) "none" qilinadi va HTTPS shart.
  cookieSameSite: process.env.COOKIE_SAMESITE || 'lax',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  // React build (frontend/dist) — productionda backend uni ham tarqatadi (bitta port).
  clientDist: path.resolve(__dirname, '../../../frontend/dist'),
  // Frontend manzili — parolni tiklash havolasi shu manzil bilan yasaladi
  appUrl: (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, ''),
  // Google OAuth: uchala qiymat ham berilgan bo'lsagina yoqiladi (aks holda tugma ko'rsatilmaydi)
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    redirectUri: process.env.GOOGLE_REDIRECT_URI || '',
  },
};
// Email (SMTP): SMTP_HOST va SMTP_FROM berilsa haqiqiy xat yuboriladi, aks holda development rejimi
config.mail = {
  host: process.env.SMTP_HOST || '',
  port: Number(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === 'true',
  user: process.env.SMTP_USER || '',
  pass: process.env.SMTP_PASS || '',
  from: process.env.SMTP_FROM || '',
};
config.mail.enabled = Boolean(config.mail.host && config.mail.from);
config.google.enabled = Boolean(config.google.clientId && config.google.clientSecret && config.google.redirectUri);

// YouTube Data API kaliti (ixtiyoriy) — faqat backend ishlatadi, frontendga hech qachon berilmaydi.
// Yo'q bo'lsa "Video izlash" o'chiq, lekin havolani qo'lda qo'yish doim ishlaydi.
config.youtubeApiKey = process.env.YOUTUBE_API_KEY || '';

module.exports = config;

// AI ustoz. Kalit faqat backendda. Bo'sh bo'lsa — AI "sozlanmagan" deb halol aytiladi.
// Provayder kalitdan aniqlanadi (yoki AI_PROVIDER bilan aniq beriladi):
//   sk-ant-...  -> Anthropic Claude;  boshqa (Google AI Studio kaliti) -> Google Gemini.
// Bir provayder kaliti boshqasiga hech qachon yuborilmaydi.
const aiKey = process.env.AI_API_KEY || '';
const aiProvider = (process.env.AI_PROVIDER || '').toLowerCase() || (aiKey.startsWith('sk-ant-') ? 'anthropic' : aiKey ? 'gemini' : '');
const DEFAULT_MODEL = { anthropic: 'claude-opus-5-5', gemini: 'gemini-3.5-flash' };
// AI_MODEL boshqa provayderniki bo'lsa (masalan, Gemini kaliti + claude-... model) — e'tiborsiz qoldiriladi
const envModel = process.env.AI_MODEL || '';
const modelFits = aiProvider === 'gemini' ? /^gemini-/.test(envModel) : /^claude-/.test(envModel);
config.ai = {
  apiKey: aiKey,
  provider: aiProvider || 'anthropic',
  model: modelFits ? envModel : DEFAULT_MODEL[aiProvider] || DEFAULT_MODEL.anthropic,
  // Gemini: asosiy model limiti tugasa navbatdagilari (vergul bilan: AI_FALLBACK_MODELS)
  fallbackModels: aiProvider === 'gemini'
    ? (process.env.AI_FALLBACK_MODELS || 'gemini-3.1-flash-lite,gemini-3-flash-preview').split(',').map((m) => m.trim()).filter(Boolean)
    : [],
  timeoutMs: Number(process.env.AI_TIMEOUT_MS) || 45000,
  // Model shu vaqt ichida javob boshlamasa — zaxira modelga o'tiladi (Google band paytda 20–30 s kutib qoladi)
  firstByteMs: Number(process.env.AI_FIRST_BYTE_MS) || 9000,
  // Gemini fikrlash darajasi oddiy suhbat uchun (minimal — eng tez). Tushuntirish/test/reja so'ralganda — "low".
  thinkingLevel: ['minimal', 'low', 'medium', 'high'].includes((process.env.AI_THINKING_LEVEL || '').toLowerCase())
    ? process.env.AI_THINKING_LEVEL.toLowerCase()
    : 'minimal',
};
