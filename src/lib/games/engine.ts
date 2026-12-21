import { SEED_WORDS } from "@/data/seed-words";
import { DIFFICULTY_WEIGHTS } from "@/lib/difficulty";
import type { PracticeWord } from "@/lib/modes/types";
import type { GameBatch, GameSourceSelection, GameWord } from "./types";

/**
 * Deterministic PRNG (mulberry32) so the Daily Challenge is identical for every user on a given date.
 */
function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailyDateKey(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return getDailyDateKey(dt);
}

export interface DailyWordItem extends GameWord {
  challengeKind: "spelling_ru" | "spelling_def" | "typing_ru";
}

/**
 * Returns the exact same 10 words worldwide for a given UTC dateKey,
 * drawn strictly from the built-in SEED_WORDS catalog (never user lists).
 */
export function getDailyChallengeWords(dateKey: string): DailyWordItem[] {
  const rand = mulberry32(hashString(`vocably-daily-${dateKey}`));
  const pool = [...SEED_WORDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, 10).map((w, idx) => {
    const challengeKind: DailyWordItem["challengeKind"] =
      idx % 3 === 0
        ? "spelling_ru"
        : idx % 3 === 1
        ? "typing_ru"
        : "spelling_def";
    return {
      id: `seed-${w.english}`,
      english: w.english,
      russian: w.russian,
      definition: w.definition,
      partOfSpeech: w.partOfSpeech,
      difficultyScore: 0,
      challengeKind,
    };
  });
}

export function formatDailyShareText(
  dateKey: string,
  score: number,
  totalItems: number,
  durationSec: number,
  pattern: string
): string {
  const squares = pattern
    .split("")
    .map((ch) => (ch === "1" ? "🟩" : "🟥"))
    .join("");
  const mins = Math.floor(durationSec / 60);
  const secs = String(durationSec % 60).padStart(2, "0");
  return `vocably Daily ${dateKey}\n${score}/${totalItems} · ${mins}:${secs}\n${squares}`;
}

export function computeWPM(correctChars: number, elapsedSec: number): number {
  if (correctChars <= 0 || elapsedSec <= 0) return 0;
  const minutes = Math.max(elapsedSec / 60, 1 / 60);
  return Math.round((correctChars / 5 / minutes) * 10) / 10;
}

export function computeAccuracy(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

/**
 * Slices a user's words deterministically into alphabetical batches of 25.
 */
export function buildGameBatches(
  words: PracticeWord[],
  batchSize = 25
): GameBatch[] {
  const sorted = [...words].sort((a, b) =>
    a.english.localeCompare(b.english)
  );
  const batches: GameBatch[] = [];
  for (let i = 0; i < sorted.length; i += batchSize) {
    const slice = sorted.slice(i, i + batchSize);
    const first = slice[0]?.english ?? "";
    const last = slice[slice.length - 1]?.english ?? "";
    batches.push({
      index: batches.length,
      label: `Batch ${batches.length + 1} (${first}–${last})`,
      count: slice.length,
      wordIds: slice.map((w) => w.id),
    });
  }
  return batches;
}

export function selectWordsForGameSource(
  words: PracticeWord[],
  source: GameSourceSelection,
  batches: GameBatch[]
): { words: GameWord[]; label: string } {
  const toGameWord = (w: PracticeWord): GameWord => ({
    id: w.id,
    english: w.english,
    russian: w.russian,
    definition: w.definition,
    partOfSpeech: w.partOfSpeech,
    difficultyScore: w.difficultyScore ?? 0,
  });

  if (source.type === "weak") {
    const weak = words
      .filter((w) => (w.difficultyScore ?? 0) >= DIFFICULTY_WEIGHTS.weakThreshold)
      .sort((a, b) => (b.difficultyScore ?? 0) - (a.difficultyScore ?? 0));
    const chosen =
      weak.length > 0
        ? weak
        : [...words]
            .sort((a, b) => (b.difficultyScore ?? 0) - (a.difficultyScore ?? 0))
            .slice(0, 25);
    return {
      words: chosen.map(toGameWord),
      label: "Weak words",
    };
  }

  if (source.type === "batches" && source.batchIndices.length > 0) {
    const allowedIds = new Set<string>();
    for (const idx of source.batchIndices) {
      const b = batches[idx];
      if (b) b.wordIds.forEach((id) => allowedIds.add(id));
    }
    const filtered = words.filter((w) => allowedIds.has(w.id));
    if (filtered.length > 0) {
      const label =
        source.batchIndices.length === 1
          ? `Batch ${source.batchIndices[0] + 1}`
          : `${source.batchIndices.length} batches`;
      return { words: filtered.map(toGameWord), label };
    }
  }

  return {
    words: words.map(toGameWord),
    label: "All words",
  };
}
