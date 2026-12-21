import type {
  ChoiceExercise,
  ExerciseItem,
  ExerciseModeId,
  MatchExercise,
  ModeDefinition,
  PracticeWord,
  SessionModeId,
  SpellingExercise,
} from "./types";
import { DIFFICULTY_WEIGHTS } from "@/lib/difficulty";

export const MODE_REGISTRY: ModeDefinition[] = [
  {
    id: "mixed",
    label: "Mixed session",
    shortLabel: "Mixed",
    description: "Cycles calmly through spelling, matching, and translation.",
    shortcut: "1",
    isComposite: true,
  },
  {
    id: "spelling",
    label: "Spelling",
    shortLabel: "Spelling",
    description: "Read the cue and type the English word. Minor typos tolerated.",
    shortcut: "2",
  },
  {
    id: "match-def",
    label: "Match definitions",
    shortLabel: "Definitions",
    description: "Connect English words with their definitions by click or drag.",
    shortcut: "3",
  },
  {
    id: "match-ru",
    label: "Match translations",
    shortLabel: "EN ↔ RU",
    description: "Pair English words with their natural Russian equivalents.",
    shortcut: "4",
  },
  {
    id: "choice-ru-en",
    label: "Translate RU → EN",
    shortLabel: "RU → EN",
    description: "Choose the right English word with keys 1–4.",
    shortcut: "5",
  },
  {
    id: "choice-en-ru",
    label: "Translate EN → RU",
    shortLabel: "EN → RU",
    description: "Pick the matching Russian translation with keys 1–4.",
    shortcut: "6",
  },
];

export const MODE_MAP = new Map<SessionModeId, ModeDefinition>([
  ...MODE_REGISTRY.map((m) => [m.id, m] as const),
  [
    "weak",
    {
      id: "weak",
      label: "Weak words",
      shortLabel: "Weak words",
      description: "Focused practice on your hardest and most-confused words.",
      shortcut: "",
      isComposite: true,
    },
  ],
]);

const SINGLE_MODES: ExerciseModeId[] = [
  "choice-en-ru",
  "spelling",
  "match-ru",
  "choice-ru-en",
  "match-def",
];

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Prioritize words for a session:
 * 1. Overdue learning/known words (weighted by difficultyScore first, then earliest dueAt)
 * 2. Hard/weak words not yet overdue (so they surface more frequently)
 * 3. New words (light shuffle)
 * 4. Remaining learning/known words sorted by dueAt
 */
