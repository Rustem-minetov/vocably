"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Flame, Gauge, Loader2, Timer } from "lucide-react";
import type { GamePersonalBests } from "@/lib/games/types";
import { PageTransition } from "@/components/PageTransition";

export function GamesHubClient() {
  const [bests, setBests] = useState<GamePersonalBests | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/games", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setBests(data.bests ?? null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-28 text-[14px] text-text-subtle">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading games…
      </div>
    );
  }

  const sprintBest = bests?.sprint["60"] ?? bests?.sprint["30"] ?? bests?.sprint["90"];
  const speedBest = bests?.speed["time_60"] ?? bests?.speed["words_25"] ?? bests?.speed["words_50"];

  return (
    <PageTransition className="mx-auto w-full max-w-[920px] px-8 py-14">
      <div className="border-b border-border pb-8">
        <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
          Single-player typing
        </p>
        <h1 className="mt-2 font-serif text-[42px] font-medium leading-[1.1] tracking-[-0.02em] text-text">
          Games
        </h1>
        <p className="mt-2 max-w-[540px] text-[15px] text-text-muted">
          Short, quiet typing rounds that sharpen recall. Mistakes feed your
          weak-word tracker; correct answers never disrupt your review schedule.
        </p>
      </div>

      <div className="mt-9 grid grid-cols-3 gap-4">
        {/* Spelling Sprint */}
        <Link
          href="/games/sprint"
          className="group flex min-h-[220px] flex-col justify-between rounded-[12px] border border-border bg-surface-elevated p-6 transition-colors hover:border-border-strong"
        >
          <div>
            <div className="flex items-center justify-between text-text-subtle">
              <Timer className="h-4 w-4 stroke-[1.75]" />
              <span className="text-[11px] uppercase tracking-[0.08em]">
                30 / 60 / 90s
              </span>
            </div>
            <h2 className="mt-4 font-serif text-[26px] font-medium text-text">
              Spelling Sprint
            </h2>
            <p className="mt-2 text-[14px] leading-[1.5] text-text-muted">
              Exact English spelling from translation or definition against the
              clock. Mistakes cost 2 seconds.
            </p>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-[13px]">
            <span className="tabular-nums text-text-subtle">
              {sprintBest
                ? `Best: ${sprintBest.score} words · ${sprintBest.wpm} WPM`
                : "No best yet"}
            </span>
            <ArrowRight className="h-4 w-4 text-text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-text" />
          </div>
        </Link>

        {/* Speed Typing */}
        <Link
          href="/games/speed"
          className="group flex min-h-[220px] flex-col justify-between rounded-[12px] border border-border bg-surface-elevated p-6 transition-colors hover:border-border-strong"
        >
          <div>
            <div className="flex items-center justify-between text-text-subtle">
              <Gauge className="h-4 w-4 stroke-[1.75]" />
              <span className="text-[11px] uppercase tracking-[0.08em]">
                60s / 25 / 50
              </span>
            </div>
            <h2 className="mt-4 font-serif text-[26px] font-medium text-text">
              Speed Typing
            </h2>
            <p className="mt-2 text-[14px] leading-[1.5] text-text-muted">
              Type short lines of vocabulary words with live character
              highlighting and a quiet caret.
            </p>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-[13px]">
            <span className="tabular-nums text-text-subtle">
              {speedBest
                ? `Best: ${speedBest.wpm} WPM · ${speedBest.accuracy}%`
                : "No best yet"}
            </span>
            <ArrowRight className="h-4 w-4 text-text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-text" />
          </div>
        </Link>

        {/* Daily Challenge */}
        <Link
          href="/games/daily"
          className="group flex min-h-[220px] flex-col justify-between rounded-[12px] border border-border bg-surface-elevated p-6 transition-colors hover:border-border-strong"
        >
          <div>
            <div className="flex items-center justify-between text-text-subtle">
              <Calendar className="h-4 w-4 stroke-[1.75]" />
              <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.08em] tabular-nums">
                <Flame className="h-3 w-3" />
                {bests?.daily.streakCurrent ?? 0}d
              </span>
            </div>
            <h2 className="mt-4 font-serif text-[26px] font-medium text-text">
              Daily Challenge
            </h2>
            <p className="mt-2 text-[14px] leading-[1.5] text-text-muted">
              Ten fixed words, one attempt per day, shared anonymously as calm
              green and red squares.
            </p>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-[13px]">
            <span className="tabular-nums text-text-subtle">
              {bests?.daily.completedToday && bests.daily.todayAttempt
                ? `Today: ${bests.daily.todayAttempt.score}/${bests.daily.todayAttempt.totalItems}`
                : "Available today"}
            </span>
            <ArrowRight className="h-4 w-4 text-text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-text" />
          </div>
        </Link>
      </div>
    </PageTransition>
  );
}
