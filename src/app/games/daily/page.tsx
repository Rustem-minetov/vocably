import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DailyChallengeClient } from "@/components/games/DailyChallengeClient";

export const dynamic = "force-dynamic";

export default async function DailyChallengePage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  return <DailyChallengeClient />;
}
