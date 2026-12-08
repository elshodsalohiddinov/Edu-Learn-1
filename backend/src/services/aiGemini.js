// Google Gemini provayderi (REST: generativelanguage.googleapis.com, v1beta).
// AI ustoz bilan bir xil asboblar (aiTools.js) — Gemini "function calling" orqali.
// Kalit faqat so'rov sarlavhasida (x-goog-api-key) yuboriladi, URL'ga yozilmaydi (loglarga tushmasin).
//
// Tezlik:
//  - onText berilsa — javob oqim bilan (streamGenerateContent?alt=sse) keladi va har bo'lagi darhol foydalanuvchiga uzatiladi.
//  - thinkingLevel: oddiy suhbatda "minimal" (Gemini 3 standarti "medium" — sezilarli sekinroq). Model bu sozlamani
//    qo'llamasa (400) — usiz qayta so'raladi va shu model uchun eslab qolinadi.
const { TOOLS } = require('./aiTools');

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

class GeminiError extends Error {
  constructor(status, message, reason, retryAfterSec) {
    super(message);
    this.name = 'GeminiError';
    this.status = status;
    this.reason = reason; // masalan API_KEY_INVALID
    this.retryAfterSec = retryAfterSec; // 429 da Google aytgan kutish muddati (masalan, kunlik limit tugasa ~soatlar)
  }
}

// Limiti tugagan model (429) — Google aytgan muddatgacha chetlab o'tiladi: har xabarda bekorga urinib, vaqt yo'qotilmaydi
const cooldown = new Map(); // model -> qachongacha (ms)
const cooling = (m) => (cooldown.get(m) || 0) > Date.now();

// Gemini sxemasi OpenAPI'ning kichik qismi: additionalProperties qo'llab-quvvatlanmaydi; bo'sh obyekt — parametrsiz
function toSchema(s) {
  if (!s || typeof s !== 'object') return s;
  if (Array.isArray(s)) return s.map(toSchema);
  const out = {};
  for (const [k, v] of Object.entries(s)) {
    if (k === 'additionalProperties') continue;
    out[k] = k === 'properties' ? Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, toSchema(pv)])) : toSchema(v);
  }
  return out;
}

const DECLARATIONS = TOOLS.map((t) => {
  const p = t.input_schema;
  const empty = !p?.properties || !Object.keys(p.properties).length;
  return { name: t.name, description: t.description, ...(empty ? {} : { parameters: toSchema(p) }) };
});

