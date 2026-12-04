-- EduLearn ULTRA 4.0: Google OAuth maydonlari, parolni tiklash, admin audit log, darslar uchun video va nashr holati.
-- Mavjud ma'lumotlar O'CHIRILMAYDI: videoUrl ustuni qayta nomlanadi va undan video ID ajratib olinadi.

-- CreateEnum
CREATE TYPE "AuthProvider" AS ENUM ('PASSWORD', 'GOOGLE');

-- CreateEnum
CREATE TYPE "VideoProvider" AS ENUM ('YOUTUBE', 'VIMEO');

-- ---------- users ----------
ALTER TABLE "users" ADD COLUMN     "emailVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "googleSub" VARCHAR(64),
ADD COLUMN     "lastLoginAt" TIMESTAMP(3),
ADD COLUMN     "provider" "AuthProvider" NOT NULL DEFAULT 'PASSWORD',
ALTER COLUMN "passwordHash" DROP NOT NULL;

-- Eski yozuvlardagi emaillarni bir xil ko'rinishga keltiramiz (bo'sh joysiz, kichik harf)
UPDATE "users" SET "email" = lower(trim("email")) WHERE "email" <> lower(trim("email"));

-- Katta-kichik harfdan qat'i nazar email takrorlanmasligi baza darajasida ham kafolatlanadi
CREATE UNIQUE INDEX "users_email_lower_key" ON "users" (lower("email"));

CREATE UNIQUE INDEX "users_googleSub_key" ON "users"("googleSub");

-- ---------- lessons ----------
-- Ustun o'chirilmaydi — qayta nomlanadi, shuning uchun o'qituvchilar kiritgan havolalar saqlanib qoladi
ALTER TABLE "lessons" RENAME COLUMN "videoUrl" TO "originalVideoUrl";

ALTER TABLE "lessons" ADD COLUMN     "isPublished" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "videoId" VARCHAR(32),
ADD COLUMN     "videoProvider" "VideoProvider";

-- Mavjud YouTube havolalaridan 11 belgili video ID ni ajratib olamiz (watch?v=, youtu.be/, embed/, shorts/)
UPDATE "lessons"
SET "videoProvider" = 'YOUTUBE',
    "videoId" = substring("originalVideoUrl" from '(?:[?&]v=|youtu\.be/|/embed/|/shorts/)([A-Za-z0-9_-]{11})')
WHERE "originalVideoUrl" ~* '(youtube\.com|youtube-nocookie\.com|youtu\.be)'
  AND substring("originalVideoUrl" from '(?:[?&]v=|youtu\.be/|/embed/|/shorts/)([A-Za-z0-9_-]{11})') IS NOT NULL;

-- Vimeo havolalari: vimeo.com/123456 yoki player.vimeo.com/video/123456
UPDATE "lessons"
SET "videoProvider" = 'VIMEO',
    "videoId" = substring("originalVideoUrl" from 'vimeo\.com/(?:video/)?([0-9]{6,12})')
WHERE "originalVideoUrl" ~* 'vimeo\.com'
  AND substring("originalVideoUrl" from 'vimeo\.com/(?:video/)?([0-9]{6,12})') IS NOT NULL;

-- ---------- password_reset_tokens ----------
CREATE TABLE "password_reset_tokens" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "password_reset_tokens_tokenHash_key" ON "password_reset_tokens"("tokenHash");
CREATE INDEX "password_reset_tokens_userId_idx" ON "password_reset_tokens"("userId");

ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------- admin_audit_logs ----------
CREATE TABLE "admin_audit_logs" (
    "id" SERIAL NOT NULL,
    "actorId" INTEGER NOT NULL,
    "targetUserId" INTEGER,
    "action" VARCHAR(40) NOT NULL,
    "oldValue" VARCHAR(100),
    "newValue" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "admin_audit_logs_createdAt_idx" ON "admin_audit_logs"("createdAt");
CREATE INDEX "admin_audit_logs_targetUserId_idx" ON "admin_audit_logs"("targetUserId");

ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
