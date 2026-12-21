import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { examUpdateSchema } from "@/lib/validators";
import type { ExerciseResultPayload } from "@/lib/modes/types";
import { DIFFICULTY_WEIGHTS } from "@/lib/difficulty";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const userId = session.user.id;

  const attempt = await prisma.examAttempt.findFirst({
    where: { id, userId },
  });

  if (!attempt) {
    return NextResponse.json({ error: "Exam not found" }, { status: 404 });
  }

  // If completed, enrich weak word breakdown with confusion counterparts
  let stillWeak: Array<{
    wordId: string;
    english: string;
    russian: string;
    definition: string;
    difficultyScore: number;
    confusedWith: { english: string; russian: string } | null;
    lastSpellingError: string | null;
  }> = [];

  if (attempt.status === "completed") {
    const weakIds = Array.isArray(attempt.weakWordIds)
      ? (attempt.weakWordIds as string[])
      : [];

    if (weakIds.length > 0) {
      const [uwords, confusions, spellErrs] = await Promise.all([
        prisma.userWord.findMany({
          where: { userId, wordId: { in: weakIds } },
          include: { word: true },
          orderBy: { difficultyScore: "desc" },
        }),
        prisma.wordConfusion.findMany({
          where: { userId, wordId: { in: weakIds } },
          include: {
            confusedWithWord: { select: { english: true, russian: true } },
          },
          orderBy: { count: "desc" },
        }),
        prisma.wordSpellingError.findMany({
          where: { userId, wordId: { in: weakIds } },
          orderBy: { createdAt: "desc" },
          select: { wordId: true, typed: true },
        }),
      ]);

      const confMap = new Map<string, { english: string; russian: string }>();
      for (const c of confusions) {
        if (!confMap.has(c.wordId)) {
          confMap.set(c.wordId, {
            english: c.confusedWithWord.english,
            russian: c.confusedWithWord.russian,
          });
        }
      }
      const spellMap = new Map<string, string>();
      for (const s of spellErrs) {
        if (!spellMap.has(s.wordId)) spellMap.set(s.wordId, s.typed);
      }

      stillWeak = uwords.map((uw) => ({
        wordId: uw.wordId,
        english: uw.word.english,
        russian: uw.word.russian,
        definition: uw.word.definition,
        difficultyScore: uw.difficultyScore,
        confusedWith: confMap.get(uw.wordId) ?? null,
        lastSpellingError: spellMap.get(uw.wordId) ?? null,
      }));
    }
  }

  return NextResponse.json({ attempt, stillWeak });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const userId = session.user.id;

  const existing = await prisma.examAttempt.findFirst({
    where: { id, userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Exam not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = examUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const d = parsed.data;
  const answers = (d.answers ?? existing.answers) as ExerciseResultPayload[];

  let scorePercent = existing.scorePercent;
  let masteredPct = existing.masteredPct;
  let weakWordIds: string[] = Array.isArray(existing.weakWordIds)
    ? (existing.weakWordIds as string[])
    : [];
  let completedAt = existing.completedAt;
  let pausedAt = existing.pausedAt;

  if (d.status === "paused") {
    pausedAt = new Date();
  } else if (d.status === "in_progress") {
    pausedAt = null;
  }

  if (d.status === "completed") {
    completedAt = new Date();
    const total = Math.max(1, answers.length);
    const correct = answers.filter((a) => a.outcome === "correct").length;
    const almost = answers.filter((a) => a.outcome === "almost").length;
    scorePercent = Math.round(((correct + almost * 0.5) / total) * 100);

    // Words missed in exam OR still above weakThreshold
    const missedIds = new Set(
      answers.filter((a) => a.outcome !== "correct").map((a) => a.wordId)
    );
    const testedIds = Array.from(new Set(answers.map((a) => a.wordId)));

    const wordStats = testedIds.length
      ? await prisma.userWord.findMany({
          where: { userId, wordId: { in: testedIds } },
          select: { wordId: true, difficultyScore: true },
        })
      : [];

    for (const st of wordStats) {
      if (st.difficultyScore >= DIFFICULTY_WEIGHTS.weakThreshold) {
        missedIds.add(st.wordId);
      }
    }

    weakWordIds = Array.from(missedIds);
    const masteredCount = Math.max(0, testedIds.length - weakWordIds.length);
    masteredPct =
      testedIds.length > 0
        ? Math.round((masteredCount / testedIds.length) * 100)
        : scorePercent;
  }

  const updated = await prisma.examAttempt.update({
    where: { id: existing.id },
    data: {
      ...(d.status ? { status: d.status } : {}),
      ...(d.currentIndex !== undefined ? { currentIndex: d.currentIndex } : {}),
      ...(d.elapsedSec !== undefined ? { elapsedSec: d.elapsedSec } : {}),
      ...(d.answers !== undefined
        ? { answers: JSON.parse(JSON.stringify(d.answers)) }
        : {}),
      scorePercent,
      masteredPct,
      weakWordIds,
      pausedAt,
      completedAt,
    },
    select: {
      id: true,
      status: true,
      currentIndex: true,
      elapsedSec: true,
      scorePercent: true,
      masteredPct: true,
      weakWordIds: true,
      completedAt: true,
    },
  });

  return NextResponse.json({ attempt: updated });
}
