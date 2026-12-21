import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { TopNav } from "@/components/TopNav";
import { ExamHubClient } from "@/components/exam/ExamHubClient";

export const dynamic = "force-dynamic";

export default async function ExamPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />
      <main className="flex-1">
        <ExamHubClient />
      </main>
    </div>
  );
}
