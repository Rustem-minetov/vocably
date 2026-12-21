"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Flame, RotateCcw } from "lucide-react";
import {
  loadLastSummaryFromStorage,
  useSessionStore,
  type CompletedSessionSummary,
} from "@/store/useSessionStore";
import { MODE_MAP } from "@/lib/modes/registry";
import { PageTransition } from "@/components/PageTransition";

export function ResultsClient() {
  const storeSummary = useSessionStore((s) => s.lastSummary);
  const [summary, setSummary] = useState<CompletedSessionSummary | null>(
    storeSummary
  );

  useEffect(() => {
    if (!storeSummary) {
      setSummary(loadLastSummaryFromStorage());
    } else {
      setSummary(storeSummary);
    }
  }, [storeSummary]);

  if (!summary) {
    return (
      <div className="mx-auto flex max-w-[600px] flex-col items-center px-8 py-28 text-center">
        <h1 className="font-serif text-[34px] font-medium text-text">
          No recent session
        </h1>
        <p className="mt-2 text-[15px] text-text-muted">
          Finish a practice round to see your accuracy and words to review.
        </p>
        <Link
          href="/dashboard"
          className="mt-7 inline-flex h-11 items-center gap-2 rounded-[10px] bg-accent px-5 text-[14px] font-medium text-accent-fg hover:opacity-90"
        >
          <span>Go to dashboard</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const accuracy = Math.round(
    ((summary.correctCount + summary.almostCount * 0.5) /
      Math.max(1, summary.totalItems)) *
      100
  );

  const toReview = summary.results.filter((r) => r.outcome !== "correct");
  // Deduplicate by wordId
  const uniqueToReview = Array.from(
    new Map(toReview.map((item) => [item.wordId, item])).values()
  );

  const modeLabel = MODE_MAP.get(summary.mode)?.label ?? "Practice";
  const minutes = Math.floor(summary.durationSec / 60);
  const seconds = summary.durationSec % 60;

  return (
    <PageTransition className="mx-auto w-full max-w-[720px] px-8 py-14">
      <div className="text-center">
        <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
          {modeLabel} · Complete
        </p>
        <h1 className="mt-2 font-serif text-[48px] font-medium leading-none tracking-[-0.025em] tabular-nums text-text">
          {accuracy}% accuracy
        </h1>
        <p className="mt-3 text-[15px] text-text-muted">
          {summary.correctCount} exact · {summary.almostCount} almost ·{" "}
          {summary.wrongCount} missed ·{" "}
          {minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`}
        </p>
      </div>

      {/* Streak & summary row */}
      <div className="mt-10 grid grid-cols-3 gap-4">
        <div className="rounded-[12px] border border-border bg-surface-elevated p-5 text-center">
          <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            Items
          </span>
          <p className="mt-1.5 font-serif text-[30px] font-medium tabular-nums text-text">
            {summary.totalItems}
          </p>
        </div>

        <div className="rounded-[12px] border border-border bg-surface-elevated p-5 text-center">
          <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            To review
          </span>
          <p className="mt-1.5 font-serif text-[30px] font-medium tabular-nums text-text">
            {uniqueToReview.length}
          </p>
        </div>

        <div className="rounded-[12px] border border-border bg-surface-elevated p-5 text-center">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            <Flame className="h-3 w-3" /> Streak
          </span>
          <p className="mt-1.5 font-serif text-[30px] font-medium tabular-nums text-text">
            {summary.isGuest ? "—" : summary.streakCurrent ?? 1}
          </p>
        </div>
      </div>

      {/* Guest signup prompt */}
      {summary.isGuest && (
        <div className="mt-8 flex items-center justify-between gap-6 rounded-[12px] border border-border-strong bg-surface p-6">
          <div>
            <h2 className="font-serif text-[22px] font-medium text-text">
              Save your progress
            </h2>
            <p className="mt-1 text-[14px] text-text-muted">
              Sign up free to keep your word list, spaced-repetition intervals,
              and daily streak.
            </p>
          </div>
          <Link
            href="/signup"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[10px] bg-accent px-5 text-[14px] font-medium text-accent-fg hover:opacity-90"
          >
            <span>Sign up free</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Words to review */}
      {uniqueToReview.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            Words to review
          </h2>
          <div className="overflow-hidden rounded-[12px] border border-border bg-surface-elevated">
            {uniqueToReview.map((item, idx) => (
              <div
                key={item.wordId}
                className={`flex items-baseline justify-between gap-6 px-5 py-4 ${
                  idx > 0 ? "border-t border-border" : ""
                }`}
              >
                <div>
                  <span className="font-serif text-[20px] font-medium text-text">
                    {item.english}
                  </span>
                  <span className="ml-3 text-[14px] text-text-muted">
                    {item.russian}
                  </span>
                  <p className="mt-0.5 text-[13px] text-text-subtle">
                    {item.definition}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em] ${
                    item.outcome === "almost"
                      ? "border-almost-border bg-almost-bg text-almost"
                      : "border-incorrect-border bg-incorrect-bg text-incorrect"
                  }`}
                >
                  {item.outcome === "almost" ? "Almost" : "Missed"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-10 flex items-center justify-center gap-3">
        {!summary.isGuest && (
          <Link
            href={`/practice?mode=${summary.mode}`}
            className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-accent px-6 text-[14px] font-medium text-accent-fg hover:opacity-90"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Practice again</span>
          </Link>
        )}
        <Link
          href={summary.isGuest ? "/" : "/dashboard"}
          className="inline-flex h-11 items-center rounded-[10px] border border-border-strong bg-surface-elevated px-5 text-[14px] font-medium text-text hover:bg-surface"
        >
          {summary.isGuest ? "Back home" : "Back to dashboard"}
        </Link>
      </div>
    </PageTransition>
  );
}
