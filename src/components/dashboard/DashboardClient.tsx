"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Flame, Play } from "lucide-react";
import { MODE_REGISTRY } from "@/lib/modes/registry";
import type { SessionModeId } from "@/lib/modes/types";
import { PageTransition } from "@/components/PageTransition";

interface DashboardProps {
  name: string;
  streakCurrent: number;
  streakLongest: number;
  sessionLength: number;
  stats: {
    due: number;
    fresh: number;
    learning: number;
    known: number;
    total: number;
    weak: number;
  };
  goal: {
    wordCount: number;
    deadlineIso: string;
    dailyTarget: number;
    learnedCount: number;
  } | null;
  pausedExam: {
    id: string;
    kind: string;
    currentIndex: number;
    totalItems: number;
  } | null;
  gameBests: {
    sprintScore: number | null;
    speedWpm: number | null;
    dailyStreak: number;
    dailyDoneToday: boolean;
  };
}

export function DashboardClient({
  name,
  streakCurrent,
  streakLongest,
  sessionLength,
  stats,
  goal,
  pausedExam,
  gameBests,
}: DashboardProps) {
  const router = useRouter();
  const [selectedMode, setSelectedMode] = useState<SessionModeId>("mixed");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const match = MODE_REGISTRY.find((m) => m.shortcut === e.key);
      if (match) {
        e.preventDefault();
        setSelectedMode(match.id);
      } else if (e.key === "Enter") {
        e.preventDefault();
        router.push(`/practice?mode=${selectedMode}`);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedMode, router]);

  const firstName = name.split(" ")[0] || "there";
  const progressPct =
    stats.total > 0 ? Math.round((stats.known / stats.total) * 100) : 0;

  const goalPct = goal
    ? Math.min(100, Math.round((goal.learnedCount / Math.max(1, goal.wordCount)) * 100))
    : 0;

  return (
    <PageTransition className="mx-auto w-full max-w-[920px] px-8 py-14">
      {/* Quiet hero / main action */}
      <div className="flex items-end justify-between gap-8 border-b border-border pb-10">
        <div>
          <p className="text-[13px] font-medium text-text-subtle">
            Welcome back, {firstName}
          </p>
          <h1 className="mt-1.5 font-serif text-[44px] font-medium leading-[1.1] tracking-[-0.02em] text-text">
            {stats.due > 0
              ? `${stats.due} ${stats.due === 1 ? "word is" : "words are"} ready to review.`
              : "Ready for a calm session."}
          </h1>
          <p className="mt-2.5 text-[15px] text-text-muted">
            {sessionLength} items per session · Press{" "}
            <span className="kbd mx-0.5">1–6</span> to pick a mode and{" "}
            <span className="kbd mx-0.5">↵</span> to begin.
          </p>
        </div>

        <Link
          href={`/practice?mode=${selectedMode}`}
          className="inline-flex h-12 shrink-0 items-center gap-2.5 rounded-[10px] bg-accent px-6 text-[15px] font-medium text-accent-fg transition-opacity hover:opacity-90"
        >
          <span>Start learning</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Compact streak, weak words & progress summary */}
      <div className="mt-8 grid grid-cols-4 gap-4">
        <div className="rounded-[12px] border border-border bg-surface-elevated p-5">
          <div className="flex items-center justify-between text-[12px] font-medium uppercase tracking-[0.08em] text-text-subtle">
            <span>Streak</span>
            <Flame className="h-3.5 w-3.5 text-text-muted" />
          </div>
          <p className="mt-2 font-serif text-[32px] font-medium leading-none tabular-nums text-text">
            {streakCurrent}
            <span className="ml-1.5 font-sans text-[13px] font-normal text-text-subtle">
              {streakCurrent === 1 ? "day" : "days"}
            </span>
          </p>
          <p className="mt-1.5 text-[12px] text-text-subtle">
            Best: {streakLongest} {streakLongest === 1 ? "day" : "days"}
          </p>
        </div>

        <div className="rounded-[12px] border border-border bg-surface-elevated p-5">
          <span className="text-[12px] font-medium uppercase tracking-[0.08em] text-text-subtle">
            Due now
          </span>
          <p className="mt-2 font-serif text-[32px] font-medium leading-none tabular-nums text-text">
            {stats.due}
          </p>
          <p className="mt-1.5 text-[12px] text-text-subtle">
            {stats.fresh} new waiting
          </p>
        </div>

        <Link
          href="/weak-words"
          className="group rounded-[12px] border border-border bg-surface-elevated p-5 transition-colors hover:border-border-strong"
        >
          <span className="text-[12px] font-medium uppercase tracking-[0.08em] text-text-subtle group-hover:text-text">
            Weak words
          </span>
          <p className="mt-2 font-serif text-[32px] font-medium leading-none tabular-nums text-text">
            {stats.weak}
          </p>
          <p className="mt-1.5 text-[12px] text-text-subtle underline decoration-border-strong underline-offset-4 group-hover:text-text">
            View &amp; practice
          </p>
        </Link>

        <div className="rounded-[12px] border border-border bg-surface-elevated p-5">
          <span className="text-[12px] font-medium uppercase tracking-[0.08em] text-text-subtle">
            Known
          </span>
          <p className="mt-2 font-serif text-[32px] font-medium leading-none tabular-nums text-text">
            {stats.known}
            <span className="ml-1.5 font-sans text-[13px] font-normal text-text-subtle">
              / {stats.total}
            </span>
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-correct transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Quiet goal / exam strip */}
      <div className="mt-5 flex items-center justify-between gap-6 rounded-[12px] border border-border bg-surface/60 px-6 py-4">
        {goal ? (
          <>
            <div className="flex items-center gap-6">
              <div>
                <p className="text-[13px] font-medium text-text tabular-nums">
                  Goal: {goal.learnedCount} / {goal.wordCount} words ({goalPct}%)
                </p>
                <p className="text-[12px] text-text-subtle tabular-nums">
                  {goal.dailyTarget > 0
                    ? `${goal.dailyTarget} words / day until ${new Date(
                        goal.deadlineIso
                      ).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}`
                    : "Goal reached — ready for your final exam"}
                </p>
              </div>
              <div className="h-1.5 w-40 overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-text transition-all duration-300"
                  style={{ width: `${goalPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {pausedExam && (
                <Link
                  href={`/exam/${pausedExam.id}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface-elevated px-3.5 text-[13px] font-medium text-text hover:bg-surface"
                >
                  <Play className="h-3 w-3" />
                  <span>
                    Resume {pausedExam.kind} ({pausedExam.currentIndex}/
                    {pausedExam.totalItems})
                  </span>
                </Link>
              )}
              <Link
                href="/exam"
                className="text-[13px] font-medium text-text-muted underline decoration-border-strong underline-offset-4 hover:text-text"
              >
                Final exam
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-[13px] text-text-muted">
              No goal set yet. Add a target word count and deadline to track your
              daily pace and unlock the weighted final exam.
            </p>
            <Link
              href="/settings#goal"
              className="shrink-0 text-[13px] font-medium text-text underline decoration-border-strong underline-offset-4 hover:opacity-80"
            >
              Set a goal
            </Link>
          </>
        )}
      </div>

      {/* Mode selector */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[13px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            Choose a mode
          </h2>
          <Link
            href="/words"
            className="text-[13px] text-text-muted underline decoration-border-strong underline-offset-4 hover:text-text"
          >
            Manage word list ({stats.total})
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-3.5">
          {MODE_REGISTRY.map((mode) => {
            const active = selectedMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSelectedMode(mode.id)}
                onDoubleClick={() => router.push(`/practice?mode=${mode.id}`)}
                className={`flex min-h-[124px] flex-col justify-between rounded-[12px] border p-5 text-left transition-colors duration-150 ${
                  active
                    ? "border-text bg-surface"
                    : "border-border bg-surface-elevated hover:border-border-strong"
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="font-serif text-[20px] font-medium text-text">
                    {mode.label}
                  </span>
                  <span className="kbd">{mode.shortcut}</span>
                </div>
                <p className="mt-2 text-[13px] leading-[1.45] text-text-muted">
                  {mode.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quiet Games summary (personal bests only) */}
      <Link
        href="/games"
        className="group mt-8 flex items-center justify-between gap-6 rounded-[12px] border border-border bg-surface-elevated px-6 py-4 transition-colors hover:border-border-strong"
      >
        <div className="flex items-center gap-8">
          <span className="font-serif text-[19px] font-medium text-text">
            Games
          </span>
          <div className="flex items-center gap-6 text-[13px] tabular-nums text-text-subtle">
            <span>
              Sprint best:{" "}
              <strong className="font-medium text-text-muted">
                {gameBests.sprintScore !== null ? `${gameBests.sprintScore}w` : "—"}
              </strong>
            </span>
            <span>
              Speed best:{" "}
              <strong className="font-medium text-text-muted">
                {gameBests.speedWpm !== null ? `${gameBests.speedWpm} WPM` : "—"}
              </strong>
            </span>
            <span>
              Daily:{" "}
              <strong className="font-medium text-text-muted">
                {gameBests.dailyDoneToday
                  ? `Done (${gameBests.dailyStreak}d)`
                  : `${gameBests.dailyStreak}d streak`}
              </strong>
            </span>
          </div>
        </div>
        <ArrowRight className="h-4 w-4 text-text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-text" />
      </Link>
    </PageTransition>
  );
}
