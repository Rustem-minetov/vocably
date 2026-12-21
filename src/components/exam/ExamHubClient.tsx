"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, Loader2, Play } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";

interface ExamOverview {
  hasGoal: boolean;
  goalWordCount: number | null;
  goalDeadline: string | null;
  learnedCount: number;
  weakCount: number;
  totalWords: number;
  estimates: {
    final: {
      items: number;
      estimatedSec: number;
      hardCount: number;
      maintenanceCount: number;
    };
    mock: {
      items: number;
      estimatedSec: number;
      hardCount: number;
      maintenanceCount: number;
    };
  } | null;
  activeAttempt: {
    id: string;
    kind: string;
    status: string;
    totalItems: number;
    currentIndex: number;
    estimatedSec: number;
    elapsedSec: number;
  } | null;
  recentAttempts: Array<{
    id: string;
    kind: string;
    totalItems: number;
    scorePercent: number | null;
    masteredPct: number | null;
    completedAt: string | null;
  }>;
}

function formatDuration(sec: number): string {
  const mins = Math.max(1, Math.round(sec / 60));
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `~${h}h ${m}m` : `~${h}h`;
  }
  return `~${mins} min`;
}

export function ExamHubClient() {
  const router = useRouter();
  const [data, setData] = useState<ExamOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState<"final" | "mock" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/exam", { cache: "no-store" })
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  const handleStart = async (kind: "final" | "mock") => {
    setError("");
    setStarting(kind);
    try {
      const res = await fetch("/api/exam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not start exam.");
        setStarting(null);
        return;
      }
      router.push(`/exam/${json.attempt.id}`);
    } catch {
      setError("Network error while starting exam.");
      setStarting(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-28 text-[14px] text-text-subtle">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Preparing exam estimate…
      </div>
    );
  }

  if (!data?.hasGoal) {
    return (
      <PageTransition className="mx-auto max-w-[640px] px-8 py-24 text-center">
        <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
          Final exam
        </p>
        <h1 className="mt-3 font-serif text-[40px] font-medium leading-[1.12] tracking-[-0.02em] text-text">
          Set a goal to unlock your exam.
        </h1>
        <p className="mx-auto mt-3 max-w-[460px] text-[15px] leading-[1.6] text-text-muted">
          Once you choose a target word count and deadline, vocably builds a
          weighted exam focused heavily on your hardest words while still
          checking the ones you know.
        </p>
        <Link
          href="/settings#goal"
          className="mt-8 inline-flex h-11 items-center gap-2 rounded-[10px] bg-accent px-6 text-[14px] font-medium text-accent-fg hover:opacity-90"
        >
          <span>Set your goal</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </PageTransition>
    );
  }

  return (
    <PageTransition className="mx-auto w-full max-w-[880px] px-8 py-12">
      <div className="border-b border-border pb-8">
        <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
          Weighted exam
        </p>
        <h1 className="mt-2 font-serif text-[42px] font-medium leading-[1.1] tracking-[-0.02em] text-text">
          Check what really stuck.
        </h1>
        <p className="mt-2.5 max-w-[560px] text-[15px] leading-[1.6] text-text-muted">
          Roughly 65% of questions draw from your hardest and most-confused
          words, and 35% check easier words so nothing slips away. Spelling
          mistakes always return as spelling questions.
        </p>
      </div>

      {/* Active paused/in-progress attempt */}
      {data.activeAttempt && (
        <div className="mt-8 flex items-center justify-between gap-6 rounded-[12px] border border-border-strong bg-surface p-6">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
              In progress · {data.activeAttempt.kind === "final" ? "Final exam" : "Mock exam"}
            </p>
            <p className="mt-1 font-serif text-[22px] font-medium text-text tabular-nums">
              {data.activeAttempt.currentIndex} of {data.activeAttempt.totalItems}{" "}
              questions completed
            </p>
            <p className="mt-0.5 text-[13px] text-text-muted tabular-nums">
              Elapsed: {Math.floor(data.activeAttempt.elapsedSec / 60)}m{" "}
              {data.activeAttempt.elapsedSec % 60}s
            </p>
          </div>
          <Link
            href={`/exam/${data.activeAttempt.id}`}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-[10px] bg-accent px-5 text-[14px] font-medium text-accent-fg hover:opacity-90"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Resume</span>
          </Link>
        </div>
      )}

      {error && (
        <p className="mt-6 rounded-[10px] border border-incorrect-border bg-incorrect-bg px-4 py-3 text-[13px] text-incorrect">
          {error}
        </p>
      )}

      {/* Exam choice cards */}
      <div className="mt-8 grid grid-cols-2 gap-4">
        <div className="flex flex-col justify-between rounded-[12px] border border-border bg-surface-elevated p-7">
          <div>
            <div className="flex items-center justify-between text-[12px] text-text-subtle">
              <span className="uppercase tracking-[0.1em]">Full exam</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                {formatDuration(data.estimates?.final.estimatedSec ?? 600)}
              </span>
            </div>
            <h2 className="mt-2 font-serif text-[28px] font-medium text-text">
              Final exam
            </h2>
            <p className="mt-2 text-[14px] leading-[1.55] text-text-muted">
              {data.estimates?.final.items ?? 0} questions across your goal
              vocabulary ({data.estimates?.final.hardCount ?? 0} weak/hard ·{" "}
              {data.estimates?.final.maintenanceCount ?? 0} review). Pause and
              resume anytime.
            </p>
          </div>

          <button
            type="button"
            disabled={starting !== null}
            onClick={() => handleStart("final")}
            className="mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-accent text-[14px] font-medium text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {starting === "final" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>Start final exam</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-[12px] border border-border bg-surface-elevated p-7">
          <div>
            <div className="flex items-center justify-between text-[12px] text-text-subtle">
              <span className="uppercase tracking-[0.1em]">Practice run</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                {formatDuration(data.estimates?.mock.estimatedSec ?? 240)}
              </span>
            </div>
            <h2 className="mt-2 font-serif text-[28px] font-medium text-text">
              Mock exam
            </h2>
            <p className="mt-2 text-[14px] leading-[1.55] text-text-muted">
              {data.estimates?.mock.items ?? 0} questions with the exact same
              weak-word weighting ({data.estimates?.mock.hardCount ?? 0}{" "}
              weak/hard · {data.estimates?.mock.maintenanceCount ?? 0} review).
              Great for a quick check-in.
            </p>
          </div>

          <button
            type="button"
            disabled={starting !== null}
            onClick={() => handleStart("mock")}
            className="mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-border-strong bg-bg text-[14px] font-medium text-text transition-colors hover:bg-surface disabled:opacity-60"
          >
            {starting === "mock" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>Start mock exam</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Recent attempts */}
      {data.recentAttempts.length > 0 && (
        <section className="mt-11">
          <h2 className="mb-3 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            Recent attempts
          </h2>
          <div className="overflow-hidden rounded-[12px] border border-border bg-surface-elevated">
            {data.recentAttempts.map((a, idx) => (
              <Link
                key={a.id}
                href={`/exam/results?id=${a.id}`}
                className={`flex items-center justify-between px-5 py-4 transition-colors hover:bg-surface/40 ${
                  idx > 0 ? "border-t border-border" : ""
                }`}
              >
                <div>
                  <span className="font-serif text-[18px] font-medium capitalize text-text">
                    {a.kind} exam
                  </span>
                  <span className="ml-3 text-[13px] text-text-subtle tabular-nums">
                    {a.totalItems} items
                  </span>
                </div>
                <div className="flex items-center gap-6 text-[13px] tabular-nums">
                  <span className="text-text-muted">
                    Score: <strong className="text-text">{a.scorePercent ?? 0}%</strong>
                  </span>
                  <span className="text-text-muted">
                    Mastered: <strong className="text-text">{a.masteredPct ?? 0}%</strong>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-text-subtle" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </PageTransition>
  );
}
