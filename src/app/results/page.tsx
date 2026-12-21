import { TopNav } from "@/components/TopNav";
import { ResultsClient } from "@/components/results/ResultsClient";

export default function ResultsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />
      <main className="flex-1">
        <ResultsClient />
      </main>
    </div>
  );
}
