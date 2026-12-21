import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { TopNav } from "@/components/TopNav";
import { ExamResultsClient } from "@/components/exam/ExamResultsClient";

export const dynamic = "force-dynamic";

export default async function ExamResultsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />
      <main className="flex-1">
        <Suspense fallback={null}>
          <ExamResultsClient />
        </Suspense>
      </main>
    </div>
  );
}
