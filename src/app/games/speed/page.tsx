import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { SpeedTypingClient } from "@/components/games/SpeedTypingClient";

export const dynamic = "force-dynamic";

export default async function SpeedTypingPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  return <SpeedTypingClient />;
}
