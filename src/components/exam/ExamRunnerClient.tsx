"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Pause, SkipForward } from "lucide-react";
import type { ExerciseItem, ExerciseResultPayload } from "@/lib/modes/types";
import { ExerciseRenderer } from "@/components/practice/ExerciseRenderer";
import { ThemeToggle } from "@/components/ThemeToggle";

interface Props {
  examId: string;
}

export function ExamRunnerClient({ examId }: Props) {
  const router = useRouter();
  const [questions, setQuestions] = useState<ExerciseItem[]>([]);
  const [answers, setAnswers] = useState<ExerciseResultPayload[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [kind, setKind] = useState<"final" | "mock">("final");
  const [elapsedBase, setElapsedBase] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [topHovered, setTopHovered] = useState(false);

  const sessionStartRef = useRef<number>(Date.now());
  const answersRef = useRef<ExerciseResultPayload[]>([]);
  const currentIndexRef = useRef<number>(0);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    let active = true;
    fetch(`/api/exam/${examId}`, { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error("Not found");
        return r.json();
      })
      .then(({ attempt }) => {
        if (!active) return;
        if (attempt.status === "completed") {
          router.replace(`/exam/results?id=${examId}`);
          return;
        }
        setKind(attempt.kind === "mock" ? "mock" : "final");
        setQuestions((attempt.questions ?? []) as ExerciseItem[]);
        setAnswers((attempt.answers ?? []) as ExerciseResultPayload[]);
        setCurrentIndex(attempt.currentIndex ?? 0);
        setElapsedBase(attempt.elapsedSec ?? 0);
        sessionStartRef.current = Date.now();
        // Resume if previously paused
        if (attempt.status === "paused") {
          fetch(`/api/exam/${examId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "in_progress" }),
          }).catch(() => undefined);
        }
      })
      .catch(() => {
        if (active) setError("Could not load this exam attempt.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [examId, router]);

  const computeElapsed = useCallback(() => {
    return (
      elapsedBase + Math.max(0, Math.round((Date.now() - sessionStartRef.current) / 1000))
    );
  }, [elapsedBase]);

  const saveProgress = useCallback(
    async (opts: {
      status?: "in_progress" | "paused" | "completed";
      nextIndex: number;
      nextAnswers: ExerciseResultPayload[];
    }) => {
      const res = await fetch(`/api/exam/${examId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: opts.status,
          currentIndex: opts.nextIndex,
          elapsedSec: computeElapsed(),
          answers: opts.nextAnswers,
        }),
      });
      return res.ok;
    },
    [examId, computeElapsed]
  );

  const handlePauseAndExit = useCallback(async () => {
    await saveProgress({
      status: "paused",
      nextIndex: currentIndexRef.current,
      nextAnswers: answersRef.current,
    }).catch(() => undefined);
    router.push("/exam");
  }, [saveProgress, router]);

  const handleCompleteExercise = useCallback(
    (results: ExerciseResultPayload[]) => {
      const merged = [...answersRef.current, ...results];
      answersRef.current = merged;
      setAnswers(merged);

      // Update weak-word stats & SM-2 in background
      for (const r of results) {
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

      saveProgress({
        nextIndex: currentIndexRef.current,
        nextAnswers: merged,
      }).catch(() => undefined);
    },
    [saveProgress]
  );

  const handleAdvance = useCallback(async () => {
    const nextIdx = currentIndexRef.current + 1;
    if (nextIdx >= questions.length) {
      await saveProgress({
        status: "completed",
        nextIndex: questions.length,
        nextAnswers: answersRef.current,
      });
      router.push(`/exam/results?id=${examId}`);
    } else {
      currentIndexRef.current = nextIdx;
      setCurrentIndex(nextIdx);
      saveProgress({
        nextIndex: nextIdx,
        nextAnswers: answersRef.current,
      }).catch(() => undefined);
    }
  }, [questions.length, saveProgress, router, examId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handlePauseAndExit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handlePauseAndExit]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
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

  const currentExercise = questions[currentIndex];
  if (error || !currentExercise) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-8 text-center">
        <p className="text-[15px] text-text-muted">
          {error || "No exam questions available."}
        </p>
        <button
          type="button"
          onClick={() => router.push("/exam")}
          className="mt-6 h-10 rounded-[10px] border border-border-strong bg-surface-elevated px-5 text-[14px] font-medium text-text hover:bg-surface"
        >
          Back to exams
        </button>
      </div>
    );
  }

  const progressPct = Math.min(
    100,
    Math.round((currentIndex / Math.max(1, questions.length)) * 100)
  );

  return (
    <div className="relative flex min-h-screen flex-col bg-bg">
      {/* Thin top progress bar */}
      <div className="fixed inset-x-0 top-0 z-40 h-[2px] bg-border">
        <motion.div
          className="h-full bg-text"
          initial={false}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      {/* Minimal focus-mode controls (pause, skip, theme) */}
      <div
        className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between px-7"
        onMouseEnter={() => setTopHovered(true)}
        onMouseLeave={() => setTopHovered(false)}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handlePauseAndExit}
            aria-label="Pause and exit exam"
            title="Pause & exit (Esc)"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-text-subtle transition-colors hover:bg-surface hover:text-text"
          >
            <Pause className="h-3.5 w-3.5 stroke-[1.75]" />
            <span
              className={`text-[12px] font-medium transition-opacity duration-200 ${
                topHovered ? "opacity-100" : "opacity-0"
              }`}
            >
              Pause
            </span>
          </button>

          <span
            className={`text-[13px] text-text-subtle transition-opacity duration-200 ${
              topHovered ? "opacity-100" : "opacity-0"
            }`}
          >
            {kind === "final" ? "Final exam" : "Mock exam"} ·{" "}
            <span className="tabular-nums">
              {currentIndex + 1} / {questions.length}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleAdvance}
            aria-label="Skip question"
            title="Skip"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-text-subtle transition-colors hover:bg-surface hover:text-text"
          >
            <span
              className={
                topHovered
                  ? "opacity-100"
                  : "opacity-0 transition-opacity duration-200"
              }
            >
              Skip
            </span>
            <SkipForward className="h-3.5 w-3.5 stroke-[1.75]" />
          </button>
          <ThemeToggle quiet />
        </div>
      </div>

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
