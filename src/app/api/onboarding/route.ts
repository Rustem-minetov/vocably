import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { onboardingSubmitSchema } from "@/lib/validators";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      onboardingCompletedAt: true,
      surveySkipped: true,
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

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = onboardingSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid onboarding data" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const deadlineDate =
    !data.decideLater && data.goalDeadline ? new Date(data.goalDeadline) : null;
  const validDeadline =
    deadlineDate && !Number.isNaN(deadlineDate.getTime()) ? deadlineDate : null;

  const user = await prisma.user.update({
    where: { id: session.user.id },
    data: {
      onboardingCompletedAt: new Date(),
      surveySkipped: data.skipped,
      surveyReason: data.skipped ? null : data.surveyReason ?? null,
      surveyRole: data.skipped ? null : data.surveyRole ?? null,
      surveyLevel: data.skipped ? null : data.surveyLevel ?? null,
      surveyDailyMinutes: data.skipped ? null : data.surveyDailyMinutes ?? null,
      goalWordCount: data.decideLater ? null : data.goalWordCount ?? null,
      goalDeadline: data.decideLater ? null : validDeadline,
    },
    select: {
      onboardingCompletedAt: true,
      goalWordCount: true,
      goalDeadline: true,
      surveySkipped: true,
    },
  });

  return NextResponse.json({ user });
}
