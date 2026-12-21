import { Suspense } from "react";
import { PracticeSessionClient } from "@/components/practice/PracticeSessionClient";

export const dynamic = "force-dynamic";

export default function PracticePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-bg">
          <div className="h-[2px] w-40 bg-border" />
        </div>
      }
    >
      <PracticeSessionClient />
    </Suspense>
  );
}
