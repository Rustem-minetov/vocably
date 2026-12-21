/**
 * Smart weak-word difficulty scoring module (0..100).
 *
 * Tunable weights live in DIFFICULTY_WEIGHTS so the formula can be adjusted in one place.
 * Higher score = harder / weaker word.
 *
 * Components (summing up to 100 before streak decay):
 * 1. Recent error rate (last 10 attempts, recency-weighted)  -> 0..45 pts
 * 2. Recency of last error (decays over ~14 days)             -> 0..20 pts
 * 3. Slow response time (vs. calm baseline 3500ms)            -> 0..12 pts
 * 4. Repeated confusion pairs (count of mis-pairings)         -> 0..13 pts
 * 5. Spelling failures                                        -> 0..10 pts
 *
 * Streak decay:
 * Each consecutive exact answer at the tail of recentHistory multiplies the score down,
 * so a word cools off steadily as the learner proves mastery.
 */

import type { ReviewOutcome } from "./srs";

export interface HistoryEntry {
  outcome: ReviewOutcome;
  at: string; // ISO timestamp
  responseMs?: number;
}

export const DIFFICULTY_WEIGHTS = {
  maxRecentErrorPts: 45,
  maxErrorRecencyPts: 20,
  maxSlowResponsePts: 12,
  maxConfusionPts: 13,
  maxSpellingPts: 10,

  historyWindow: 10,
  baselineResponseMs: 3500,
  slowResponseCapMs: 12000,
  errorRecencyHalfLifeDays: 6,

  // Each consecutive correct answer at the end reduces difficulty score
  streakDecayFactor: 0.84,
  maxStreakDecaySteps: 5,

  // Threshold used across UI, weak-word lists, and exam weighting
  weakThreshold: 30,
} as const;

export interface DifficultyInput {
  recentHistory: HistoryEntry[];
  lastErrorAt: Date | null;
  avgResponseMs: number;
  confusionCount: number;
  spellingFailCount: number;
  now?: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Safely parses Prisma Json `recentHistory` into typed entries (capped at last 10).
 */
export function parseRecentHistory(raw: unknown): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const entries: HistoryEntry[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      "outcome" in item &&
      "at" in item
    ) {
      const outcome = (item as { outcome: unknown }).outcome;
      const at = (item as { at: unknown }).at;
      const responseMs = (item as { responseMs?: unknown }).responseMs;
      if (
        (outcome === "correct" || outcome === "almost" || outcome === "wrong") &&
        typeof at === "string"
      ) {
        entries.push({
          outcome,
          at,
          responseMs:
            typeof responseMs === "number" && Number.isFinite(responseMs)
              ? Math.max(0, Math.round(responseMs))
              : undefined,
        });
      }
    }
  }
  return entries.slice(-DIFFICULTY_WEIGHTS.historyWindow);
}

export function appendHistoryEntry(
  raw: unknown,
  entry: HistoryEntry
): HistoryEntry[] {
  const prev = parseRecentHistory(raw);
  return [...prev, entry].slice(-DIFFICULTY_WEIGHTS.historyWindow);
}

export function updateAverageResponseMs(
  prevAvg: number,
  prevAttempts: number,
  nextMs?: number
): number {
  if (typeof nextMs !== "number" || !Number.isFinite(nextMs) || nextMs <= 0) {
    return prevAvg;
  }
  // Clamp extreme outliers (e.g., user left tab open) at 60s
  const clamped = Math.min(60_000, Math.max(200, Math.round(nextMs)));
  if (prevAttempts <= 0 || prevAvg <= 0) return clamped;
  // Blend with slight recency bias
  return Math.round(prevAvg * 0.7 + clamped * 0.3);
}

export function computeDifficultyScore(input: DifficultyInput): number {
  const now = input.now ?? new Date();
  const history = input.recentHistory.slice(-DIFFICULTY_WEIGHTS.historyWindow);

  if (
    history.length === 0 &&
    !input.lastErrorAt &&
    input.confusionCount === 0 &&
    input.spellingFailCount === 0
  ) {
    return 0;
  }

  // 1. Recency-weighted error rate (most recent attempt weighs most)
  let weightedErrors = 0;
  let totalWeight = 0;
  for (let i = 0; i < history.length; i++) {
    const recencyWeight = 0.6 + (i + 1) * 0.25;
    const penalty =
      history[i].outcome === "wrong"
        ? 1.0
        : history[i].outcome === "almost"
        ? 0.45
        : 0;
    weightedErrors += penalty * recencyWeight;
    totalWeight += recencyWeight;
  }
  const errorRatio = totalWeight > 0 ? weightedErrors / totalWeight : 0;
  const recentErrorPts = errorRatio * DIFFICULTY_WEIGHTS.maxRecentErrorPts;

  // 2. Time since last error (exponential decay)
  let errorRecencyPts = 0;
  if (input.lastErrorAt) {
    const daysSince = Math.max(
      0,
      (now.getTime() - input.lastErrorAt.getTime()) / DAY_MS
    );
    const decay = Math.pow(
      0.5,
      daysSince / DIFFICULTY_WEIGHTS.errorRecencyHalfLifeDays
    );
    errorRecencyPts = decay * DIFFICULTY_WEIGHTS.maxErrorRecencyPts;
  }

  // 3. Slow response time
  let slowResponsePts = 0;
  if (input.avgResponseMs > DIFFICULTY_WEIGHTS.baselineResponseMs) {
    const span =
      DIFFICULTY_WEIGHTS.slowResponseCapMs -
      DIFFICULTY_WEIGHTS.baselineResponseMs;
    const ratio = Math.min(
      1,
      (input.avgResponseMs - DIFFICULTY_WEIGHTS.baselineResponseMs) / span
    );
    slowResponsePts = ratio * DIFFICULTY_WEIGHTS.maxSlowResponsePts;
  }

  // 4. Repeated confusion pairs (saturates smoothly around 4+ confusions)
  const confusionRatio = Math.min(1, input.confusionCount / 4);
  const confusionPts = confusionRatio * DIFFICULTY_WEIGHTS.maxConfusionPts;

  // 5. Spelling failures (saturates smoothly around 3+ fails)
  const spellingRatio = Math.min(1, input.spellingFailCount / 3);
  const spellingPts = spellingRatio * DIFFICULTY_WEIGHTS.maxSpellingPts;

  let rawScore =
    recentErrorPts +
    errorRecencyPts +
    slowResponsePts +
    confusionPts +
    spellingPts;

  // Streak decay: count consecutive exact answers at the end of recentHistory
  let correctStreak = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].outcome === "correct") correctStreak++;
    else break;
  }

  if (correctStreak >= 2) {
    const steps = Math.min(
      DIFFICULTY_WEIGHTS.maxStreakDecaySteps,
      correctStreak - 1
    );
    rawScore *= Math.pow(DIFFICULTY_WEIGHTS.streakDecayFactor, steps);
  }

  return Math.round(Math.max(0, Math.min(100, rawScore)) * 10) / 10;
}

export function isWeakWord(difficultyScore: number): boolean {
  return difficultyScore >= DIFFICULTY_WEIGHTS.weakThreshold;
}
