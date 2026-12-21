import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TopNav } from "@/components/TopNav";
import { SettingsClient } from "@/components/settings/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      name: true,
      email: true,
      sessionLength: true,
      sprintPromptMode: true,
      soundEnabled: true,
      streakLongest: true,
      goalWordCount: true,
      goalDeadline: true,
      surveyReason: true,
      surveyRole: true,
      surveyLevel: true,
      surveyDailyMinutes: true,
    },
  });

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />
      <main className="flex-1">
        <SettingsClient
          initialName={user.name || ""}
          email={user.email}
          initialSessionLength={user.sessionLength}
          initialSprintPromptMode={user.sprintPromptMode}
          initialSoundEnabled={user.soundEnabled}
          streakLongest={user.streakLongest}
          initialGoalWordCount={user.goalWordCount}
          initialGoalDeadline={user.goalDeadline?.toISOString() ?? null}
          initialSurveyReason={user.surveyReason}
          initialSurveyRole={user.surveyRole}
          initialSurveyLevel={user.surveyLevel}
          initialSurveyDailyMinutes={user.surveyDailyMinutes}
        />
      </main>
    </div>
  );
}
