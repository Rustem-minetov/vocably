"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Flame, Loader2, Share2, Volume2, VolumeX } from "lucide-react";
import { TopNav } from "@/components/TopNav";
import { GameFocusShell } from "@/components/games/GameFocusShell";
import {
  formatDailyShareText,
  type DailyWordItem,
} from "@/lib/games/engine";
import { playGameTone } from "@/lib/games/sound";

interface DailyAttemptRecord {
  dateKey: string;
  score: number;
  totalItems: number;
  durationSec: number;
  pattern: string;
}

type Phase = "loading" | "setup" | "playing" | "done";

export function DailyChallengeClient() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("loading");
  const [dateKey, setDateKey] = useState("");
  const [words, setWords] = useState<DailyWordItem[]>([]);
  const [streakCurrent, setStreakCurrent] = useState(0);
  const [streakLongest, setStreakLongest] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [attempt, setAttempt] = useState<DailyAttemptRecord | null>(null);

  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const [paused, setPaused] = useState(false);
  const [feedback, setFeedback] = useState<null | { correct: boolean; answer: string }>(null);
  const [results, setResults] = useState<
    Array<{ english: string; typed: string; correct: boolean; responseMs: number }>
  >([]);
  const [copied, setCopied] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const gameStartRef = useRef<number>(Date.now());
  const wordStartRef = useRef<number>(Date.now());

  useEffect(() => {
    fetch("/api/games/daily", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setDateKey(data.dateKey ?? "");
        setStreakCurrent(data.streakCurrent ?? 0);
        setStreakLongest(data.streakLongest ?? 0);
        setSoundEnabled(Boolean(data.soundEnabled));
        if (data.completedToday && data.attempt) {
          setAttempt(data.attempt);
          setPhase("done");
        } else {
          setWords(data.words ?? []);
          setPhase("setup");
        }
      });
  }, []);

  useEffect(() => {
    if (phase === "playing" && !paused && !feedback) {
      inputRef.current?.focus();
    }
  }, [phase, paused, feedback, idx]);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ soundEnabled: next }),
    }).catch(() => undefined);
  };

  const handleStart = () => {
    setIdx(0);
    setInput("");
    setResults([]);
    setFeedback(null);
    setPaused(false);
    gameStartRef.current = Date.now();
    wordStartRef.current = Date.now();
    setPhase("playing");
  };

  const finishDaily = async (
    finalResults: Array<{
      english: string;
      typed: string;
      correct: boolean;
      responseMs: number;
    }>
  ) => {
    const durationSec = Math.max(
      1,
      Math.round((Date.now() - gameStartRef.current) / 1000)
    );
    const pattern = finalResults.map((r) => (r.correct ? "1" : "0")).join("");
    const score = finalResults.filter((r) => r.correct).length;

    // Optimistic results display
    setAttempt({
      dateKey,
      score,
      totalItems: finalResults.length,
      durationSec,
      pattern,
    });
    setPhase("done");

    try {
      const res = await fetch("/api/games/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dateKey,
          durationSec,
          results: finalResults,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAttempt(data.attempt);
        setStreakCurrent(data.streakCurrent);
        setStreakLongest(data.streakLongest);
      }
    } catch {
      // non-blocking
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const current = words[idx];
    if (!current || paused || feedback) return;
    const typed = input.trim();
    if (!typed) return;

    const correct = typed.toLowerCase() === current.english.toLowerCase();
    const responseMs = Math.max(100, Date.now() - wordStartRef.current);
    playGameTone(correct ? "correct" : "wrong", soundEnabled);

    const nextResults = [
      ...results,
      { english: current.english, typed, correct, responseMs },
    ];
    setResults(nextResults);
    setFeedback({ correct, answer: current.english });

    setTimeout(() => {
      setFeedback(null);
      setInput("");
      if (idx + 1 >= words.length) {
        finishDaily(nextResults);
      } else {
        setIdx((i) => i + 1);
        wordStartRef.current = Date.now();
      }
    }, correct ? 320 : 750);
  };

  const handleShare = async () => {
    if (!attempt) return;
    const text = formatDailyShareText(
      attempt.dateKey,
      attempt.score,
      attempt.totalItems,
      attempt.durationSec,
      attempt.pattern
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback noop
    }
  };

  if (phase === "loading") {
    return (
      <div className="flex min-h-screen flex-col bg-bg">
        <TopNav />
        <div className="flex flex-1 items-center justify-center text-[14px] text-text-subtle">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading today’s challenge…
        </div>
      </div>
    );
  }

  if (phase === "setup") {
    return (
      <div className="flex min-h-screen flex-col bg-bg">
        <TopNav />
        <main className="mx-auto flex w-full max-w-[540px] flex-1 flex-col justify-center px-8 py-14">
          <Link
            href="/games"
            className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-text-subtle hover:text-text"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Games</span>
          </Link>

          <div className="rounded-[12px] border border-border bg-surface-elevated p-8 text-center">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-[12px] text-text-subtle">
                {dateKey}
              </span>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[12px] font-medium text-text-muted tabular-nums">
                  <Flame className="h-3.5 w-3.5" />
                  {streakCurrent}d streak
                </span>
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={soundEnabled ? "Mute sounds" : "Enable sounds"}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-subtle hover:bg-surface hover:text-text"
                >
                  {soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <h1 className="mt-2 font-serif text-[38px] font-medium leading-tight tracking-[-0.02em] text-text">
              Daily Challenge
            </h1>
            <p className="mx-auto mt-2.5 max-w-[380px] text-[15px] leading-[1.6] text-text-muted">
              Ten fixed words from the core vocabulary, the same for everyone
              today. One attempt per day.
            </p>

            <button
              type="button"
              onClick={handleStart}
              className="mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-accent text-[15px] font-medium text-accent-fg hover:opacity-90"
            >
              <span>Start today’s 10 words</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (phase === "playing" && words[idx]) {
    const current = words[idx];
    const progressPct = (idx / words.length) * 100;
    const isDef = current.challengeKind === "spelling_def";
    const eyebrow =
      current.challengeKind === "typing_ru"
        ? "Type from translation"
        : isDef
        ? "Spelling from definition"
        : "Spelling from translation";

    return (
      <GameFocusShell
        progressPct={progressPct}
        label="Daily Challenge"
        meta={`${idx + 1} / ${words.length}`}
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
        onExit={() => router.push("/games")}
      >
        <div className="mx-auto flex w-full max-w-[660px] flex-col items-center text-center">
          <span className="mb-3 text-[11px] font-medium uppercase tracking-[0.12em] text-text-subtle">
            {eyebrow} · {current.partOfSpeech}
          </span>

          <h1
            className={
              isDef
                ? "max-w-[560px] font-serif text-[28px] font-medium leading-[1.35] text-text"
                : "font-serif text-[44px] font-medium leading-[1.15] tracking-[-0.02em] text-text"
            }
          >
            {isDef ? current.definition : current.russian}
          </h1>

          <form onSubmit={handleSubmit} className="mt-10 w-full max-w-[440px]">
            <motion.div
              animate={
                feedback && !feedback.correct
                  ? { x: [0, -6, 6, -4, 4, 0] }
                  : { x: 0 }
              }
              transition={{ duration: 0.22 }}
              className={`rounded-[12px] border transition-colors duration-150 ${
                feedback?.correct
                  ? "border-correct-border bg-correct-bg/60"
                  : feedback && !feedback.correct
                  ? "border-incorrect-border bg-incorrect-bg/60"
                  : "border-border-strong bg-surface-elevated focus-within:border-text"
              }`}
            >
              <input
                ref={inputRef}
                type="text"
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                disabled={Boolean(feedback)}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type the English word…"
                className="w-full bg-transparent px-5 py-4 text-center font-serif text-[28px] text-text placeholder:font-sans placeholder:text-[16px] placeholder:text-text-subtle focus:outline-none disabled:cursor-default"
              />
            </motion.div>

            <div className="mt-5 flex h-8 items-center justify-center text-[14px]">
              {feedback && !feedback.correct ? (
                <span className="font-medium text-incorrect">
                  Correct: <span className="font-serif text-[18px]">{feedback.answer}</span>
                </span>
              ) : (
                <span className="text-[12px] text-text-subtle">
                  {idx + 1} / {words.length} · Press <span className="kbd mx-0.5">↵</span>
                </span>
              )}
            </div>
          </form>
        </div>
      </GameFocusShell>
    );
  }

  // Completed / "Come back tomorrow" state (no replay button)
  const mins = attempt ? Math.floor(attempt.durationSec / 60) : 0;
  const secs = attempt ? String(attempt.durationSec % 60).padStart(2, "0") : "00";

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />
      <main className="mx-auto flex w-full max-w-[540px] flex-1 flex-col justify-center px-8 py-14 text-center">
        <div className="rounded-[12px] border border-border bg-surface-elevated p-9">
          <p className="font-mono text-[12px] text-text-subtle">
            Daily Challenge · {attempt?.dateKey ?? dateKey}
          </p>
          <h1 className="mt-3 font-serif text-[48px] font-medium leading-none tabular-nums tracking-[-0.025em] text-text">
            {attempt?.score ?? 0} / {attempt?.totalItems ?? 10}
          </h1>
          <p className="mt-2.5 text-[14px] text-text-muted tabular-nums">
            Time: {mins}:{secs} · Streak: {streakCurrent} day
            {streakCurrent === 1 ? "" : "s"} (best {streakLongest})
          </p>

          {/* Colored squares pattern — no words revealed */}
          {attempt?.pattern && (
            <div
              className="my-7 flex items-center justify-center gap-1.5"
              aria-label="Daily result pattern"
            >
              {attempt.pattern.split("").map((ch, i) => (
                <span
                  key={i}
                  className={`h-6 w-6 rounded-[5px] border ${
                    ch === "1"
                      ? "border-correct-border bg-correct"
                      : "border-incorrect-border bg-incorrect"
                  }`}
                />
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-accent text-[14px] font-medium text-accent-fg hover:opacity-90"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                <span>Copied result</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" />
                <span>Share</span>
              </>
            )}
          </button>

          <p className="mt-6 text-[14px] text-text-subtle">
            Come back tomorrow for a fresh set of 10 words.
          </p>

          <Link
            href="/games"
            className="mt-4 inline-block text-[13px] text-text-muted underline decoration-border-strong underline-offset-4 hover:text-text"
          >
            Back to Games
          </Link>
        </div>
      </main>
    </div>
  );
}
