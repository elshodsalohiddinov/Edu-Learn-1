// O'qituvchi uchun video yordamchi API: havolani tekshirish (ko'rinish) va YouTube'dan qidirish.
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/http');
const config = require('../config/env');
const { parseVideoUrl } = require('../utils/video');
const { getVideoMeta, searchYoutube, canonicalUrl } = require('../services/videoMeta');

const REASONS = {
  EMBED_DISABLED: 'Video egasi uni boshqa saytlarga joylashtirishni taqiqlagan yoki video yopiq. Boshqa video tanlang.',
  NOT_FOUND: 'Video topilmadi (o\'chirilgan yoki havola noto\'g\'ri).',
  NETWORK: 'Video xizmatiga ulanib bo\'lmadi. Havola saqlanadi, lekin hozir tekshirilmadi.',
  PROVIDER_ERROR: 'Video xizmati javob bermadi. Keyinroq qayta tekshiring.',
};

// GET /api/v1/videos/preview?url=...
async function preview(req, res) {
  const parsed = parseVideoUrl(req.valid.query.url);
  if (!parsed) {
    throw ApiError.unprocessable('Faqat YouTube yoki Vimeo havolasi qabul qilinadi', [
      { field: 'url', message: 'Faqat YouTube yoki Vimeo havolasi (masalan: https://youtu.be/...)' },
    ]);
  }
  const meta = await getVideoMeta(parsed.provider, parsed.videoId);
  sendSuccess(res, {
    ...parsed,
    url: canonicalUrl(parsed.provider, parsed.videoId),
    ...meta,
    message: meta.embeddable === true ? null : REASONS[meta.reason] || null,
  });
}

// GET /api/v1/videos/search?q=...&pageToken=...&language=en
async function search(req, res) {
  if (!config.youtubeApiKey) {
    throw new ApiError(503, 'Avtomatik video qidiruvi sozlanmagan (YOUTUBE_API_KEY yo\'q). Video havolasini qo\'lda qo\'yishingiz mumkin.', [], 'YOUTUBE_SEARCH_NOT_CONFIGURED');
  }
  try {
    sendSuccess(res, await searchYoutube(req.valid.query));
  } catch (e) {
    if (e.message === 'YOUTUBE_API_ERROR') {
      throw new ApiError(502, e.status === 403 ? 'YouTube qidiruv kvotasi tugagan yoki kalit noto\'g\'ri.' : 'YouTube qidiruvi vaqtincha ishlamayapti.');
    }
    throw new ApiError(502, 'YouTube qidiruvi vaqtincha ishlamayapti.');
  }
}

module.exports = { preview, search };
