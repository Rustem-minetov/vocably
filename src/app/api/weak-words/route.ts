import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DIFFICULTY_WEIGHTS } from "@/lib/difficulty";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const [rows, confusions, spellErrors] = await Promise.all([
    prisma.userWord.findMany({
      where: {
        userId,
        OR: [
          { difficultyScore: { gte: DIFFICULTY_WEIGHTS.weakThreshold } },
          { wrongCount: { gt: 0 } },
        ],
      },
      include: { word: true },
      orderBy: [{ difficultyScore: "desc" }, { wrongCount: "desc" }],
    }),
    prisma.wordConfusion.findMany({
      where: { userId },
      include: {
        confusedWithWord: {
          select: { id: true, english: true, russian: true },
        },
      },
      orderBy: { count: "desc" },
    }),
    prisma.wordSpellingError.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 250,
      select: { wordId: true, typed: true, createdAt: true },
    }),
  ]);

  const topConfusionMap = new Map<
    string,
    { id: string; english: string; russian: string; count: number }
  >();
  for (const c of confusions) {
    if (!topConfusionMap.has(c.wordId)) {
      topConfusionMap.set(c.wordId, {
        id: c.confusedWithWord.id,
        english: c.confusedWithWord.english,
        russian: c.confusedWithWord.russian,
        count: c.count,
      });
    }
  }

  const spellErrMap = new Map<string, string[]>();
  for (const e of spellErrors) {
    const arr = spellErrMap.get(e.wordId) ?? [];
    if (arr.length < 3 && !arr.includes(e.typed)) {
      arr.push(e.typed);
      spellErrMap.set(e.wordId, arr);
    }
  }

  const items = rows.map((r) => ({
    wordId: r.word.id,
    english: r.word.english,
    partOfSpeech: r.word.partOfSpeech,
    russian: r.word.russian,
    definition: r.word.definition,
    status: r.status,
    difficultyScore: r.difficultyScore,
    isWeak: r.difficultyScore >= DIFFICULTY_WEIGHTS.weakThreshold,
    attempts: r.attempts,
    correctCount: r.correctCount,
    wrongCount: r.wrongCount,
    spellingFailCount: r.spellingFailCount,
    avgResponseMs: r.avgResponseMs,
    lastErrorAt: r.lastErrorAt?.toISOString() ?? null,
    confusedWith: topConfusionMap.get(r.word.id) ?? null,
    spellingErrors: spellErrMap.get(r.word.id) ?? [],
  }));

  return NextResponse.json({
    weakCount: items.filter((i) => i.isWeak).length,
    items,
  });
}
