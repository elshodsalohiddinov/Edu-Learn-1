-- ULTRA 5.0: video manbasi (atributsiya), demo kurs belgisi, sessiya versiyasi. Faqat qo'shuvchi o'zgarishlar.
ALTER TABLE "lessons" ADD COLUMN "videoTitle" VARCHAR(200),
ADD COLUMN "videoAuthor" VARCHAR(120),
ADD COLUMN "videoLanguage" VARCHAR(10);

ALTER TABLE "courses" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "users" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;
