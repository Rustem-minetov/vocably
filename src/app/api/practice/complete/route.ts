import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { computeUpdatedStreak } from "@/lib/srs";
import { completeSessionSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = completeSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const userId = session.user.id;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      streakCurrent: true,
      streakLongest: true,
      lastPracticeDate: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const streak = computeUpdatedStreak(
    user.streakCurrent,
    user.streakLongest,
    user.lastPracticeDate,
    new Date()
  );

  const [, updatedUser] = await prisma.$transaction([
    prisma.practiceSession.create({
      data: {
        userId,
        mode: parsed.data.mode,
        totalItems: parsed.data.totalItems,
        correctCount: parsed.data.correctCount,
        almostCount: parsed.data.almostCount,
        wrongCount: parsed.data.wrongCount,
        durationSec: parsed.data.durationSec,
      },
    }),
    prisma.user.update({
      where: { id: userId },
      data: {
        streakCurrent: streak.streakCurrent,
        streakLongest: streak.streakLongest,
        lastPracticeDate: streak.lastPracticeDate,
      },
      select: {
        streakCurrent: true,
        streakLongest: true,
      },
    }),
  ]);

  return NextResponse.json(updatedUser);
}
