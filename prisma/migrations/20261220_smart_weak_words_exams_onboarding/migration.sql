-- AlterTable
ALTER TABLE "User" ADD COLUMN     "goalDeadline" TIMESTAMP(3),
ADD COLUMN     "goalWordCount" INTEGER,
ADD COLUMN     "onboardingCompletedAt" TIMESTAMP(3),
ADD COLUMN     "surveyDailyMinutes" INTEGER,
ADD COLUMN     "surveyLevel" TEXT,
ADD COLUMN     "surveyReason" TEXT,
ADD COLUMN     "surveyRole" TEXT,
ADD COLUMN     "surveySkipped" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "UserWord" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "avgResponseMs" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "difficultyScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "lastErrorAt" TIMESTAMP(3),
ADD COLUMN     "recentHistory" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "spellingFailCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "WordConfusion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "confusedWithWordId" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "lastAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WordConfusion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WordSpellingError" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "typed" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WordSpellingError_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamAttempt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'final',
    "status" TEXT NOT NULL DEFAULT 'in_progress',
    "totalItems" INTEGER NOT NULL,
    "currentIndex" INTEGER NOT NULL DEFAULT 0,
    "estimatedSec" INTEGER NOT NULL DEFAULT 0,
    "elapsedSec" INTEGER NOT NULL DEFAULT 0,
    "questions" JSONB NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '[]',
    "scorePercent" INTEGER,
    "masteredPct" INTEGER,
    "weakWordIds" JSONB NOT NULL DEFAULT '[]',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pausedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WordConfusion_userId_wordId_idx" ON "WordConfusion"("userId", "wordId");

-- CreateIndex
CREATE INDEX "WordConfusion_userId_count_idx" ON "WordConfusion"("userId", "count");

-- CreateIndex
CREATE UNIQUE INDEX "WordConfusion_userId_wordId_confusedWithWordId_key" ON "WordConfusion"("userId", "wordId", "confusedWithWordId");

-- CreateIndex
CREATE INDEX "WordSpellingError_userId_wordId_createdAt_idx" ON "WordSpellingError"("userId", "wordId", "createdAt");

-- CreateIndex
CREATE INDEX "ExamAttempt_userId_status_updatedAt_idx" ON "ExamAttempt"("userId", "status", "updatedAt");

-- CreateIndex
CREATE INDEX "UserWord_userId_difficultyScore_idx" ON "UserWord"("userId", "difficultyScore");

-- AddForeignKey
ALTER TABLE "WordConfusion" ADD CONSTRAINT "WordConfusion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WordConfusion" ADD CONSTRAINT "WordConfusion_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WordConfusion" ADD CONSTRAINT "WordConfusion_confusedWithWordId_fkey" FOREIGN KEY ("confusedWithWordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WordSpellingError" ADD CONSTRAINT "WordSpellingError_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WordSpellingError" ADD CONSTRAINT "WordSpellingError_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamAttempt" ADD CONSTRAINT "ExamAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

