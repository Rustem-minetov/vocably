-- AlterTable
ALTER TABLE "User" ADD COLUMN     "dailyGameLastDate" TEXT,
ADD COLUMN     "dailyGameStreakCurrent" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "dailyGameStreakLongest" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "soundEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sprintPromptMode" TEXT NOT NULL DEFAULT 'alternate';

-- CreateTable
CREATE TABLE "GameResult" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "game" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "sourceLabel" TEXT NOT NULL DEFAULT 'All words',
    "score" INTEGER NOT NULL DEFAULT 0,
    "wpm" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "accuracy" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "correctCount" INTEGER NOT NULL DEFAULT 0,
    "wrongCount" INTEGER NOT NULL DEFAULT 0,
    "typoCount" INTEGER NOT NULL DEFAULT 0,
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "missedWords" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GameResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyChallengeAttempt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "totalItems" INTEGER NOT NULL DEFAULT 10,
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "pattern" TEXT NOT NULL,
    "results" JSONB NOT NULL DEFAULT '[]',
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyChallengeAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GameResult_userId_game_mode_wpm_idx" ON "GameResult"("userId", "game", "mode", "wpm");

-- CreateIndex
CREATE INDEX "GameResult_userId_createdAt_idx" ON "GameResult"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "DailyChallengeAttempt_userId_completedAt_idx" ON "DailyChallengeAttempt"("userId", "completedAt");

-- CreateIndex
CREATE UNIQUE INDEX "DailyChallengeAttempt_userId_dateKey_key" ON "DailyChallengeAttempt"("userId", "dateKey");

-- AddForeignKey
ALTER TABLE "GameResult" ADD CONSTRAINT "GameResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyChallengeAttempt" ADD CONSTRAINT "DailyChallengeAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

