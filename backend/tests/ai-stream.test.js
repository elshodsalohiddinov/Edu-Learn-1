// AI ustoz — oqimli javob (/ai/chat/stream, SSE), tezlik sozlamasi (thinkingLevel) va yangi suhbat uslubi.
// Soxta fetch: haqiqiy Gemini API chaqirilmaydi, kalit hech qayerga chiqmaydi.
const { API, guest } = require('./helpers');
const prisma = require('../src/lib/prisma');
const config = require('../src/config/env');
const gemini = require('../src/services/aiGemini');
const aiTools = require('../src/services/aiTools');
const { SYSTEM } = require('../src/services/ai');

