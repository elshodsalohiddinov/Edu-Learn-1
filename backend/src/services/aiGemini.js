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

let fetchImpl = (...a) => globalThis.fetch(...a);

// Fikrlash sozlamasi modelga qarab. Qo'llamaydigan model (400 qaytargan) keyin usiz so'raladi.
const noThinkingConfig = new Set();
function thinkingFor(model, level) {
  if (!level || noThinkingConfig.has(model)) return undefined;
  if (/^gemini-([3-9]|\d{2,})/.test(model)) return { thinkingLevel: level.toUpperCase() };
  if (/^gemini-2\.5-flash/.test(model)) return { thinkingBudget: level === 'minimal' ? 0 : 1024 };
  return undefined;
}

function generationConfig(model, thinking) {
  const cfg = { maxOutputTokens: 8192 };
  // Gemini 3 uchun Google temperature'ni standart (1.0) qoldirishni tavsiya qiladi
  if (!/^gemini-([3-9]|\d{2,})/.test(model)) cfg.temperature = 0.6;
  if (thinking) cfg.thinkingConfig = thinking;
  return cfg;
}

const aborted = () => Object.assign(new Error('Foydalanuvchi so\'rovni bekor qildi'), { name: 'AbortError', code: 'ABORTED' });

// SSE oqimini o'qib, bo'laklarni bitta javobga yig'adi; matn bo'laklari darhol onText ga uzatiladi
async function readStream(res, onText) {
  const out = { candidates: [{ content: { role: 'model', parts: [] } }] };
  const parts = out.candidates[0].content.parts;
  const decoder = new TextDecoder();
  let buf = '';
  const handle = (block) => {
    const data = block.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
    if (!data || data === '[DONE]') return;
    let chunk;
    try { chunk = JSON.parse(data); } catch { return; }
    if (chunk.modelVersion) out.modelVersion = chunk.modelVersion;
    if (chunk.promptFeedback) out.promptFeedback = chunk.promptFeedback;
    const cand = chunk.candidates?.[0];
    if (!cand) return;
    if (cand.finishReason) out.candidates[0].finishReason = cand.finishReason;
    for (const p of cand.content?.parts || []) {
      parts.push(p); // o'zgarmasdan saqlanadi (thoughtSignature keyingi bosqichda kerak)
      if (p.text && !p.thought) onText(p.text);
    }
  };
  for await (const bytes of res.body) {
    buf += decoder.decode(bytes, { stream: true });
    let m;
    while ((m = /\r?\n\r?\n/.exec(buf))) {
      handle(buf.slice(0, m.index));
      buf = buf.slice(m.index + m[0].length);
    }
  }
  if (buf.trim()) handle(buf);
  return out;
}

// firstByteMs — shu vaqt ichida Gemini javob BOSHLAMASA (sarlavhalar kelmasa), so'rov to'xtatiladi va
// zaxira modelga o'tiladi. Google band paytda "503" ni ham 20–30 soniyada qaytaradi — foydalanuvchi buni kutmasin.
async function generate({ apiKey, model, system, contents, tools, timeoutMs, firstByteMs, thinking, signal, onText }) {
  const stream = Boolean(onText);
  const url = `${BASE}/${encodeURIComponent(model)}:${stream ? 'streamGenerateContent?alt=sse' : 'generateContent'}`;
  const cfg = thinkingFor(model, thinking);
  const slow = new AbortController();
  const slowTimer = firstByteMs ? setTimeout(() => slow.abort(), firstByteMs) : null;
  let res;
  try {
    res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        ...(tools ? { tools: [{ functionDeclarations: DECLARATIONS }] } : {}),
        generationConfig: generationConfig(model, cfg),
      }),
      signal: AbortSignal.any([AbortSignal.timeout(timeoutMs), slow.signal, ...(signal ? [signal] : [])]),
    });
  } catch (err) {
    if (signal?.aborted) throw aborted();
    if (slow.signal.aborted) throw new GeminiError(504, `Gemini ${firstByteMs} ms ichida javob boshlamadi`, 'SLOW');
    if (err.name === 'TimeoutError' || err.name === 'AbortError') throw new GeminiError(504, 'Gemini javob bermadi (vaqt tugadi)', 'TIMEOUT');
    throw new GeminiError(0, `Gemini bilan aloqa yo'q: ${err.message}`, 'CONNECTION');
  } finally {
    clearTimeout(slowTimer); // javob boshlandi — endi faqat umumiy vaqt chegarasi amal qiladi
  }
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    const reason = json.error?.details?.find((d) => d.reason)?.reason || json.error?.status;
    // Model fikrlash sozlamasini qo'llamaydi — usiz qayta so'raymiz
    if (res.status === 400 && cfg && /think/i.test(json.error?.message || '')) {
      noThinkingConfig.add(model);
      return generate({ apiKey, model, system, contents, tools, timeoutMs, firstByteMs, thinking, signal, onText });
    }
    const retry = json.error?.details?.find((d) => d.retryDelay)?.retryDelay; // masalan "66097s"
    throw new GeminiError(res.status, json.error?.message || `Gemini xatosi ${res.status}`, reason, retry ? parseFloat(retry) : undefined);
  }
  if (!stream) return res.json().catch(() => ({}));
  try {
    return await readStream(res, onText);
  } catch (err) {
    if (signal?.aborted) throw aborted();
    if (err.name === 'TimeoutError' || err.name === 'AbortError') throw new GeminiError(504, 'Gemini javob bermadi (vaqt tugadi)', 'TIMEOUT');
    throw new GeminiError(0, `Gemini oqimi uzildi: ${err.message}`, 'CONNECTION');
  }
}

