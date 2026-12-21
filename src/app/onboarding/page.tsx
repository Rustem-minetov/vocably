import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OnboardingClient } from "@/components/onboarding/OnboardingClient";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, onboardingCompletedAt: true },
  });

  if (!user) {
    redirect("/login");
  }

  if (user.onboardingCompletedAt) {
    redirect("/dashboard");
  }

  return <OnboardingClient name={user.name || ""} />;
}
