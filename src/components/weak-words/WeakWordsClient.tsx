"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";

interface WeakWordItem {
  wordId: string;
  english: string;
  partOfSpeech: string;
  russian: string;
  definition: string;
  status: string;
  difficultyScore: number;
  isWeak: boolean;
  attempts: number;
  correctCount: number;
  wrongCount: number;
  spellingFailCount: number;
  avgResponseMs: number;
  confusedWith: { id: string; english: string; russian: string; count: number } | null;
  spellingErrors: string[];
}

export function WeakWordsClient() {
  const [items, setItems] = useState<WeakWordItem[]>([]);
  const [weakCount, setWeakCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/weak-words", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setItems(data.items ?? []);
        setWeakCount(data.weakCount ?? 0);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <PageTransition className="mx-auto w-full max-w-[920px] px-8 py-12">
      <div className="mb-4">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-[13px] text-text-subtle hover:text-text"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to dashboard</span>
        </Link>
      </div>

      <div className="flex items-end justify-between gap-6 border-b border-border pb-8">
        <div>
          <h1 className="font-serif text-[40px] font-medium leading-tight tracking-[-0.02em] text-text">
            Weak words
          </h1>
          <p className="mt-1.5 text-[14px] text-text-muted">
            {weakCount} {weakCount === 1 ? "word" : "words"} ranked by recent
            errors, response time, confusions, and spelling misses.
          </p>
        </div>

        <Link
          href="/practice?mode=weak"
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-[10px] bg-accent px-5 text-[14px] font-medium text-accent-fg transition-opacity hover:opacity-90"
        >
          <span>Practice weak words</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-[14px] text-text-subtle">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Analyzing your word history…
        </div>
      ) : items.length === 0 ? (
        <div className="mt-10 rounded-[12px] border border-border bg-surface-elevated p-12 text-center">
          <p className="font-serif text-[24px] font-medium text-text">
            No weak words yet
          </p>
          <p className="mx-auto mt-2 max-w-[420px] text-[14px] text-text-muted">
            As you practice, words you hesitate on, misspell, or confuse with
            another word will show up here automatically.
          </p>
          <Link
            href="/practice?mode=mixed"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-[10px] border border-border-strong bg-bg px-5 text-[14px] font-medium text-text hover:bg-surface"
          >
            <span>Start a session</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="mt-7 overflow-hidden rounded-[12px] border border-border bg-surface-elevated">
          <div className="grid grid-cols-[180px_1fr_200px_110px] items-center gap-4 border-b border-border bg-surface/60 px-5 py-3 text-[11px] font-medium uppercase tracking-[0.09em] text-text-subtle">
            <span>Word</span>
            <span>Mistakes &amp; cues</span>
            <span>Most confused with</span>
            <span className="text-right">Difficulty</span>
          </div>

          {items.map((item, idx) => {
            const score = Math.round(item.difficultyScore);
            const barColor =
              score >= 60
                ? "bg-incorrect"
                : score >= 30
                ? "bg-almost"
                : "bg-correct";

            return (
              <div
                key={item.wordId}
                className={`grid grid-cols-[180px_1fr_200px_110px] items-center gap-4 px-5 py-4 ${
                  idx > 0 ? "border-t border-border" : ""
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate font-serif text-[20px] font-medium text-text">
                    {item.english}
                  </p>
                  <p className="truncate text-[12px] text-text-subtle">
                    {item.russian}
                  </p>
                </div>

                <div className="flex flex-col gap-1 text-[13px] text-text-muted">
                  <span className="tabular-nums">
                    {item.wrongCount} missed · {item.correctCount} correct
                    {item.avgResponseMs > 0
                      ? ` · ${(item.avgResponseMs / 1000).toFixed(1)}s avg`
                      : ""}
                  </span>
                  {item.spellingErrors.length > 0 && (
                    <span className="text-[12px] text-text-subtle">
                      Typed:{" "}
                      {item.spellingErrors.map((s, i) => (
                        <code
                          key={`${s}-${i}`}
                          className="mr-1.5 rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-incorrect"
                        >
                          {s}
                        </code>
                      ))}
                    </span>
                  )}
                </div>

                <div className="text-[13px]">
                  {item.confusedWith ? (
                    <div>
                      <span className="font-serif text-[16px] text-text">
                        {item.confusedWith.english}
                      </span>
                      <span className="ml-1.5 text-[11px] text-text-subtle tabular-nums">
                        ×{item.confusedWith.count}
                      </span>
                      <p className="truncate text-[11px] text-text-subtle">
                        {item.confusedWith.russian}
                      </p>
                    </div>
                  ) : (
                    <span className="text-text-subtle">—</span>
                  )}
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span className="font-mono text-[13px] font-medium tabular-nums text-text">
                    {score}
                    <span className="text-[11px] text-text-subtle"> / 100</span>
                  </span>
                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-surface">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.min(100, score)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </PageTransition>
  );
}
