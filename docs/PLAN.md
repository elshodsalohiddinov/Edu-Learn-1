# EduLearn — loyiha rejasi

Bu hujjat 28-noyabrgacha o'qituvchiga topshiriladigan rejani o'z ichiga oladi: MVP, sahifalar, foydalanuvchi oqimi, RBAC, DB sxemasi, API, papkalar tuzilmasi va jamoaviy ish rejasi.

## A. Loyiha va MVP chegaralari

**Muammo:** talabalar uchun kurslar tarqoq, o'qish jarayonini kuzatish qiyin. O'qituvchiga esa kurs joylab, talabalar natijasini ko'radigan oddiy vosita kerak.

**Yechim:** EduLearn — kurslarga yozilish platformasi. Unda 3 rol bor: talaba, o'qituvchi va super admin.

**MVP'ga kiradi:**
- ro'yxatdan o'tish va kirish (hashlangan parol, HttpOnly cookie JWT), rolga qarab panel;
- kurslar katalogi: qidiruv, kategoriya va daraja bo'yicha filtr, saralash, sahifalash;
- kurs sahifasi: syllabus va ochiq (preview) dars;
- kursga yozilish va chiqish, dars sahifasi, "Tugallandi" tugmasi, progress foizi;
- o'qituvchi uchun: kurs CRUD, darslar CRUD va tartiblash, kursni nashr qilish, barcha talabalar ro'yxati;
- talaba uchun: o'qituvchi bo'lish arizasi (admin qabul qiladi yoki rad etadi);
- admin uchun: statistika (grafiklar), foydalanuvchilar (rol berish, bloklash), kurslarni tasdiqlash yoki yashirish, kategoriyalar CRUD, bog'lanish xabarlari;
- profil: ma'lumotlarni tahrirlash, parolni o'zgartirish;
- telefon va kompyuter uchun moslashuvchan dizayn, loading/empty/error holatlari, 404 va 403 sahifalari.

**MVP'ga kirmaydi (keyingi bosqich):**
- to'lov: hamma kurslar bepul;
- email orqali parol tiklash: sahifada email servisi ulanmagani ochiq aytiladi;
- fayl yuklash: rasm va video URL orqali beriladi;
- sharhlar va reyting, sertifikat PDF, Google orqali kirish.

