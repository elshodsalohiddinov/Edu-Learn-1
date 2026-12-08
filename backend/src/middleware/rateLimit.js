// So'rovlar sonini cheklash: parolni "ko'r-ko'rona terish" (brute force) va spamdan himoya.
const rateLimit = require('express-rate-limit');
const config = require('../config/env');

const json = (message) => ({ success: false, message });

// Testlarda cheklov o'chiriladi, aks holda testlar o'zi bloklanib qoladi.
const skip = () => config.isTest;

// Login/ro'yxatdan o'tish: 15 daqiqada bitta IP dan 20 ta urinish
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip,
  message: json('Juda ko\'p urinish. 15 daqiqadan keyin qayta urinib ko\'ring.'),
});

// Bog'lanish formasi: 1 soatda 10 ta xabar
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip,
  message: json('Juda ko\'p xabar yuborildi. Keyinroq urinib ko\'ring.'),
});

// Butun API uchun umumiy cheklov
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip,
  message: json('So\'rovlar juda ko\'p. Biroz kuting.'),
});

// Alohida funksiyalar uchun o'z cheklovlari (bitta joyda — himoyada tushuntirish oson)
const make = (windowMin, limit, message) => rateLimit({
  windowMs: windowMin * 60 * 1000, limit, standardHeaders: 'draft-7', legacyHeaders: false, skip, message: json(message),
});
// Video ma'lumoti / YouTube qidiruvi (tashqi xizmatga so'rov — kvota cheklangan)
const videoLimiter = make(10, 60, 'Video so\'rovlari juda ko\'p. 10 daqiqadan keyin urinib ko\'ring.');
// Savol-javob yozish
const qaLimiter = make(10, 20, 'Juda ko\'p xabar yuborildi. Biroz kuting.');
// AI yordamchi (pullik tashqi API)
const aiLimiter = make(10, 30, 'AI yordamchiga so\'rovlar juda ko\'p. 10 daqiqadan keyin urinib ko\'ring.');
// Email yuborish (tasdiqlash xatini qayta yuborish va h.k.)
const emailLimiter = make(15, 5, 'Juda ko\'p xat so\'raldi. 15 daqiqadan keyin urinib ko\'ring.');

// Tizimga kirmagan mehmon uchun AI ustoz — qattiqroq (IP bo'yicha)
const aiGuestLimiter = make(10, 15, "Mehmon sifatida AI ustozga so'rovlar limiti tugadi. Tizimga kiring yoki 10 daqiqadan keyin urinib ko'ring.");
// Kirgan foydalanuvchiga — aiLimiter, mehmonga — aiGuestLimiter (optionalAuth dan keyin ishlaydi)
const aiChatLimiter = (req, res, next) => (req.user ? aiLimiter : aiGuestLimiter)(req, res, next);

// To'garakka ariza (mehmon ham yuboradi) — spamga qarshi, IP bo'yicha
const clubApplyLimiter = make(15, 6, "Juda ko'p ariza yuborildi. 15 daqiqadan keyin urinib ko'ring.");

module.exports = { clubApplyLimiter, authLimiter, contactLimiter, apiLimiter, videoLimiter, qaLimiter, aiLimiter, aiGuestLimiter, aiChatLimiter, emailLimiter };
