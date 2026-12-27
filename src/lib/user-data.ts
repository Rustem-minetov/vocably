import { prisma } from "@/lib/prisma";
import { SEED_WORDS } from "@/data/seed-words";
import type { PracticeWord } from "@/lib/modes/types";
import type { LearningStatus } from "@/lib/srs";
import type { PartOfSpeech } from "@/data/seed-words";
import { ensureUserDefaultFolders } from "@/lib/folders";

/**
 * Ensures the seed catalog exists in DB, and returns the seed Word ids.
 */
export async function ensureSeedWordsExist() {
  const count = await prisma.word.count({ where: { isSeed: true } });
  if (count > 0) return;

  await prisma.word.createMany({
    data: SEED_WORDS.map((w) => ({
      english: w.english,
      partOfSpeech: w.partOfSpeech,
      definition: w.definition,
      russian: w.russian,
      example: w.example,
      ipa: w.ipa,
      isSeed: true,
    })),
  });
}

/**
 * Assigns starter seed words to a user's personal list if they have no words yet.
 */
export async function ensureUserStarterWords(userId: string) {
  const existingCount = await prisma.userWord.count({ where: { userId } });
  if (existingCount > 0) return;

  await ensureSeedWordsExist();

  const seedWords = await prisma.word.findMany({
    where: { isSeed: true },
    select: { id: true },
  });

  if (seedWords.length === 0) return;

  const now = new Date();
  await prisma.userWord.createMany({
    data: seedWords.map((w) => ({
      userId,
      wordId: w.id,
      status: "new",
      dueAt: now,
    })),
    skipDuplicates: true,
  });

  await ensureUserDefaultFolders(userId, 10);
}

/**
 * Fetches a user's complete word list enriched with folder info, difficulty score, confusion pairs,
 * and recent spelling errors for exercises, weak-word views, and exams.
 */
export async function getUserPracticeWords(userId: string): Promise<PracticeWord[]> {
  await ensureUserStarterWords(userId);
  await ensureUserDefaultFolders(userId, 10);

  const [rows, confusions, spellingErrors] = await Promise.all([
    prisma.userWord.findMany({
      where: { userId },
      include: {
        word: true,
        folder: { select: { id: true, name: true } },
      },
      orderBy: [{ difficultyScore: "desc" }, { dueAt: "asc" }],
    }),
    prisma.wordConfusion.findMany({
      where: { userId },
      include: { confusedWithWord: { select: { id: true, english: true } } },
      orderBy: { count: "desc" },
    }),
    prisma.wordSpellingError.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 400,
      select: { wordId: true, typed: true },
    }),
  ]);

  const confusionMap = new Map<
    string,
    { ids: string[]; topEnglish: string | null }
  >();
  for (const c of confusions) {
    const entry = confusionMap.get(c.wordId) ?? { ids: [], topEnglish: null };
    entry.ids.push(c.confusedWithWordId);
    if (!entry.topEnglish) entry.topEnglish = c.confusedWithWord.english;
    confusionMap.set(c.wordId, entry);
  }

  const lastSpellErrMap = new Map<string, string>();
  for (const err of spellingErrors) {
    if (!lastSpellErrMap.has(err.wordId)) {
      lastSpellErrMap.set(err.wordId, err.typed);
    }
  }

  return rows.map((row) => {
    const conf = confusionMap.get(row.word.id);
    return {
      id: row.word.id,
      userWordId: row.id,
      folderId: row.folderId,
      folderName: row.folder?.name ?? null,
      english: row.word.english,
      partOfSpeech: (row.word.partOfSpeech as PartOfSpeech) || "noun",
      definition: row.word.definition,
      russian: row.word.russian,
      example: row.word.example,
      ipa: row.word.ipa,
      status: (row.status as LearningStatus) || "new",
      repetitions: row.repetitions,
      intervalDays: row.intervalDays,
      easeFactor: row.easeFactor,
      dueAt: row.dueAt.toISOString(),
      attempts: row.attempts,
      correctCount: row.correctCount,
      wrongCount: row.wrongCount,
      spellingFailCount: row.spellingFailCount,
      avgResponseMs: row.avgResponseMs,
      difficultyScore: row.difficultyScore,
      confusedWithWordIds: conf?.ids ?? [],
      topConfusedEnglish: conf?.topEnglish ?? null,
      lastSpellingError: lastSpellErrMap.get(row.word.id) ?? null,
    };
  });
}

/**
 * Returns guest starter words from the local seed catalog (zero DB required for guests).
 */
export function getGuestPracticeWords(): PracticeWord[] {
  const now = new Date().toISOString();
  return SEED_WORDS.slice(0, 60).map((w, idx) => ({
    id: `guest-${idx}-${w.english}`,
    english: w.english,
    partOfSpeech: w.partOfSpeech,
    definition: w.definition,
    russian: w.russian,
    example: w.example,
    ipa: w.ipa,
    status: "new",
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    dueAt: now,
    attempts: 0,
    correctCount: 0,
    wrongCount: 0,
    spellingFailCount: 0,
    avgResponseMs: 0,
    difficultyScore: 0,
    confusedWithWordIds: [],
  }));
}
