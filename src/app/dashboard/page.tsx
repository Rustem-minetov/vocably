import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ensureUserStarterWords } from "@/lib/user-data";
import { DIFFICULTY_WEIGHTS } from "@/lib/difficulty";
import { computeDailyTarget } from "@/lib/onboarding";
import { getUserGamePersonalBests } from "@/lib/games/stats";
import { TopNav } from "@/components/TopNav";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const userId = session.user.id;
  await ensureUserStarterWords(userId);

  const now = new Date();
  const [user, statusCounts, dueCount, weakCount, pausedExam, gameBests] =
    await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        streakCurrent: true,
        streakLongest: true,
        sessionLength: true,
        onboardingCompletedAt: true,
        goalWordCount: true,
        goalDeadline: true,
      },
    }),
    prisma.userWord.groupBy({
      by: ["status"],
      where: { userId },
      _count: { _all: true },
    }),
    prisma.userWord.count({
      where: {
        userId,
        status: { not: "new" },
        dueAt: { lte: now },
      },
    }),
    prisma.userWord.count({
      where: {
        userId,
        difficultyScore: { gte: DIFFICULTY_WEIGHTS.weakThreshold },
      },
    }),
    prisma.examAttempt.findFirst({
      where: { userId, status: { in: ["in_progress", "paused"] } },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        kind: true,
        currentIndex: true,
        totalItems: true,
      },
    }),
    getUserGamePersonalBests(userId),
  ]);

  if (!user) {
    redirect("/login");
  }

  // First-time registered users see onboarding once (never for guests)
  if (!user.onboardingCompletedAt) {
    redirect("/onboarding");
  }

  let fresh = 0;
  let learning = 0;
  let known = 0;
  let total = 0;
  for (const row of statusCounts) {
    total += row._count._all;
    if (row.status === "new") fresh = row._count._all;
    if (row.status === "learning") learning = row._count._all;
    if (row.status === "known") known = row._count._all;
  }

  const learnedCount = learning + known;
  const goal =
    user.goalWordCount && user.goalDeadline
      ? {
          wordCount: user.goalWordCount,
          deadlineIso: user.goalDeadline.toISOString(),
          learnedCount,
          dailyTarget: computeDailyTarget(
            user.goalWordCount,
            user.goalDeadline,
            learnedCount,
            now
          ),
        }
      : null;

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />
      <main className="flex-1">
        <DashboardClient
          name={user.name || "Learner"}
          streakCurrent={user.streakCurrent}
          streakLongest={user.streakLongest}
          sessionLength={user.sessionLength}
          stats={{
            due: dueCount,
            fresh,
            learning,
            known,
            total,
            weak: weakCount,
          }}
          goal={goal}
          pausedExam={pausedExam}
          gameBests={{
            sprintScore:
              gameBests.sprint["60"]?.score ??
              gameBests.sprint["30"]?.score ??
              gameBests.sprint["90"]?.score ??
              null,
            speedWpm:
              gameBests.speed["time_60"]?.wpm ??
              gameBests.speed["words_25"]?.wpm ??
              gameBests.speed["words_50"]?.wpm ??
              null,
            dailyStreak: gameBests.daily.streakCurrent,
            dailyDoneToday: gameBests.daily.completedToday,
          }}
        />
      </main>
    </div>
  );
}
