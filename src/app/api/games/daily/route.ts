import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getDailyChallengeWords,
  getDailyDateKey,
  getPreviousDateKey,
} from "@/lib/games/engine";
import { recordWordReview } from "@/lib/review-service";
import { dailySubmitSchema } from "@/lib/validators";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const dateKey = getDailyDateKey();
  const [user, existingAttempt, history] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        dailyGameStreakCurrent: true,
        dailyGameStreakLongest: true,
        soundEnabled: true,
      },
    }),
    prisma.dailyChallengeAttempt.findUnique({
      where: { userId_dateKey: { userId, dateKey } },
    }),
    prisma.dailyChallengeAttempt.findMany({
      where: { userId },
      orderBy: { dateKey: "desc" },
      take: 7,
      select: { dateKey: true, score: true, totalItems: true, pattern: true },
    }),
  ]);

  return NextResponse.json({
    dateKey,
    streakCurrent: user?.dailyGameStreakCurrent ?? 0,
    streakLongest: user?.dailyGameStreakLongest ?? 0,
    soundEnabled: user?.soundEnabled ?? false,
    completedToday: Boolean(existingAttempt),
    attempt: existingAttempt,
    words: existingAttempt ? [] : getDailyChallengeWords(dateKey),
    history,
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const body = await req.json();
  const parsed = dailySubmitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid daily submission" },
      { status: 400 }
    );
  }

  const todayKey = getDailyDateKey();
  const { dateKey, durationSec, results } = parsed.data;
  if (dateKey !== todayKey) {
    return NextResponse.json(
      { error: "Daily challenge date mismatch. Please refresh." },
      { status: 409 }
    );
  }

  const already = await prisma.dailyChallengeAttempt.findUnique({
    where: { userId_dateKey: { userId, dateKey: todayKey } },
  });
  if (already) {
    return NextResponse.json(
      { error: "You have already completed today's challenge.", attempt: already },
      { status: 409 }
    );
  }

  // Re-verify against deterministic server word list so scores cannot drift
  const canonicalWords = getDailyChallengeWords(todayKey);
  const patternChars: string[] = [];
  let score = 0;

  // Map seed words present in user's list so mistakes feed weak-word tracking
  const userSeedWords = await prisma.userWord.findMany({
    where: {
      userId,
      word: {
        isSeed: true,
        english: { in: canonicalWords.map((w) => w.english) },
      },
    },
    select: { wordId: true, word: { select: { english: true } } },
  });
  const seedIdByEnglish = new Map(
    userSeedWords.map((uw) => [uw.word.english.toLowerCase(), uw.wordId])
  );

  for (let i = 0; i < canonicalWords.length; i++) {
    const target = canonicalWords[i];
    const submitted = results[i];
    const isCorrect =
      Boolean(submitted) &&
      submitted.typed.trim().toLowerCase() === target.english.toLowerCase();

    if (isCorrect) {
      score++;
      patternChars.push("1");
    } else {
      patternChars.push("0");
    }

    const mappedWordId = seedIdByEnglish.get(target.english.toLowerCase());
    if (mappedWordId) {
      await recordWordReview({
        userId,
        wordId: mappedWordId,
        outcome: isCorrect ? "correct" : "wrong",
        exerciseKind: "spelling",
        responseMs: submitted?.responseMs,
        typedSpelling: !isCorrect ? submitted?.typed : undefined,
        preserveScheduleOnCorrect: true,
      }).catch(() => undefined);
    }
  }

  const pattern = patternChars.join("");
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      dailyGameStreakCurrent: true,
      dailyGameStreakLongest: true,
      dailyGameLastDate: true,
    },
  });

  const yesterdayKey = getPreviousDateKey(todayKey);
  const nextStreak =
    user?.dailyGameLastDate === yesterdayKey
      ? (user.dailyGameStreakCurrent ?? 0) + 1
      : user?.dailyGameLastDate === todayKey
      ? Math.max(1, user.dailyGameStreakCurrent ?? 1)
      : 1;
  const nextLongest = Math.max(user?.dailyGameStreakLongest ?? 0, nextStreak);

  const [attempt] = await prisma.$transaction([
    prisma.dailyChallengeAttempt.create({
      data: {
        userId,
        dateKey: todayKey,
        score,
        totalItems: canonicalWords.length,
        durationSec,
        pattern,
        results: JSON.parse(JSON.stringify(results)),
      },
    }),
    prisma.user.update({
      where: { id: userId },
      data: {
        dailyGameStreakCurrent: nextStreak,
        dailyGameStreakLongest: nextLongest,
        dailyGameLastDate: todayKey,
      },
    }),
  ]);

  return NextResponse.json(
    {
      attempt,
      streakCurrent: nextStreak,
      streakLongest: nextLongest,
    },
    { status: 201 }
  );
}