const textOf = (content) => (content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();

const REFUSAL = "Kechirasiz, bu so'rovga javob bera olmayman. Savolni boshqacha shakllantirib ko'ring.";

// messages: [{ role: 'user'|'assistant', content: string }] — oxirgisi joriy savol
// state.emitted — oqimda foydalanuvchiga matn yuborilganmi (yuborilgan bo'lsa zaxira modelga o'tilmaydi)
async function chatOnce({ apiKey, model, timeoutMs, firstByteMs, system, messages, tools, maxRounds, thinking, signal, onText, onTool, state }) {
  const contents = messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  let data;
  let content;
  const texts = [];
  let streamed = '';
  let roundStart = false;
  // Bosqichlar orasida (asbobdan keyin) matnlar bo'sh qator bilan ajratiladi
  const emit = onText ? (t) => {
    if (!t) return;
    if (roundStart && streamed) { streamed += '\n\n'; onText('\n\n'); }
    roundStart = false;
    streamed += t;
    state.emitted = true;
    onText(t);
  } : null;
  for (let round = 0; round < maxRounds; round += 1) {
    roundStart = true;
    data = await generate({ apiKey, model, system, contents, tools: Boolean(tools), timeoutMs, firstByteMs, thinking, signal, onText: emit });
    if (data.promptFeedback?.blockReason) return { text: REFUSAL, model, stopReason: 'refusal' };
    const cand = data.candidates?.[0];
    if (!cand) return { text: REFUSAL, model, stopReason: 'refusal' };
    if (['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII'].includes(cand.finishReason)) return { text: REFUSAL, model: data.modelVersion || model, stopReason: 'refusal' };
    content = cand.content || { role: 'model', parts: [] };
    const t = textOf(content);
    if (t) texts.push(t);
    const calls = (content.parts || []).filter((p) => p.functionCall);
    if (!calls.length || !tools) break;
    onTool?.(calls.map((p) => p.functionCall.name));
    // Model javobini o'zgartirmasdan qaytaramiz (Gemini 3 "thoughtSignature" shuni talab qiladi)
    contents.push(content);
    const parts = [];
    for (const p of calls) {
      const out = await tools.run(p.functionCall.name, p.functionCall.args || {});
      parts.push({ functionResponse: { name: p.functionCall.name, ...(p.functionCall.id ? { id: p.functionCall.id } : {}), response: out && typeof out === 'object' && !Array.isArray(out) ? out : { natija: out } } });
    }
    contents.push({ role: 'user', parts });
  }
  const finish = data.candidates?.[0]?.finishReason;
  const text = onText ? streamed.trim() : (textOf(content) || texts.at(-1));
  return {
    text: text || "Javob bo'sh qaytdi. Qayta urinib ko'ring.",
    model: data.modelVersion || model,
    stopReason: finish,
    truncated: finish === 'MAX_TOKENS',
  };
}

// Bepul tarifda har bir model uchun daqiqalik limit alohida (masalan, 5 so'rov/daqiqa).
// Model limiti tugasa (429), band bo'lsa (500/503) yoki firstByteMs ichida javob boshlamasa (SLOW) —
// suhbat keyingi model bilan boshidan bajariladi (asboblar faqat o'qiydi, qayta chaqirish xavfsiz).
// Kalit va boshqa xatolarda darhol to'xtaydi.
// Oqimda foydalanuvchi matnni ko'rib bo'lgan bo'lsa — boshqa modelga o'tilmaydi (matn ikki marta chiqmasin).
const BUSY_COOLDOWN_SEC = 30; // band/sekin model shuncha vaqt chetlab o'tiladi

async function chatGemini({ model, fallbackModels = [], firstByteMs, ...rest }) {
  const all = [model, ...fallbackModels.filter((m) => m && m !== model)];
  // Limiti tugagan/band modellar navbat oxiriga suriladi (hammasi shunday bo'lsa ham urinib ko'riladi — tiklangan bo'lishi mumkin)
  const models = [...all.filter((m) => !cooling(m)), ...all.filter(cooling)];
  const state = { emitted: false };
  let lastErr;
  for (const [i, m] of models.entries()) {
    const last = i === models.length - 1;
    try {
      // Oxirgi modelda "tez boshlash" chegarasi yo'q — boshqa iloj qolmagan, javobni kutamiz
      const r = await chatOnce({ ...rest, model: m, state, firstByteMs: last ? undefined : firstByteMs });
      cooldown.delete(m);
      return r;
    } catch (err) {
      const isSlow = err instanceof GeminiError && err.reason === 'SLOW';
      if (!(err instanceof GeminiError) || !([429, 500, 503].includes(err.status) || isSlow) || state.emitted) throw err;
      // 429 — Google aytgan muddat (aytmasa 1 daqiqa, ko'pi bilan 24 soat); band yoki sekin — 30 soniya
      const sec = err.status === 429 ? Math.min(err.retryAfterSec || 60, 86400) : BUSY_COOLDOWN_SEC;
      cooldown.set(m, Date.now() + sec * 1000);
      console.warn(`[ai:gemini] ${m} ${isSlow ? 'sekin' : `band (${err.status})`}, ~${sec >= 120 ? `${Math.round(sec / 60)} daq.` : `${sec} s`} chetlab o'tiladi — keyingi model`);
      lastErr = err;
    }
  }
  throw lastErr;
}

module.exports = {
  chatGemini, GeminiError, DECLARATIONS, thinkingFor,
  _setFetch: (f) => { fetchImpl = f || ((...a) => globalThis.fetch(...a)); },
  _resetThinking: () => { noThinkingConfig.clear(); cooldown.clear(); },
};
