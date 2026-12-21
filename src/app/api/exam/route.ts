import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserPracticeWords } from "@/lib/user-data";
import { buildExamPlan } from "@/lib/modes/registry";
import { examCreateSchema } from "@/lib/validators";
import { DIFFICULTY_WEIGHTS } from "@/lib/difficulty";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const [user, words, activeAttempt, recentAttempts] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { goalWordCount: true, goalDeadline: true },
    }),
    getUserPracticeWords(userId),
    prisma.examAttempt.findFirst({
      where: { userId, status: { in: ["in_progress", "paused"] } },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        kind: true,
        status: true,
        totalItems: true,
        currentIndex: true,
        estimatedSec: true,
        elapsedSec: true,
        startedAt: true,
        pausedAt: true,
      },
    }),
    prisma.examAttempt.findMany({
      where: { userId, status: "completed" },
      orderBy: { completedAt: "desc" },
      take: 5,
      select: {
        id: true,
        kind: true,
        totalItems: true,
        scorePercent: true,
        masteredPct: true,
        completedAt: true,
      },
    }),
  ]);

  const hasGoal = Boolean(user?.goalWordCount && user?.goalDeadline);
  const learnedCount = words.filter((w) => w.status !== "new").length;
  const weakCount = words.filter(
    (w) => (w.difficultyScore ?? 0) >= DIFFICULTY_WEIGHTS.weakThreshold
  ).length;

  const finalPlan = hasGoal
    ? buildExamPlan(words, "final", user?.goalWordCount ?? null)
    : null;
  const mockPlan = hasGoal
    ? buildExamPlan(words, "mock", user?.goalWordCount ?? null)
    : null;

  return NextResponse.json({
    hasGoal,
    goalWordCount: user?.goalWordCount ?? null,
    goalDeadline: user?.goalDeadline?.toISOString() ?? null,
    learnedCount,
    weakCount,
    totalWords: words.length,
    estimates: hasGoal
      ? {
          final: {
            items: finalPlan!.questions.length,
            estimatedSec: finalPlan!.estimatedSec,
            hardCount: finalPlan!.hardQuestionCount,
            maintenanceCount: finalPlan!.maintenanceQuestionCount,
          },
          mock: {
            items: mockPlan!.questions.length,
            estimatedSec: mockPlan!.estimatedSec,
            hardCount: mockPlan!.hardQuestionCount,
            maintenanceCount: mockPlan!.maintenanceQuestionCount,
          },
        }
      : null,
    activeAttempt,
    recentAttempts,
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { goalWordCount: true, goalDeadline: true },
  });

  if (!user?.goalWordCount || !user?.goalDeadline) {
    return NextResponse.json(
      { error: "Please set a learning goal before starting an exam." },
      { status: 400 }
    );
  }

  const body = await req.json();
  const parsed = examCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid exam kind" }, { status: 400 });
  }

  const words = await getUserPracticeWords(userId);
  const plan = buildExamPlan(words, parsed.data.kind, user.goalWordCount);

  if (plan.questions.length === 0) {
    return NextResponse.json(
      { error: "Add words before starting an exam." },
      { status: 400 }
    );
  }

  // Mark any previously open attempt as paused so user always resumes latest clearly
  await prisma.examAttempt.updateMany({
    where: { userId, status: "in_progress" },
    data: { status: "paused", pausedAt: new Date() },
  });

  const attempt = await prisma.examAttempt.create({
    data: {
      userId,
      kind: parsed.data.kind,
      status: "in_progress",
      totalItems: plan.questions.length,
      currentIndex: 0,
      estimatedSec: plan.estimatedSec,
      elapsedSec: 0,
      questions: JSON.parse(JSON.stringify(plan.questions)),
      answers: [],
    },
    select: {
      id: true,
      kind: true,
      totalItems: true,
      estimatedSec: true,
    },
  });

  return NextResponse.json({ attempt }, { status: 201 });
}
