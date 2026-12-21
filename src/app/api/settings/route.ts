import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { settingsSchema } from "@/lib/validators";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      theme: true,
      sessionLength: true,
      sprintPromptMode: true,
      soundEnabled: true,
      streakCurrent: true,
      streakLongest: true,
      lastPracticeDate: true,
      surveyReason: true,
      surveyRole: true,
      surveyLevel: true,
      surveyDailyMinutes: true,
      goalWordCount: true,
      goalDeadline: true,
      createdAt: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = settingsSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid settings" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  let parsedDeadline: Date | null | undefined;
  if (d.goalDeadline !== undefined) {
    if (d.goalDeadline === null || d.goalDeadline === "") {
      parsedDeadline = null;
    } else {
      const candidate = new Date(d.goalDeadline);
      parsedDeadline = Number.isNaN(candidate.getTime()) ? null : candidate;
    }
  }

  const user = await prisma.user.update({
    where: { id: session.user.id },
    data: {
      ...(d.name !== undefined ? { name: d.name } : {}),
      ...(d.theme !== undefined ? { theme: d.theme } : {}),
      ...(d.sessionLength !== undefined ? { sessionLength: d.sessionLength } : {}),
      ...(d.sprintPromptMode !== undefined
        ? { sprintPromptMode: d.sprintPromptMode }
        : {}),
      ...(d.soundEnabled !== undefined ? { soundEnabled: d.soundEnabled } : {}),
      ...(d.surveyReason !== undefined ? { surveyReason: d.surveyReason } : {}),
      ...(d.surveyRole !== undefined ? { surveyRole: d.surveyRole } : {}),
      ...(d.surveyLevel !== undefined ? { surveyLevel: d.surveyLevel } : {}),
      ...(d.surveyDailyMinutes !== undefined
        ? { surveyDailyMinutes: d.surveyDailyMinutes }
        : {}),
      ...(d.goalWordCount !== undefined ? { goalWordCount: d.goalWordCount } : {}),
      ...(parsedDeadline !== undefined ? { goalDeadline: parsedDeadline } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      theme: true,
      sessionLength: true,
      sprintPromptMode: true,
      soundEnabled: true,
      streakCurrent: true,
      streakLongest: true,
      surveyReason: true,
      surveyRole: true,
      surveyLevel: true,
      surveyDailyMinutes: true,
      goalWordCount: true,
      goalDeadline: true,
    },
  });

  return NextResponse.json({ user });
}
