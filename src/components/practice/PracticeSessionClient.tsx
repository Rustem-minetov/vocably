"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Folder,
  SkipForward,
  X,
} from "lucide-react";
import { buildSessionQueue, MODE_MAP } from "@/lib/modes/registry";
import type {
  ExerciseResultPayload,
  PracticeWord,
  SessionModeId,
} from "@/lib/modes/types";
import type { FolderSummary } from "@/lib/folders";
import { DIFFICULTY_WEIGHTS } from "@/lib/difficulty";
import { useSessionStore } from "@/store/useSessionStore";
import { ExerciseRenderer } from "@/components/practice/ExerciseRenderer";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopNav } from "@/components/TopNav";

const VALID_MODES = new Set<string>([
  "mixed",
  "weak",
  "spelling",
  "match-def",
  "match-ru",
  "choice-ru-en",
  "choice-en-ru",
]);

type Stage = "loading" | "pick-folder" | "preview" | "playing" | "guest-blocked" | "error";

export function PracticeSessionClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedMode = searchParams.get("mode") ?? "mixed";
  const requestedFolder = searchParams.get("folder"); // folderId | "all" | "weak" | null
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

  const [stage, setStage] = useState<Stage>("loading");
  const [error, setError] = useState("");
  const [topHovered, setTopHovered] = useState(false);
  const [finishing, setFinishing] = useState(false);

  // Loaded data for folder picking & study preview
  const [allWords, setAllWords] = useState<PracticeWord[]>([]);
  const [folders, setFolders] = useState<FolderSummary[]>([]);
  const [sessionLength, setSessionLength] = useState(12);
  const [selectedFolderKey, setSelectedFolderKey] = useState<string | null>(
    requestedFolder
  );
  const [showTranslations, setShowTranslations] = useState(true);

  const launchTraining = useCallback(
    (
      wordsPool: PracticeWord[],
      mode: SessionModeId,
      targetLen: number,
      guestFlag: boolean
    ) => {
      // When practicing a specific small folder (e.g. 10 words), train all words in that folder cleanly
      const effectiveLen =
        wordsPool.length > 0 && wordsPool.length <= 20
          ? Math.max(4, wordsPool.length)
          : targetLen;
      const builtQueue = buildSessionQueue(
        wordsPool,
        mode,
        guestFlag ? 8 : effectiveLen
      );
      startSession({
        mode,
        queue: builtQueue,
        isGuest: guestFlag,
      });
      setStage("playing");
    },
    [startSession]
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setStage("loading");
      setError("");
      try {
        const res = await fetch("/api/practice/words", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load words");
        const data = (await res.json()) as {
          isGuest: boolean;
          sessionLength: number;
          words: PracticeWord[];
          folders?: FolderSummary[];
        };
        if (!active) return;

        // Guest flow: jump straight into trial session without folder screens
        if (data.isGuest) {
          if (guestTrialUsed) {
            startSession({ mode: safeMode, queue: [], isGuest: true });
            setStage("guest-blocked");
            return;
          }
          launchTraining(data.words, safeMode, 8, true);
          return;
        }

        const loadedWords = data.words ?? [];
        const loadedFolders = data.folders ?? [];
        setAllWords(loadedWords);
        setFolders(loadedFolders);
        setSessionLength(data.sessionLength ?? 12);

        if (loadedWords.length === 0) {
          setError("No words are available to practice yet.");
          setStage("error");
          return;
        }

        // Weak words one-click shortcut jumps right to focused weak practice preview
        if (safeMode === "weak") {
          setSelectedFolderKey("weak");
          setStage("preview");
          return;
        }

        // If a folder was passed in URL (e.g. from /words "Study & train"), go straight to preview
        if (requestedFolder) {
          setSelectedFolderKey(requestedFolder);
          setStage("preview");
          return;
        }

        // Otherwise, if folders exist, let the user choose which folder to study & train
        if (loadedFolders.length > 0) {
          setStage("pick-folder");
        } else {
          setSelectedFolderKey("all");
          setStage("preview");
        }
      } catch {
        if (active) {
          setError("Could not load your vocabulary queue.");
          setStage("error");
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [safeMode, requestedFolder, startSession, guestTrialUsed, launchTraining]);

  const weakWordsList = useMemo(
    () =>
      allWords
        .filter((w) => (w.difficultyScore ?? 0) >= DIFFICULTY_WEIGHTS.weakThreshold)
        .sort((a, b) => (b.difficultyScore ?? 0) - (a.difficultyScore ?? 0)),
    [allWords]
  );

  const selectedWords = useMemo(() => {
    if (!selectedFolderKey || selectedFolderKey === "all") {
      return allWords;
    }
    if (selectedFolderKey === "weak") {
      return weakWordsList.length > 0
        ? weakWordsList
        : [...allWords]
            .sort((a, b) => (b.difficultyScore ?? 0) - (a.difficultyScore ?? 0))
            .slice(0, Math.min(10, allWords.length));
    }
    const inFolder = allWords.filter((w) => w.folderId === selectedFolderKey);
    return inFolder.length > 0 ? inFolder : allWords;
  }, [selectedFolderKey, allWords, weakWordsList]);

  const selectedFolderName = useMemo(() => {
    if (selectedFolderKey === "weak") return "Weak words";
    if (!selectedFolderKey || selectedFolderKey === "all") return "All words";
    return (
      folders.find((f) => f.id === selectedFolderKey)?.name ?? "Selected folder"
    );
  }, [selectedFolderKey, folders]);

  // Sorted alphabetically for clean study preview
  const previewWords = useMemo(
    () =>
      [...selectedWords].sort((a, b) => a.english.localeCompare(b.english)),
    [selectedWords]
  );

  const handleStartFromPreview = useCallback(() => {
    launchTraining(selectedWords, safeMode, sessionLength, false);
  }, [launchTraining, selectedWords, safeMode, sessionLength]);

  // Keyboard shortcut: Enter starts training from Study Preview
  useEffect(() => {
    if (stage !== "preview") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleStartFromPreview();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, handleStartFromPreview]);

  const currentExercise = queue[currentIndex] ?? null;
  const totalExercises = queue.length;

  const handleExit = useCallback(() => {
    router.push(isGuest ? "/" : "/dashboard");
  }, [router, isGuest]);

  const handleCompleteExercise = useCallback(
    (results: ExerciseResultPayload[]) => {
      for (const r of results) {
        recordResult(r);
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
    if (stage !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleExit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, handleExit]);

  const modeLabel = MODE_MAP.get(safeMode)?.label ?? "Practice";

  if (stage === "loading") {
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

  if (stage === "guest-blocked") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-8 text-center">
        <h1 className="font-serif text-[38px] font-medium tracking-[-0.02em] text-text">
          You’ve completed your guest session.
        </h1>
        <p className="mt-3 max-w-[440px] text-[16px] leading-[1.6] text-text-muted">
          Create a free account to unlock unlimited sessions, spaced repetition,
          folders, streaks, and your own custom word lists.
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

  if (stage === "error") {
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

  // Step 1: Choose which folder to study & train
  if (stage === "pick-folder") {
    return (
      <div className="flex min-h-screen flex-col bg-bg">
        <TopNav />
        <main className="mx-auto w-full max-w-[920px] flex-1 px-8 py-12">
          <Link
            href="/dashboard"
            className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-text-subtle hover:text-text"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to dashboard</span>
          </Link>

          <div className="border-b border-border pb-7">
            <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
              {modeLabel}
            </p>
            <h1 className="mt-1.5 font-serif text-[40px] font-medium leading-tight tracking-[-0.02em] text-text">
              Choose a folder to train
            </h1>
            <p className="mt-1.5 text-[15px] text-text-muted">
              You’ll review the translations and definitions first before
              starting.
            </p>
          </div>

          {/* Quick All / Weak options */}
          <div className="mt-7 flex items-center gap-3">
            {weakWordsList.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedFolderKey("weak");
                  setStage("preview");
                }}
                className="h-10 rounded-[10px] border border-almost-border bg-almost-bg/60 px-4 text-[13px] font-medium text-almost transition-opacity hover:opacity-85 tabular-nums"
              >
                Weak words ({weakWordsList.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedFolderKey("all");
                setStage("preview");
              }}
              className="h-10 rounded-[10px] border border-border-strong bg-surface-elevated px-4 text-[13px] font-medium text-text hover:bg-surface tabular-nums"
            >
              All words ({allWords.length})
            </button>
            <Link
              href="/words"
              className="ml-auto text-[13px] text-text-subtle underline decoration-border-strong underline-offset-4 hover:text-text"
            >
              Manage folders
            </Link>
          </div>

          {/* Folder grid */}
          <div className="mt-6 grid grid-cols-4 gap-3.5">
            {folders.map((f) => {
              const pct =
                f.total > 0 ? Math.round((f.known / f.total) * 100) : 0;
              return (
                <button
                  key={f.id}
                  type="button"
                  disabled={f.total === 0}
                  onClick={() => {
                    setSelectedFolderKey(f.id);
                    setStage("preview");
                  }}
                  className="group flex flex-col justify-between rounded-[12px] border border-border bg-surface-elevated p-4 text-left transition-colors hover:border-text hover:bg-surface/40 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <div className="flex w-full items-center justify-between">
                    <Folder className="h-5 w-5 stroke-[1.6] text-text-muted group-hover:text-text" />
                    <ArrowRight className="h-3.5 w-3.5 text-text-subtle opacity-0 transition-opacity group-hover:opacity-100" />
                  </div>
                  <div className="mt-4">
                    <p className="truncate font-serif text-[19px] font-medium text-text">
                      {f.name}
                    </p>
                    <p className="mt-0.5 text-[12px] tabular-nums text-text-subtle">
                      {f.total} {f.total === 1 ? "word" : "words"}
                      {f.known > 0 ? ` · ${f.known} known` : ""}
                    </p>
                  </div>
                  <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-surface">
                    <div
                      className="h-full rounded-full bg-correct transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </main>
      </div>
    );
  }

  // Step 2: Study Preview (review words, translations & definitions before starting)
  if (stage === "preview") {
    return (
      <div className="flex min-h-screen flex-col bg-bg">
        <TopNav />
        <main className="mx-auto w-full max-w-[820px] flex-1 px-8 py-12">
          <button
            type="button"
            onClick={() => {
              if (folders.length > 0 && safeMode !== "weak") {
                setStage("pick-folder");
              } else {
                router.push("/dashboard");
              }
            }}
            className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-text-subtle hover:text-text"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>
              {folders.length > 0 && safeMode !== "weak"
                ? "Choose another folder"
                : "Back to dashboard"}
            </span>
          </button>

          <div className="flex items-end justify-between gap-6 border-b border-border pb-7">
            <div>
              <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
                {modeLabel} · Prepare
              </p>
              <h1 className="mt-1.5 font-serif text-[40px] font-medium leading-tight tracking-[-0.02em] text-text">
                {selectedFolderName}
              </h1>
              <p className="mt-1.5 text-[14px] text-text-muted tabular-nums">
                {previewWords.length}{" "}
                {previewWords.length === 1 ? "word" : "words"} · Press{" "}
                <span className="kbd mx-0.5">↵</span> when ready to train
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowTranslations((v) => !v)}
                className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-border-strong bg-surface-elevated px-4 text-[13px] font-medium text-text hover:bg-surface"
              >
                {showTranslations ? (
                  <>
                    <EyeOff className="h-4 w-4 text-text-subtle" />
                    <span>Hide answers</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4 text-text-subtle" />
                    <span>Show answers</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleStartFromPreview}
                className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-accent px-6 text-[14px] font-medium text-accent-fg transition-opacity hover:opacity-90"
              >
                <span>I’m ready — Start</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Clean study list */}
          <div className="mt-7 overflow-hidden rounded-[12px] border border-border bg-surface-elevated">
            {previewWords.map((w, idx) => (
              <div
                key={w.id}
                className={`grid grid-cols-[200px_1fr] gap-6 px-6 py-4.5 ${
                  idx > 0 ? "border-t border-border" : ""
                }`}
              >
                <div>
                  <p className="font-serif text-[22px] font-medium leading-tight text-text">
                    {w.english}
                  </p>
                  <p className="mt-1 text-[11px] text-text-subtle">
                    <span className="uppercase tracking-[0.08em]">
                      {w.partOfSpeech}
                    </span>
                    {w.ipa && (
                      <span className="ml-2 font-mono">{w.ipa}</span>
                    )}
                  </p>
                </div>

                <div
                  className={`transition-opacity duration-150 ${
                    showTranslations ? "opacity-100" : "opacity-0 select-none"
                  }`}
                >
                  <p className="text-[16px] font-medium text-text">
                    {w.russian}
                  </p>
                  <p className="mt-1 text-[14px] leading-[1.5] text-text-muted">
                    {w.definition}
                  </p>
                  {w.example && (
                    <p className="mt-1 text-[13px] italic text-text-subtle">
                      “{w.example}”
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={handleStartFromPreview}
              className="inline-flex h-12 items-center gap-2 rounded-[10px] bg-accent px-7 text-[15px] font-medium text-accent-fg transition-opacity hover:opacity-90"
            >
              <span>I’m ready — Start training</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </main>
      </div>
    );
  }

  // Step 3: Distraction-free Focus Mode session
  if (!currentExercise) return null;

  const progressPct =
    totalExercises > 0
      ? Math.min(100, Math.round((currentIndex / totalExercises) * 100))
      : 0;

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
            {!isGuest && selectedFolderName ? ` · ${selectedFolderName}` : ""}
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
