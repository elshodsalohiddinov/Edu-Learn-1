-- CreateEnum
CREATE TYPE "ClubMode" AS ENUM ('ONLINE', 'OFFLINE', 'HYBRID');

-- CreateEnum
CREATE TYPE "ClubStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ClubApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'CLUB_APPLICATION_NEW';
ALTER TYPE "NotificationType" ADD VALUE 'CLUB_APPLICATION_DECIDED';

-- CreateTable
CREATE TABLE "clubs" (
    "id" SERIAL NOT NULL,
    "slug" VARCHAR(140) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "shortDescription" VARCHAR(220) NOT NULL,
    "description" TEXT NOT NULL,
    "categoryId" INTEGER,
    "teacherId" INTEGER,
    "coverUrl" VARCHAR(500),
    "mode" "ClubMode" NOT NULL DEFAULT 'OFFLINE',
    "locationText" VARCHAR(200),
    "scheduleText" VARCHAR(200),
    "minAge" INTEGER,
    "maxAge" INTEGER,
    "capacity" INTEGER,
    "status" "ClubStatus" NOT NULL DEFAULT 'DRAFT',
    "enrollmentOpen" BOOLEAN NOT NULL DEFAULT true,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clubs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "club_applications" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(16) NOT NULL,
    "clubId" INTEGER NOT NULL,
    "userId" INTEGER,
    "firstName" VARCHAR(80) NOT NULL,
    "lastName" VARCHAR(80) NOT NULL,
    "phone" VARCHAR(16) NOT NULL,
    "email" VARCHAR(120),
    "ageGroup" VARCHAR(40),
    "note" VARCHAR(500),
    "consentAt" TIMESTAMP(3) NOT NULL,
    "dedupeKey" VARCHAR(64) NOT NULL,
    "status" "ClubApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "decisionNote" VARCHAR(300),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "club_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "clubs_slug_key" ON "clubs"("slug");

-- CreateIndex
CREATE INDEX "clubs_status_idx" ON "clubs"("status");

-- CreateIndex
CREATE INDEX "clubs_teacherId_idx" ON "clubs"("teacherId");

-- CreateIndex
CREATE UNIQUE INDEX "club_applications_code_key" ON "club_applications"("code");

-- CreateIndex
CREATE INDEX "club_applications_clubId_status_idx" ON "club_applications"("clubId", "status");

-- CreateIndex
CREATE INDEX "club_applications_userId_idx" ON "club_applications"("userId");

-- CreateIndex
CREATE INDEX "club_applications_status_createdAt_idx" ON "club_applications"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_applications" ADD CONSTRAINT "club_applications_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_applications" ADD CONSTRAINT "club_applications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "club_applications" ADD CONSTRAINT "club_applications_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------- Qo'lda qo'shilgan himoyalar (Prisma sxemasida ifodalab bo'lmaydi) ----------
-- Bitta odam (ism+familiya+telefon) bitta to'garakka faqat BITTA faol (PENDING/APPROVED) ariza bera oladi.
-- Telefon global unikal emas: bir ota-ona raqami bilan ikki farzand alohida ariza beradi (ismlari farq qiladi).
CREATE UNIQUE INDEX "club_applications_active_dedupe_key" ON "club_applications"("clubId", "dedupeKey")
  WHERE "status" IN ('PENDING', 'APPROVED');
-- Kirgan foydalanuvchi bitta to'garakka faqat bitta faol ariza
CREATE UNIQUE INDEX "club_applications_active_user_key" ON "club_applications"("clubId", "userId")
  WHERE "userId" IS NOT NULL AND "status" IN ('PENDING', 'APPROVED');
-- Ma'lumot to'g'riligi
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_capacity_check" CHECK ("capacity" IS NULL OR "capacity" > 0);
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_age_check" CHECK (("minAge" IS NULL OR "minAge" BETWEEN 3 AND 99) AND ("maxAge" IS NULL OR "maxAge" BETWEEN 3 AND 99) AND ("minAge" IS NULL OR "maxAge" IS NULL OR "minAge" <= "maxAge"));
