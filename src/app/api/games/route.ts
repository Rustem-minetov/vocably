import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserPracticeWords } from "@/lib/user-data";
import { getUserFoldersSummary } from "@/lib/folders";
import { getUserGamePersonalBests } from "@/lib/games/stats";
import { gameResultSchema } from "@/lib/validators";
import { DIFFICULTY_WEIGHTS } from "@/lib/difficulty";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const [bests, words, { folders }, user, recentHistory] = await Promise.all([
    getUserGamePersonalBests(userId),
    getUserPracticeWords(userId),
    getUserFoldersSummary(userId),
    prisma.user.findUnique({
      where: { id: userId },
      select: { sprintPromptMode: true, soundEnabled: true },
    }),
    prisma.gameResult.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        game: true,
        mode: true,
        score: true,
        wpm: true,
        accuracy: true,
        sourceLabel: true,
        createdAt: true,
      },
    }),
  ]);

  const batches = folders.map((f, index) => ({
    index,
    label: `${f.name} (${f.total})`,
    count: f.total,
    wordIds: words.filter((w) => w.folderId === f.id).map((w) => w.id),
  }));
  const weakCount = words.filter(
    (w) => (w.difficultyScore ?? 0) >= DIFFICULTY_WEIGHTS.weakThreshold
  ).length;

  return NextResponse.json({
    bests,
    batches,
    weakCount,
    totalWords: words.length,
    sprintPromptMode: user?.sprintPromptMode ?? "alternate",
    soundEnabled: user?.soundEnabled ?? false,
    recentHistory,
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = gameResultSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid game result" },
      { status: 400 }
    );
  }

  const userId = session.user.id;
  const prevBests = await getUserGamePersonalBests(userId);
  const d = parsed.data;

  let isNewBest = false;
  let previousBest: { score?: number; wpm: number; accuracy: number } | null = null;

  if (d.game === "sprint" && (d.mode === "30" || d.mode === "60" || d.mode === "90")) {
    previousBest = prevBests.sprint[d.mode];
    isNewBest =
      !previousBest ||
      d.score > (previousBest.score ?? 0) ||
      (d.score === (previousBest.score ?? 0) && d.wpm > previousBest.wpm);
  } else if (
    d.game === "speed" &&
    (d.mode === "time_60" || d.mode === "words_25" || d.mode === "words_50")
  ) {
    previousBest = prevBests.speed[d.mode];
    isNewBest =
      !previousBest ||
      d.wpm > previousBest.wpm ||
      (d.wpm === previousBest.wpm && d.accuracy > previousBest.accuracy);
  }

  const created = await prisma.gameResult.create({
    data: {
      userId,
      game: d.game,
      mode: d.mode,
      sourceLabel: d.sourceLabel,
      score: d.score,
      wpm: d.wpm,
      accuracy: d.accuracy,
      correctCount: d.correctCount,
      wrongCount: d.wrongCount,
      typoCount: d.typoCount,
      durationSec: d.durationSec,
      missedWords: JSON.parse(JSON.stringify(d.missedWords)),
    },
    select: { id: true, wpm: true, score: true, accuracy: true },
  });

  return NextResponse.json(
    {
      result: created,
      isNewBest,
      previousBest,
    },
    { status: 201 }
  );
}
