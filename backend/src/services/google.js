// Google OAuth 2.0 / OpenID Connect ("Authorization Code" oqimi), server tomonida.
// Foydalanuvchi Google parolini EduLearn'ga kiritmaydi: u Google sahifasida kiradi,
// Google bizga bir martalik `code` qaytaradi, server uni `id_token` ga almashtiradi va imzosini tekshiradi.
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const config = require('../config/env');

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

const randomToken = () => crypto.randomBytes(24).toString('base64url');

// Google login sahifasiga yo'naltirish manzili. state — CSRF'dan, nonce — token qayta ishlatilishidan himoya.
function buildAuthUrl({ state, nonce }) {
  const params = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: config.google.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    prompt: 'select_account',
  });
  return `${AUTH_URL}?${params}`;
}

// Bir martalik code ni id_token ga almashtirish (client_secret faqat serverda turadi)
async function exchangeCode(code) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: config.google.clientId,
      client_secret: config.google.clientSecret,
      redirect_uri: config.google.redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) throw new Error(`Google token so'rovi muvaffaqiyatsiz: ${res.status}`);
  const body = await res.json();
  if (!body.id_token) throw new Error('Google javobida id_token yo\'q');
  return body.id_token;
}

// Google ochiq kalitlari (JWKS) — 1 soat keshda saqlanadi
let certCache = { keys: null, until: 0 };
async function googleKeys() {
  if (certCache.keys && Date.now() < certCache.until) return certCache.keys;
  const res = await fetch(CERTS_URL);
  if (!res.ok) throw new Error('Google kalitlarini yuklab bo\'lmadi');
  const { keys } = await res.json();
  certCache = { keys, until: Date.now() + 60 * 60 * 1000 };
  return keys;
}

// id_token tekshiruvi: imzo (Google kaliti), issuer, audience (bizning client_id), muddat, nonce, email tasdiqlanganmi
async function verifyIdToken(idToken, expectedNonce) {
  const decoded = jwt.decode(idToken, { complete: true });
  if (!decoded?.header?.kid) throw new Error('id_token formati noto\'g\'ri');
  const jwk = (await googleKeys()).find((k) => k.kid === decoded.header.kid);
  if (!jwk) throw new Error('id_token kaliti topilmadi');
  const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });

  const payload = jwt.verify(idToken, publicKey, {
    algorithms: ['RS256'],
    audience: config.google.clientId,
    issuer: ISSUERS,
  });
  if (!expectedNonce || payload.nonce !== expectedNonce) throw new Error('nonce mos kelmadi');
  if (!payload.sub) throw new Error('id_token da sub yo\'q');
  if (!payload.email || payload.email_verified !== true) throw new Error('Google email tasdiqlanmagan');
  return payload;
}

module.exports = { buildAuthUrl, exchangeCode, verifyIdToken, randomToken };
