-- ULTRA 5.0: sevimli kurslar va parol o'zgarganda eski sessiyalarni bekor qilish.
-- Faqat QO'SHILADI: hech bir mavjud jadval, ustun yoki ma'lumot o'chirilmaydi.

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "passwordChangedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "favorite_courses" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "courseId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorite_courses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "favorite_courses_userId_createdAt_idx" ON "favorite_courses"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "favorite_courses_courseId_idx" ON "favorite_courses"("courseId");

-- CreateIndex
CREATE UNIQUE INDEX "favorite_courses_userId_courseId_key" ON "favorite_courses"("userId", "courseId");

-- AddForeignKey
ALTER TABLE "favorite_courses" ADD CONSTRAINT "favorite_courses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorite_courses" ADD CONSTRAINT "favorite_courses_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