export function prioritizeWords(
  words: PracticeWord[],
  now: Date = new Date()
): PracticeWord[] {
  const nowMs = now.getTime();
  const overdue: PracticeWord[] = [];
  const weakUpcoming: PracticeWord[] = [];
  const fresh: PracticeWord[] = [];
  const upcoming: PracticeWord[] = [];

  for (const w of words) {
    const dueMs = new Date(w.dueAt).getTime();
    const diff = w.difficultyScore ?? 0;
    if (w.status !== "new" && dueMs <= nowMs) {
      overdue.push(w);
    } else if (diff >= DIFFICULTY_WEIGHTS.weakThreshold) {
      weakUpcoming.push(w);
    } else if (w.status === "new") {
      fresh.push(w);
    } else {
      upcoming.push(w);
    }
  }

  overdue.sort((a, b) => {
    const diffDelta = (b.difficultyScore ?? 0) - (a.difficultyScore ?? 0);
    if (Math.abs(diffDelta) > 10) return diffDelta;
    return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
  });

  weakUpcoming.sort(
    (a, b) => (b.difficultyScore ?? 0) - (a.difficultyScore ?? 0)
  );

  upcoming.sort(
    (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
  );

  // Pull confusion-pair partners next to their counterpart so both appear in the same session
  const baseOrder = [...overdue, ...weakUpcoming, ...shuffle(fresh), ...upcoming];
  const byId = new Map(baseOrder.map((w) => [w.id, w]));
  const ordered: PracticeWord[] = [];
  const seen = new Set<string>();

  for (const w of baseOrder) {
    if (seen.has(w.id)) continue;
    ordered.push(w);
    seen.add(w.id);
    if (w.confusedWithWordIds?.length) {
      for (const partnerId of w.confusedWithWordIds.slice(0, 1)) {
        if (!seen.has(partnerId) && byId.has(partnerId)) {
          ordered.push(byId.get(partnerId)!);
          seen.add(partnerId);
        }
      }
    }
  }

  return ordered;
}

/**
 * Picks plausible distractors:
 * 1. Any known confusion counterpart for the target word first
 * 2. Same part of speech
 * 3. Fallback from entire pool
 */
function pickDistractors(
  target: PracticeWord,
  pool: PracticeWord[],
  count: number
): PracticeWord[] {
  const byId = new Map(pool.map((w) => [w.id, w]));
  const chosen: PracticeWord[] = [];
  const seenEnglish = new Set<string>([target.english.toLowerCase()]);
  const seenRussian = new Set<string>([target.russian.toLowerCase()]);

  const tryAdd = (candidate: PracticeWord | undefined) => {
    if (!candidate || candidate.id === target.id || chosen.length >= count) return;
    if (
      seenEnglish.has(candidate.english.toLowerCase()) ||
      seenRussian.has(candidate.russian.toLowerCase())
    ) {
      return;
    }
    chosen.push(candidate);
    seenEnglish.add(candidate.english.toLowerCase());
    seenRussian.add(candidate.russian.toLowerCase());
  };

  // 1. Known confusion counterparts first
  if (target.confusedWithWordIds?.length) {
    for (const cid of target.confusedWithWordIds) {
      tryAdd(byId.get(cid));
    }
  }

  // 2. Same part of speech
  const samePos = shuffle(
    pool.filter(
      (w) => w.id !== target.id && w.partOfSpeech === target.partOfSpeech
    )
  );
  for (const candidate of samePos) {
    if (chosen.length >= count) break;
    tryAdd(candidate);
  }

  // 3. Fallback across all words
  if (chosen.length < count) {
    const others = shuffle(pool.filter((w) => w.id !== target.id));
    for (const candidate of others) {
      if (chosen.length >= count) break;
      tryAdd(candidate);
    }
  }

  return chosen;
}

function buildSpelling(word: PracticeWord, index: number): SpellingExercise {
  const showPrompt: SpellingExercise["showPrompt"] =
    word.definition && word.russian
      ? index % 3 === 1
        ? "russian"
        : "both"
      : word.russian
      ? "russian"
      : "definition";

  return {
    id: `spelling-${word.id}-${index}`,
    kind: "spelling",
    word,
    showPrompt,
  };
}

function buildChoice(
  word: PracticeWord,
  pool: PracticeWord[],
  kind: "choice-ru-en" | "choice-en-ru",
  index: number
): ChoiceExercise {
  const distractors = pickDistractors(word, pool, 3);
  const options = shuffle([word, ...distractors]).map((candidate) => ({
    wordId: candidate.id,
    label: kind === "choice-ru-en" ? candidate.english : candidate.russian,
    isCorrect: candidate.id === word.id,
  }));

  return {
    id: `${kind}-${word.id}-${index}`,
    kind,
    word,
    prompt: kind === "choice-ru-en" ? word.russian : word.english,
    options,
  };
}

function buildMatch(
  batch: PracticeWord[],
  kind: "match-def" | "match-ru",
  index: number
): MatchExercise {
  const pairs = batch.map((w) => ({
    wordId: w.id,
    word: w,
    english: w.english,
    target: kind === "match-def" ? w.definition : w.russian,
  }));

  let shuffledTargets = shuffle(
    pairs.map((p) => ({ wordId: p.wordId, text: p.target }))
  );
  if (
    pairs.length > 1 &&
    shuffledTargets.every((t, i) => t.wordId === pairs[i].wordId)
  ) {
    shuffledTargets = [...shuffledTargets.slice(1), shuffledTargets[0]];
  }

  return {
    id: `${kind}-${index}-${pairs[0]?.wordId ?? "empty"}`,
    kind,
    pairs,
    shuffledTargets,
  };
}

/**
 * Generates an ordered list of ExerciseItem objects for a normal practice session.
 */
export function buildSessionQueue(
  words: PracticeWord[],
  mode: SessionModeId,
  sessionLength: number
): ExerciseItem[] {
  if (words.length === 0) return [];

  if (mode === "weak") {
    return buildWeakWordsQueue(words, sessionLength);
  }

  const prioritized = prioritizeWords(words);
  const safeLength = Math.max(4, Math.min(sessionLength, 20));
  const queue: ExerciseItem[] = [];

  let cursor = 0;
  const takeWord = (): PracticeWord => {
    const w = prioritized[cursor % prioritized.length];
    cursor++;
    return w;
  };

  const takeMatchBatch = (size: number): PracticeWord[] => {
    const batch: PracticeWord[] = [];
    const seen = new Set<string>();
    const byId = new Map(prioritized.map((w) => [w.id, w]));
    let attempts = 0;
    while (batch.length < size && attempts < prioritized.length * 2) {
      const candidate = takeWord();
      attempts++;
      if (!seen.has(candidate.id)) {
        seen.add(candidate.id);
        batch.push(candidate);
        // Pull confused partner into the same match round when space allows
        const partnerId = candidate.confusedWithWordIds?.[0];
        if (
          partnerId &&
          !seen.has(partnerId) &&
          byId.has(partnerId) &&
          batch.length < size
        ) {
          seen.add(partnerId);
          batch.push(byId.get(partnerId)!);
        }
      }
    }
    return batch;
  };

  if (mode === "match-def" || mode === "match-ru") {
    const groupSize = Math.min(5, Math.max(4, Math.min(prioritized.length, 5)));
    const rounds = Math.max(2, Math.ceil(safeLength / groupSize));
    for (let i = 0; i < rounds; i++) {
      const batch = takeMatchBatch(Math.min(groupSize, prioritized.length));
      queue.push(buildMatch(batch, mode, i));
    }
    return queue;
  }

  if (mode === "mixed") {
    let i = 0;
    while (queue.length < safeLength) {
      const stepMode = SINGLE_MODES[i % SINGLE_MODES.length];
      if (
        (stepMode === "match-def" || stepMode === "match-ru") &&
        prioritized.length >= 4
      ) {
        const size = Math.min(4, prioritized.length);
        queue.push(buildMatch(takeMatchBatch(size), stepMode, i));
      } else {
        const word = takeWord();
        // Force spelling if the word has prior spelling failures
        if (stepMode === "spelling" || (word.spellingFailCount ?? 0) > 0 && i % 2 === 1) {
          queue.push(buildSpelling(word, i));
        } else {
          const choiceKind =
            stepMode === "choice-ru-en" ? "choice-ru-en" : "choice-en-ru";
          queue.push(buildChoice(word, prioritized, choiceKind, i));
        }
      }
      i++;
    }
    return queue;
  }

  for (let i = 0; i < safeLength; i++) {
    const word = takeWord();
    if (mode === "spelling") {
      queue.push(buildSpelling(word, i));
    } else {
      queue.push(buildChoice(word, prioritized, mode, i));
    }
  }

  return queue;
}

/**
 * Focused practice queue for weak/hard words and their confused counterparts.
 */
export function buildWeakWordsQueue(
  words: PracticeWord[],
  sessionLength: number
): ExerciseItem[] {
  const weak = words
    .filter((w) => (w.difficultyScore ?? 0) >= DIFFICULTY_WEIGHTS.weakThreshold)
    .sort((a, b) => (b.difficultyScore ?? 0) - (a.difficultyScore ?? 0));

  const pool =
    weak.length > 0
      ? weak
      : [...words]
          .sort((a, b) => (b.difficultyScore ?? 0) - (a.difficultyScore ?? 0))
          .slice(0, Math.max(8, sessionLength));

  const byId = new Map(words.map((w) => [w.id, w]));
  const expanded: PracticeWord[] = [];
  const seen = new Set<string>();
  for (const w of pool) {
    if (!seen.has(w.id)) {
      expanded.push(w);
      seen.add(w.id);
    }
    for (const cid of w.confusedWithWordIds ?? []) {
      if (!seen.has(cid) && byId.has(cid)) {
        expanded.push(byId.get(cid)!);
        seen.add(cid);
      }
    }
  }

  const queue: ExerciseItem[] = [];
  const targetLen = Math.min(Math.max(6, sessionLength), Math.max(6, expanded.length * 2));
  let i = 0;
  while (queue.length < targetLen) {
    const w = expanded[i % expanded.length];
    if ((w.spellingFailCount ?? 0) > 0 && i % 2 === 0) {
      queue.push(buildSpelling(w, i));
    } else if (i % 4 === 2 && words.length >= 4) {
      const batch = [w];
      const bSeen = new Set([w.id]);
      for (const cid of w.confusedWithWordIds ?? []) {
        if (batch.length < 4 && !bSeen.has(cid) && byId.has(cid)) {
          batch.push(byId.get(cid)!);
          bSeen.add(cid);
        }
      }
      for (const other of expanded) {
        if (batch.length >= 4) break;
        if (!bSeen.has(other.id)) {
          batch.push(other);
          bSeen.add(other.id);
        }
      }
      if (batch.length >= 4) {
        queue.push(buildMatch(batch, "match-ru", i));
      } else {
        queue.push(buildChoice(w, words, "choice-ru-en", i));
      }
    } else if (i % 3 === 1) {
      queue.push(buildChoice(w, words, "choice-ru-en", i));
    } else {
      queue.push(buildChoice(w, words, "choice-en-ru", i));
    }
    i++;
  }

  return queue;
}

export interface ExamPlan {
  kind: "final" | "mock";
  questions: ExerciseItem[];
  hardQuestionCount: number;
  maintenanceQuestionCount: number;
  estimatedSec: number;
  coveredWordCount: number;
}

export function estimateExamSeconds(questions: ExerciseItem[]): number {
  let total = 0;
  for (const q of questions) {
    if (q.kind === "spelling") total += 24;
    else if (q.kind === "match-def") total += 48;
    else if (q.kind === "match-ru") total += 34;
    else total += 16;
  }
  return Math.max(60, total);
}

/**
 * Builds a weak-word weighted exam (final or shorter mock).
 * - ~65% of items drawn from hardest words (top difficulty tier)
 * - ~35% from the remaining words so easy words are still checked
 * - Confusion pairs tested together (matching rounds & distractors)
 * - Words with prior spelling failures always receive a spelling question
 * - Scaled cleanly up to ~1-2 hours max for large goals
 */
export function buildExamPlan(
  allWords: PracticeWord[],
  kind: "final" | "mock",
  goalWordCount: number | null
): ExamPlan {
  const learned = allWords.filter((w) => w.status !== "new");
  const eligible =
    learned.length >= 4
      ? learned
      : [...allWords].slice(0, Math.min(allWords.length, goalWordCount ?? 60));

  const sortedByDifficulty = [...eligible].sort(
    (a, b) => (b.difficultyScore ?? 0) - (a.difficultyScore ?? 0)
  );

  // Determine exam length scaling smoothly with goal / learned count
  const targetItems =
    kind === "mock"
      ? Math.min(14, Math.max(8, Math.round(sortedByDifficulty.length * 0.4)))
      : Math.min(
          180, // ~1 to 1.5 hours max for large goals
          Math.max(16, Math.min(goalWordCount ?? sortedByDifficulty.length, Math.round(sortedByDifficulty.length * 1.1)))
        );

  const hardSplitIdx = Math.max(
    1,
    sortedByDifficulty.filter((w) => (w.difficultyScore ?? 0) >= DIFFICULTY_WEIGHTS.weakThreshold).length ||
      Math.ceil(sortedByDifficulty.length * 0.35)
  );

  const hardPool = sortedByDifficulty.slice(0, hardSplitIdx);
  const restPool =
    sortedByDifficulty.slice(hardSplitIdx).length > 0
      ? sortedByDifficulty.slice(hardSplitIdx)
      : sortedByDifficulty;

  const desiredHard = Math.round(targetItems * 0.65);

  const byId = new Map(allWords.map((w) => [w.id, w]));
  const selectedHard: PracticeWord[] = [];
  const selectedRest: PracticeWord[] = [];
  const pickedCount = new Map<string, number>();

  // Prefer distinct hard/weak words first; only repeat if the weak pool is smaller than desiredHard
  const hardCountToTake = Math.min(desiredHard, Math.max(hardPool.length * 2, Math.min(hardPool.length, desiredHard)));
  if (hardPool.length >= desiredHard) {
    for (let i = 0; i < desiredHard; i++) {
      selectedHard.push(hardPool[i]);
      pickedCount.set(hardPool[i].id, (pickedCount.get(hardPool[i].id) ?? 0) + 1);
    }
  } else {
    // Take every hard word once, allow at most 1 extra pass only for genuinely weak words
    for (const w of hardPool) {
      selectedHard.push(w);
      pickedCount.set(w.id, 1);
    }
    const maxWeakRepeats = Math.min(
      Math.max(0, hardCountToTake - selectedHard.length),
      hardPool.filter((w) => (w.difficultyScore ?? 0) >= DIFFICULTY_WEIGHTS.weakThreshold).length
    );
    for (let i = 0; i < maxWeakRepeats; i++) {
      const w = hardPool[i % hardPool.length];
      selectedHard.push(w);
      pickedCount.set(w.id, (pickedCount.get(w.id) ?? 0) + 1);
    }
  }

  // Fill remaining slots with distinct maintenance/easier words
  const remainingNeeded = Math.max(1, targetItems - selectedHard.length);
  const shuffledRest = shuffle(restPool).sort(
    (a, b) => (pickedCount.get(a.id) ?? 0) - (pickedCount.get(b.id) ?? 0)
  );
  for (let i = 0; i < remainingNeeded; i++) {
    selectedRest.push(shuffledRest[i % shuffledRest.length]);
  }

  const questions: ExerciseItem[] = [];
  const coveredIds = new Set<string>();
  const pairedMatchUsed = new Set<string>();

  // 1. Pair strongly confused words into matching rounds so they are tested together
  const confusionSources = shuffle(
    selectedHard.filter((w) => (w.confusedWithWordIds?.length ?? 0) > 0)
  );
  let matchIndex = 0;
  for (const w of confusionSources) {
    if (pairedMatchUsed.has(w.id)) continue;
    const partnerId = w.confusedWithWordIds?.[0];
    const partner = partnerId ? byId.get(partnerId) : undefined;
    if (!partner || pairedMatchUsed.has(partner.id)) continue;

    const batch: PracticeWord[] = [w, partner];
    pairedMatchUsed.add(w.id);
    pairedMatchUsed.add(partner.id);

    for (const filler of shuffle(eligible)) {
      if (batch.length >= 4) break;
      if (!batch.some((b) => b.id === filler.id)) batch.push(filler);
    }

    if (batch.length >= 4 && questions.length < Math.ceil(targetItems * 0.35)) {
      questions.push(
        buildMatch(batch, matchIndex % 2 === 0 ? "match-ru" : "match-def", matchIndex)
      );
      batch.forEach((b) => coveredIds.add(b.id));
      matchIndex++;
    }
  }

  // 2. Build individual questions for hard words (spelling forced if failed spelling before)
  const buildSingleForWord = (word: PracticeWord, idx: number): ExerciseItem => {
    coveredIds.add(word.id);
    if ((word.spellingFailCount ?? 0) > 0) {
      return buildSpelling(word, idx);
    }
    const r = idx % 3;
    if (r === 0) return buildChoice(word, allWords, "choice-ru-en", idx);
    if (r === 1) return buildChoice(word, allWords, "choice-en-ru", idx);
    return buildSpelling(word, idx);
  };

  let idx = 100;
  for (const w of selectedHard) {
    if (questions.length >= targetItems) break;
    questions.push(buildSingleForWord(w, idx++));
  }

  for (const w of selectedRest) {
    if (questions.length >= targetItems) break;
    questions.push(buildSingleForWord(w, idx++));
  }

  const finalQuestions = shuffle(questions);
  const estimatedSec = estimateExamSeconds(finalQuestions);

  return {
    kind,
    questions: finalQuestions,
    hardQuestionCount: selectedHard.length,
    maintenanceQuestionCount: selectedRest.length,
    estimatedSec,
    coveredWordCount: coveredIds.size,
  };
}
