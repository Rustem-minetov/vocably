import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { SpellingSprintClient } from "@/components/games/SpellingSprintClient";

export const dynamic = "force-dynamic";

export default async function SpellingSprintPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  return <SpellingSprintClient />;
}
