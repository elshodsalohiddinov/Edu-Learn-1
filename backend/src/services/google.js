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

