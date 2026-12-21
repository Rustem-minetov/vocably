import { prisma } from "@/lib/prisma";
import { computeNextSRS, type LearningStatus, type ReviewOutcome } from "@/lib/srs";
import {
  appendHistoryEntry,
  computeDifficultyScore,
  updateAverageResponseMs,
} from "@/lib/difficulty";

export interface RecordReviewInput {
  userId: string;
  wordId: string;
  outcome: ReviewOutcome;
  exerciseKind?: string;
  responseMs?: number;
  confusedWithWordId?: string;
  typedSpelling?: string;
  /**
   * When true (typing games), correct answers record normal stats & decay difficulty
   * WITHOUT altering SM-2 spaced-repetition schedule (`dueAt`, `intervalDays`, `repetitions`).
   * Wrong answers still trigger immediate SM-2 reset so missed words come due sooner.
   */
  preserveScheduleOnCorrect?: boolean;
}

export async function recordWordReview(input: RecordReviewInput) {
  const {
    userId,
    wordId,
    outcome,
    exerciseKind,
    responseMs,
    confusedWithWordId,
    typedSpelling,
    preserveScheduleOnCorrect = false,
  } = input;

  const userWord = await prisma.userWord.findUnique({
    where: { userId_wordId: { userId, wordId } },
  });

  if (!userWord) return null;

  const now = new Date();
  const isMistake = outcome !== "correct";

  // 1. Record confusion pair when user mistook word A for word B
  if (
    isMistake &&
    confusedWithWordId &&
    confusedWithWordId !== wordId
  ) {
    const partnerExists = await prisma.word.findUnique({
      where: { id: confusedWithWordId },
      select: { id: true },
    });
    if (partnerExists) {
      await prisma.wordConfusion.upsert({
        where: {
          userId_wordId_confusedWithWordId: {
            userId,
            wordId,
            confusedWithWordId,
          },
        },
        update: {
          count: { increment: 1 },
          lastAt: now,
        },
        create: {
          userId,
          wordId,
          confusedWithWordId,
          count: 1,
          lastAt: now,
        },
      });
    }
  }

  // 2. Record spelling error when spelling exercise fails
  const isSpellingFailure =
    exerciseKind === "spelling" && isMistake && Boolean(typedSpelling?.trim());

  if (isSpellingFailure && typedSpelling) {
    await prisma.wordSpellingError.create({
      data: {
        userId,
        wordId,
        typed: typedSpelling.trim().slice(0, 120),
      },
    });
  }

  // 3. Recompute stats + difficulty score (0..100)
  const totalConfusionsAgg = await prisma.wordConfusion.aggregate({
    where: { userId, wordId },
    _sum: { count: true },
  });
  const confusionCount = totalConfusionsAgg._sum.count ?? 0;

  const nextAttempts = userWord.attempts + 1;
  const nextSpellingFailCount =
    userWord.spellingFailCount + (exerciseKind === "spelling" && outcome === "wrong" ? 1 : 0);
  const nextAvgResponseMs = updateAverageResponseMs(
    userWord.avgResponseMs,
    userWord.attempts,
    responseMs
  );
  const nextHistory = appendHistoryEntry(userWord.recentHistory, {
    outcome,
    at: now.toISOString(),
    responseMs:
      typeof responseMs === "number" && Number.isFinite(responseMs)
        ? Math.min(60_000, Math.max(0, Math.round(responseMs)))
        : undefined,
  });
  const nextLastErrorAt = isMistake ? now : userWord.lastErrorAt;

  const difficultyScore = computeDifficultyScore({
    recentHistory: nextHistory,
    lastErrorAt: nextLastErrorAt,
    avgResponseMs: nextAvgResponseMs,
    confusionCount,
    spellingFailCount: nextSpellingFailCount,
    now,
  });

  // 4. Difficulty-aware SM-2 update (preserved on correct answers in games)
  const keepSchedule = preserveScheduleOnCorrect && outcome === "correct";
  const nextSRS = keepSchedule
    ? {
        status: userWord.status as LearningStatus,
        repetitions: userWord.repetitions,
        intervalDays: userWord.intervalDays,
        easeFactor: userWord.easeFactor,
        dueAt: userWord.dueAt,
        correctCount: userWord.correctCount + 1,
        wrongCount: userWord.wrongCount,
      }
    : computeNextSRS(
        {
          status: userWord.status as LearningStatus,
          repetitions: userWord.repetitions,
          intervalDays: userWord.intervalDays,
          easeFactor: userWord.easeFactor,
          dueAt: userWord.dueAt,
          correctCount: userWord.correctCount,
          wrongCount: userWord.wrongCount,
        },
        outcome,
        now,
        difficultyScore
      );

  const updated = await prisma.userWord.update({
    where: { id: userWord.id },
    data: {
      status: nextSRS.status,
      repetitions: nextSRS.repetitions,
      intervalDays: nextSRS.intervalDays,
      easeFactor: nextSRS.easeFactor,
      dueAt: nextSRS.dueAt,
      attempts: nextAttempts,
      correctCount: nextSRS.correctCount,
      wrongCount: nextSRS.wrongCount,
      spellingFailCount: nextSpellingFailCount,
      avgResponseMs: nextAvgResponseMs,
      recentHistory: JSON.parse(JSON.stringify(nextHistory)),
      lastErrorAt: nextLastErrorAt,
      lastReviewedAt: now,
      difficultyScore,
    },
  });

  return {
    wordId,
    status: updated.status,
    dueAt: updated.dueAt.toISOString(),
    intervalDays: updated.intervalDays,
    difficultyScore: updated.difficultyScore,
  };
}
