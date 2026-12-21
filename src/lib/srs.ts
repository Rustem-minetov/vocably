export type LearningStatus = "new" | "learning" | "known";
export type ReviewOutcome = "correct" | "almost" | "wrong";

export interface SRSState {
  status: LearningStatus;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueAt: Date;
  correctCount: number;
  wrongCount: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_EASE = 1.3;

export function mapOutcomeToQuality(outcome: ReviewOutcome): number {
  switch (outcome) {
    case "correct":
      return 5;
    case "almost":
      return 3;
    case "wrong":
      return 1;
  }
}

/**
 * Simplified SM-2 spaced repetition update with optional difficulty-score scaling.
 * - correct (q=5): advances interval (1d -> 6d -> interval * easeFactor)
 * - almost  (q=3): advances cautiously with slight ease dip
 * - wrong   (q=1): resets repetitions to 0, schedules short retry (10 minutes)
 * - High difficultyScore (0..100) gently shortens future intervals so weak words return sooner.
 */
export function computeNextSRS(
  current: SRSState,
  outcome: ReviewOutcome,
  now: Date = new Date(),
  difficultyScore = 0
): SRSState {
  const quality = mapOutcomeToQuality(outcome);
  let { repetitions, intervalDays, easeFactor, correctCount, wrongCount } =
    current;

  if (outcome === "wrong") {
    repetitions = 0;
    intervalDays = 0;
    wrongCount += 1;
    easeFactor = Math.max(MIN_EASE, easeFactor - 0.2);
    return {
      status: "learning",
      repetitions,
      intervalDays,
      easeFactor: Number(easeFactor.toFixed(2)),
      dueAt: new Date(now.getTime() + 10 * 60 * 1000),
      correctCount,
      wrongCount,
    };
  }

  // SM-2 ease update
  const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  easeFactor = Math.max(MIN_EASE, easeFactor + delta);

  if (repetitions === 0) {
    intervalDays = 1;
  } else if (repetitions === 1) {
    intervalDays = outcome === "almost" ? 3 : 6;
  } else {
    intervalDays = Math.max(
      1,
      Math.round(intervalDays * easeFactor * (outcome === "almost" ? 0.8 : 1))
    );
  }

  // Shorten interval for weak/hard words (up to 45% shorter at score 100)
  if (difficultyScore >= 25 && intervalDays > 1) {
    const multiplier = Math.max(0.55, 1 - (difficultyScore / 100) * 0.45);
    intervalDays = Math.max(1, Math.round(intervalDays * multiplier));
  }

  repetitions += 1;
  correctCount += 1;

  const status: LearningStatus =
    repetitions >= 3 && intervalDays >= 6 && difficultyScore < 40
      ? "known"
      : "learning";

  return {
    status,
    repetitions,
    intervalDays,
    easeFactor: Number(easeFactor.toFixed(2)),
    dueAt: new Date(now.getTime() + intervalDays * DAY_MS),
    correctCount,
    wrongCount,
  };
}

/**
 * Computes updated daily streak given previous lastPracticeDate and current streak.
 */
export function computeUpdatedStreak(
  currentStreak: number,
  longestStreak: number,
  lastPracticeDate: Date | null,
  now: Date = new Date()
): { streakCurrent: number; streakLongest: number; lastPracticeDate: Date } {
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  const today = startOfDay(now);
  if (!lastPracticeDate) {
    return {
      streakCurrent: 1,
      streakLongest: Math.max(longestStreak, 1),
      lastPracticeDate: now,
    };
  }

  const last = startOfDay(lastPracticeDate);
  const diffDays = Math.round((today - last) / DAY_MS);

  if (diffDays <= 0) {
    const streakCurrent = Math.max(1, currentStreak);
    return {
      streakCurrent,
      streakLongest: Math.max(longestStreak, streakCurrent),
      lastPracticeDate: now,
    };
  }

  const streakCurrent = diffDays === 1 ? currentStreak + 1 : 1;
  return {
    streakCurrent,
    streakLongest: Math.max(longestStreak, streakCurrent),
    lastPracticeDate: now,
  };
}
