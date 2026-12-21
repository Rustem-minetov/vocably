"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";

interface StillWeakItem {
  wordId: string;
  english: string;
  russian: string;
  definition: string;
  difficultyScore: number;
  confusedWith: { english: string; russian: string } | null;
  lastSpellingError: string | null;
}

interface AttemptSummary {
  id: string;
  kind: string;
  totalItems: number;
  elapsedSec: number;
  scorePercent: number | null;
  masteredPct: number | null;
}

export function ExamResultsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const [attempt, setAttempt] = useState<AttemptSummary | null>(null);
  const [stillWeak, setStillWeak] = useState<StillWeakItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingBatch, setCreatingBatch] = useState(false);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    fetch(`/api/exam/${id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setAttempt(data.attempt ?? null);
        setStillWeak(data.stillWeak ?? []);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleTurnIntoBatch = async () => {
    if (stillWeak.length === 0) return;
    setCreatingBatch(true);
    try {
      await fetch("/api/weak-words/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wordIds: stillWeak.map((w) => w.wordId) }),
      });
      router.push("/practice?mode=weak");
    } finally {
      setCreatingBatch(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-28 text-[14px] text-text-subtle">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading results…
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="mx-auto max-w-[560px] px-8 py-28 text-center">
        <h1 className="font-serif text-[32px] font-medium text-text">
          Exam result not found
        </h1>
        <Link
          href="/exam"
          className="mt-6 inline-flex h-10 items-center rounded-[10px] border border-border-strong bg-surface-elevated px-5 text-[14px] font-medium text-text hover:bg-surface"
        >
          Back to exams
        </Link>
      </div>
    );
  }

  const mins = Math.floor(attempt.elapsedSec / 60);
  const secs = attempt.elapsedSec % 60;

  return (
    <PageTransition className="mx-auto w-full max-w-[780px] px-8 py-14">
      <div className="text-center">
        <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
          {attempt.kind === "final" ? "Final exam" : "Mock exam"} · Complete
        </p>
        <h1 className="mt-2 font-serif text-[50px] font-medium leading-none tracking-[-0.025em] tabular-nums text-text">
          {attempt.scorePercent ?? 0}% score
        </h1>
        <p className="mt-3 text-[15px] text-text-muted tabular-nums">
          {attempt.totalItems} items · {mins > 0 ? `${mins}m ${secs}s` : `${secs}s`}
        </p>
      </div>

      <div className="mt-10 grid grid-cols-3 gap-4">
        <div className="rounded-[12px] border border-border bg-surface-elevated p-5 text-center">
          <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            Mastered
          </span>
          <p className="mt-1.5 font-serif text-[30px] font-medium tabular-nums text-correct">
            {attempt.masteredPct ?? 0}%
          </p>
        </div>

        <div className="rounded-[12px] border border-border bg-surface-elevated p-5 text-center">
          <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            Still weak
          </span>
          <p className="mt-1.5 font-serif text-[30px] font-medium tabular-nums text-text">
            {stillWeak.length}
          </p>
        </div>

        <div className="rounded-[12px] border border-border bg-surface-elevated p-5 text-center">
          <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            Score
          </span>
          <p className="mt-1.5 font-serif text-[30px] font-medium tabular-nums text-text">
            {attempt.scorePercent ?? 0}%
          </p>
        </div>
      </div>

      {stillWeak.length > 0 && (
        <section className="mt-10">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
              Still weak words
            </h2>
            <button
              type="button"
              disabled={creatingBatch}
              onClick={handleTurnIntoBatch}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-accent px-4 text-[13px] font-medium text-accent-fg hover:opacity-90 disabled:opacity-60"
            >
              {creatingBatch && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Turn into review batch</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-hidden rounded-[12px] border border-border bg-surface-elevated">
            {stillWeak.map((item, idx) => (
              <div
                key={item.wordId}
                className={`grid grid-cols-[1fr_200px_80px] items-center gap-4 px-5 py-4 ${
                  idx > 0 ? "border-t border-border" : ""
                }`}
              >
                <div>
                  <span className="font-serif text-[19px] font-medium text-text">
                    {item.english}
                  </span>
                  <span className="ml-2.5 text-[14px] text-text-muted">
                    {item.russian}
                  </span>
                  {item.lastSpellingError && (
                    <p className="mt-0.5 text-[12px] text-text-subtle">
                      Last typo:{" "}
                      <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-incorrect">
                        {item.lastSpellingError}
                      </code>
                    </p>
                  )}
                </div>

                <div className="text-[13px]">
                  {item.confusedWith ? (
                    <>
                      <span className="text-[11px] uppercase tracking-[0.06em] text-text-subtle">
                        Confused with{" "}
                      </span>
                      <p className="font-serif text-[16px] text-text">
                        {item.confusedWith.english}
                      </p>
                    </>
                  ) : (
                    <span className="text-text-subtle">—</span>
                  )}
                </div>

                <div className="text-right font-mono text-[13px] tabular-nums text-text-muted">
                  {Math.round(item.difficultyScore)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-10 flex items-center justify-center gap-3">
        <Link
          href="/exam"
          className="inline-flex h-11 items-center rounded-[10px] border border-border-strong bg-surface-elevated px-5 text-[14px] font-medium text-text hover:bg-surface"
        >
          Back to exams
        </Link>
        <Link
          href="/dashboard"
          className="inline-flex h-11 items-center rounded-[10px] px-5 text-[14px] font-medium text-text-muted hover:text-text"
        >
          Dashboard
        </Link>
      </div>
    </PageTransition>
  );
}
