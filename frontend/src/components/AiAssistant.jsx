// "EduLearn AI ustoz" suhbat paneli (o'ng burchakdagi vidjet ichida ishlaydi — AiWidget.jsx).
// - Qabulxonadagi xodimdek samimiy gaplashadi; so'ralganda ustoz bo'lib tushuntiradi, kerak bo'lganda
//   sayt bazasidan kurs, dars va to'garakni topib, bosiladigan havola va karta bilan beradi.
// - Javob yozilayotgan paytdayoq bo'laklab chiqadi (oqim) — kutish sezilmaydi.
// - AI sozlanmagan bo'lsa — halol xabar; soxta javob ko'rsatilmaydi.
// - Suhbat faqat shu brauzer oynasida (sessionStorage) saqlanadi, serverga yozilmaydi.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUp, BookOpen, Compass, GraduationCap, Lightbulb, ListChecks, LogIn, MessageCircle, RotateCcw, Search, Shapes, Sparkles, Square, Star, Target, UserPlus } from 'lucide-react';
import { aiApi } from '../services/ultraApi';
import { useAuth } from '../contexts/AuthContext';
import SafeMarkdown from './SafeMarkdown';
import { CourseThumb } from './CourseCard';
import { Spinner } from './ui';
import { cn } from '../utils/format';

const STORE = 'edulearn-ai-chat';
const MAX_KEEP = 40;
const HISTORY = 12; // AI eslab qoladigan oxirgi xabarlar (backend ham shuncha qabul qiladi)

const load = () => {
  try { return (JSON.parse(sessionStorage.getItem(STORE)) || []).filter((m) => !m.pending); } catch { return []; }
};

// Sahifaga qarab tayyor savollar: [action, Icon, tugma matni, yuboriladigan xabar]
function starters(ctx, role) {
  if (ctx.lessonId) {
    return [
      ['explain', Lightbulb, 'Shu darsni tushuntiring', 'Shu darsni oddiy tilda tushuntirib bering'],
      ['example', Sparkles, 'Amaliy misol', "Shu mavzu bo'yicha amaliy misol keltiring"],
      ['quiz', ListChecks, "O'zimni sinab ko'ray", "Shu dars bo'yicha meni sinab ko'ring: 5 ta test savoli"],
      ['chat', Target, 'Keyin nima o\'qiy?', "Shu kursda keyingi qaysi darsni o'qishim kerak?"],
    ];
  }
  if (ctx.clubSlug) {
    return [
      ['chat', Target, "Bu to'garak menga mosmi?", "Bu to'garak menga mosmi? Kimlar uchun, qanday formatda va jadvali qanday?"],
      ['chat', ListChecks, 'Ariza qanday yuboriladi?', "Bu to'garakka arizani qanday to'ldiraman? Maydonlarni tushuntiring."],
      ['chat', Shapes, "O'xshash to'garaklar", "Shunga o'xshash boshqa to'garaklar bormi?"],
    ];
  }
  if (ctx.clubs) {
    return [
      ['chat', Shapes, "Menga mos to'garak", "Menga qaysi to'garak mos? Qiziqishim va yoshimni so'rab, mos to'garak toping."],
      ['chat', Search, "Qabul ochiq to'garaklar", "Hozir qaysi to'garaklarda qabul ochiq?"],
      ['chat', ListChecks, 'Qanday yoziladi?', "To'garakka qanday yozilaman? Ariza qanday ko'rib chiqiladi?"],
    ];
  }
  if (ctx.courseSlug) {
    return [
      ['chat', Target, 'Bu kurs menga mosmi?', "Bu kurs menga mosmi? Kimlar uchun va nimalarni o'rgatadi?"],
      ['chat', BookOpen, 'Kurs dasturi', "Bu kursda qaysi darslar bor va qaysi biridan boshlash kerak?"],
      ['plan', ListChecks, "O'qish rejasi", "Shu kursni o'zlashtirish uchun haftalik reja tuzib bering"],
    ];
  }
  // Umumiy sahifalar: suhbatni boshlash uchun (kurs "sotish" emas)
  const list = [
    ['chat', MessageCircle, 'EduLearn nima?', "Salom! EduLearn qanday sayt, bu yerda nimalar qilsa bo'ladi?"],
    ['chat', Compass, 'Nimadan boshlashni bilmayman', "O'qishni boshlamoqchiman, lekin nimadan boshlashni bilmayapman. Yordam bera olasizmi?"],
    ['chat', Shapes, "Qanday yo'nalishlar bor?", "EduLearn'da qanday yo'nalishlar, kurslar va to'garaklar bor?"],
    ['chat', Lightbulb, 'Mavzuni tushuntiring', "Menga bir mavzuni tushuntirib bera olasizmi? Masalan: o'zgaruvchi nima?"],
  ];
  if (!role) list.splice(2, 0, ['chat', UserPlus, "Qanday ro'yxatdan o'taman?", "Saytda qanday ro'yxatdan o'taman va kursga qanday yozilaman?"]);
  if (role === 'STUDENT') list.unshift(['chat', Target, 'Qayerda to\'xtadim?', "Kurslarimda qayerda to'xtadim va endi qaysi darsni o'qishim kerak?"]);
  return list.slice(0, 4);
}

