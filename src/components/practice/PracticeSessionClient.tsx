"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { SkipForward, X } from "lucide-react";
import { buildSessionQueue, MODE_MAP } from "@/lib/modes/registry";
import type {
  ExerciseResultPayload,
  PracticeWord,
  SessionModeId,
} from "@/lib/modes/types";
import { useSessionStore } from "@/store/useSessionStore";
import { ExerciseRenderer } from "@/components/practice/ExerciseRenderer";
import { ThemeToggle } from "@/components/ThemeToggle";

const VALID_MODES = new Set<string>([
  "mixed",
  "weak",
  "spelling",
  "match-def",
  "match-ru",
  "choice-ru-en",
  "choice-en-ru",
]);

export function PracticeSessionClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedMode = searchParams.get("mode") ?? "mixed";
  const safeMode: SessionModeId = VALID_MODES.has(requestedMode)
    ? (requestedMode as SessionModeId)
    : "mixed";

  const {
    queue,
    currentIndex,
    isGuest,
    guestTrialUsed,
    startSession,
    recordResult,
    advance,
    skipCurrent,
    finishSession,
  } = useSessionStore();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [topHovered, setTopHovered] = useState(false);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/practice/words", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load words");
        const data = (await res.json()) as {
          isGuest: boolean;
          sessionLength: number;
          words: PracticeWord[];
        };
        if (!active) return;

        const forceGuestBlock = data.isGuest && guestTrialUsed;
        if (forceGuestBlock) {
          startSession({ mode: safeMode, queue: [], isGuest: true });
          setLoading(false);
          return;
        }

        const builtQueue = buildSessionQueue(
          data.words,
          safeMode,
          data.isGuest ? 8 : data.sessionLength
        );
        startSession({
          mode: safeMode,
          queue: builtQueue,
          isGuest: data.isGuest,
        });
      } catch {
        if (active) setError("Could not load your vocabulary queue.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [safeMode, startSession, guestTrialUsed]);

  // Preload next exercise reference so transitions stay instant
  const currentExercise = queue[currentIndex] ?? null;
  const totalExercises = queue.length;

  const handleExit = useCallback(() => {
    router.push(isGuest ? "/" : "/dashboard");
  }, [router, isGuest]);

  const handleCompleteExercise = useCallback(
    (results: ExerciseResultPayload[]) => {
      for (const r of results) {
        recordResult(r);
        // Optimistic background sync for authenticated learners
        if (!isGuest) {
          fetch("/api/practice/review", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              wordId: r.wordId,
              outcome: r.outcome,
              exerciseKind: r.exerciseKind,
              responseMs: r.responseMs,
              confusedWithWordId: r.confusedWithWordId,
              typedSpelling: r.typedSpelling,
            }),
          }).catch(() => undefined);
        }
      }
    },
    [recordResult, isGuest]
  );

  const finalizeAndRedirect = useCallback(async () => {
    if (finishing) return;
    setFinishing(true);

    const summary = finishSession();

    if (!summary.isGuest) {
      try {
        const res = await fetch("/api/practice/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: summary.mode,
            totalItems: summary.totalItems,
            correctCount: summary.correctCount,
            almostCount: summary.almostCount,
            wrongCount: summary.wrongCount,
            durationSec: summary.durationSec,
          }),
        });
        if (res.ok) {
          const streak = (await res.json()) as {
            streakCurrent: number;
            streakLongest: number;
          };
          const updatedSummary = {
            ...summary,
            streakCurrent: streak.streakCurrent,
            streakLongest: streak.streakLongest,
          };
          useSessionStore.setState({ lastSummary: updatedSummary });
          try {
            window.sessionStorage.setItem(
              "vocab_last_summary",
              JSON.stringify(updatedSummary)
            );
          } catch {
            // ignore
          }
        }
      } catch {
        // non-blocking
      }
    }

    router.push("/results");
  }, [finishing, finishSession, router]);

  const handleAdvance = useCallback(() => {
    if (currentIndex + 1 >= totalExercises) {
      finalizeAndRedirect();
    } else {
      advance();
    }
  }, [currentIndex, totalExercises, advance, finalizeAndRedirect]);

  const handleSkip = useCallback(() => {
    if (currentIndex + 1 >= totalExercises) {
      finalizeAndRedirect();
    } else {
      skipCurrent();
    }
  }, [currentIndex, totalExercises, skipCurrent, finalizeAndRedirect]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleExit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleExit]);

  const progressPct =
    totalExercises > 0
      ? Math.min(100, Math.round((currentIndex / totalExercises) * 100))
      : 0;

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-bg">
        <div className="h-[2px] w-48 overflow-hidden bg-border">
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut" }}
            className="h-full w-1/2 bg-text"
          />
        </div>
      </div>
    );
  }

  if (isGuest && guestTrialUsed && queue.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-8 text-center">
        <h1 className="font-serif text-[38px] font-medium tracking-[-0.02em] text-text">
          You’ve completed your guest session.
        </h1>
        <p className="mt-3 max-w-[440px] text-[16px] leading-[1.6] text-text-muted">
          Create a free account to unlock unlimited sessions, spaced repetition,
          streaks, and your own custom word lists.
        </p>
        <div className="mt-8 flex items-center gap-3">
          <Link
            href="/signup"
            className="inline-flex h-11 items-center rounded-[10px] bg-accent px-6 text-[14px] font-medium text-accent-fg transition-opacity hover:opacity-90"
          >
            Sign up free
          </Link>
          <Link
            href="/login"
            className="inline-flex h-11 items-center rounded-[10px] border border-border-strong bg-surface-elevated px-5 text-[14px] font-medium text-text hover:bg-surface"
          >
            Log in
          </Link>
        </div>
      </div>
    );
  }

  if (error || !currentExercise) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-8 text-center">
        <p className="text-[16px] text-text-muted">
          {error || "No words are available to practice yet."}
        </p>
        <Link
          href={isGuest ? "/" : "/words"}
          className="mt-6 inline-flex h-10 items-center rounded-[10px] border border-border-strong bg-surface-elevated px-5 text-[14px] font-medium text-text hover:bg-surface"
        >
          {isGuest ? "Back home" : "Add words"}
        </Link>
      </div>
    );
  }

  const modeLabel = MODE_MAP.get(safeMode)?.label ?? "Practice";

  return (
    <div className="relative flex min-h-screen flex-col bg-bg">
      {/* Thin top progress bar — always visible, calm */}
      <div className="fixed inset-x-0 top-0 z-40 h-[2px] bg-border">
        <motion.div
          className="h-full bg-text"
          initial={false}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      {/* Hover trigger zone at top edge for quiet context + 3 tiny controls */}
      <div
        className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between px-7"
        onMouseEnter={() => setTopHovered(true)}
        onMouseLeave={() => setTopHovered(false)}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExit}
            aria-label="Exit session"
            title="Exit (Esc)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-subtle transition-colors duration-150 hover:bg-surface hover:text-text"
          >
            <X className="h-4 w-4 stroke-[1.75]" />
          </button>

          <span
            className={`text-[13px] text-text-subtle transition-opacity duration-200 ${
              topHovered ? "opacity-100" : "opacity-0"
            }`}
          >
            {modeLabel}
            {isGuest ? " · Guest trial" : ""} ·{" "}
            <span className="tabular-nums">
              {currentIndex + 1} / {totalExercises}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleSkip}
            aria-label="Skip exercise"
            title="Skip"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-text-subtle transition-colors duration-150 hover:bg-surface hover:text-text"
          >
            <span className={topHovered ? "opacity-100" : "opacity-0 transition-opacity duration-200"}>
              Skip
            </span>
            <SkipForward className="h-3.5 w-3.5 stroke-[1.75]" />
          </button>
          <ThemeToggle quiet />
        </div>
      </div>

      {/* Main exercise stage — centered, zero clutter */}
      <main className="flex flex-1 flex-col items-center justify-center px-10 py-20">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={currentExercise.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="w-full"
          >
            <ExerciseRenderer
              exercise={currentExercise}
              onComplete={handleCompleteExercise}
              onAdvance={handleAdvance}
            />
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
