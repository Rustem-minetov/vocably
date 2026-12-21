import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ExamRunnerClient } from "@/components/exam/ExamRunnerClient";

export const dynamic = "force-dynamic";

export default async function ExamSessionPage(context: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { id } = await context.params;
  return <ExamRunnerClient examId={id} />;
}
