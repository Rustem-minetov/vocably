"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Loader2, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { TopNav } from "@/components/TopNav";
import { GameFocusShell } from "@/components/games/GameFocusShell";
import { GameSourceSelector } from "@/components/games/GameSourceSelector";
import {
  computeAccuracy,
  computeWPM,
  selectWordsForGameSource,
} from "@/lib/games/engine";
import { playGameTone } from "@/lib/games/sound";
import type {
  GameBatch,
  GameSourceSelection,
  GameWord,
  MissedGameWord,
  SprintMode,
  SprintPromptMode,
} from "@/lib/games/types";
import { shuffle } from "@/lib/modes/registry";
import type { PracticeWord } from "@/lib/modes/types";

type Phase = "setup" | "playing" | "results";

const DURATION_OPTIONS: SprintMode[] = ["30", "60", "90"];
const PENALTY_SEC = 2;

export function SpellingSprintClient() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("setup");
  const [loading, setLoading] = useState(true);

  const [allWords, setAllWords] = useState<PracticeWord[]>([]);
  const [batches, setBatches] = useState<GameBatch[]>([]);
  const [weakCount, setWeakCount] = useState(0);

  const [mode, setMode] = useState<SprintMode>("60");
  const [promptMode, setPromptMode] = useState<SprintPromptMode>("alternate");
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [source, setSource] = useState<GameSourceSelection>({
    type: "all",
    batchIndices: [],
  });
  const [sourceLabel, setSourceLabel] = useState("All words");

  // Active game state
  const [queue, setQueue] = useState<GameWord[]>([]);
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const [remainingMs, setRemainingMs] = useState(60_000);
  const [totalMs, setTotalMs] = useState(60_000);
  const [paused, setPaused] = useState(false);
  const [feedback, setFeedback] = useState<
    null | { kind: "correct" } | { kind: "wrong"; answer: string }
  >(null);

  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [correctChars, setCorrectChars] = useState(0);
  const [typoCount, setTypoCount] = useState(0);
  const [missedWords, setMissedWords] = useState<MissedGameWord[]>([]);
  const [isNewBest, setIsNewBest] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const wordStartRef = useRef<number>(Date.now());
  const finishedRef = useRef(false);
  const statsRef = useRef({
    correctCount: 0,
    wrongCount: 0,
    correctChars: 0,
    typoCount: 0,
    missedWords: [] as MissedGameWord[],
  });

  useEffect(() => {
    statsRef.current = {
      correctCount,
      wrongCount,
      correctChars,
      typoCount,
      missedWords,
    };
  }, [correctCount, wrongCount, correctChars, typoCount, missedWords]);

  useEffect(() => {
    Promise.all([
      fetch("/api/practice/words", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/games", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([pData, gData]) => {
        setAllWords(pData.words ?? []);
        setBatches(gData.batches ?? []);
        setWeakCount(gData.weakCount ?? 0);
        if (
          gData.sprintPromptMode === "russian" ||
          gData.sprintPromptMode === "definition" ||
          gData.sprintPromptMode === "alternate"
        ) {
          setPromptMode(gData.sprintPromptMode);
        }
        setSoundEnabled(Boolean(gData.soundEnabled));
      })
      .finally(() => setLoading(false));
  }, []);

  const finishGame = useCallback(async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const s = statsRef.current;
    const durationSec = Math.max(1, Number(mode));
    const total = s.correctCount + s.wrongCount;
    const wpm = computeWPM(s.correctChars, durationSec);
    const accuracy = computeAccuracy(s.correctCount, total);

    setPhase("results");

    try {
      const res = await fetch("/api/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: "sprint",
          mode,
          sourceLabel,
          score: s.correctCount,
          wpm,
          accuracy,
          correctCount: s.correctCount,
          wrongCount: s.wrongCount,
          typoCount: s.typoCount,
          durationSec,
          missedWords: s.missedWords,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setIsNewBest(Boolean(data.isNewBest));
      }
    } catch {
      // non-blocking
    }
  }, [mode, sourceLabel]);

  // Timer loop
  useEffect(() => {
    if (phase !== "playing" || paused) return;
    const tickMs = 100;
    const id = setInterval(() => {
      setRemainingMs((prev) => {
        const next = Math.max(0, prev - tickMs);
        if (next === 0) {
          clearInterval(id);
          finishGame();
        }
        return next;
      });
    }, tickMs);
    return () => clearInterval(id);
  }, [phase, paused, finishGame]);

  useEffect(() => {
    if (phase === "playing" && !paused) {
      inputRef.current?.focus();
    }
  }, [phase, paused, idx]);

  const startGame = () => {
    const picked = selectWordsForGameSource(allWords, source, batches);
    if (picked.words.length === 0) return;

    const ms = Number(mode) * 1000;
    setQueue(shuffle(picked.words));
    setSourceLabel(picked.label);
    setIdx(0);
    setInput("");
    setTotalMs(ms);
    setRemainingMs(ms);
    setPaused(false);
    setFeedback(null);
    setCorrectCount(0);
    setWrongCount(0);
    setCorrectChars(0);
    setTypoCount(0);
    setMissedWords([]);
    setIsNewBest(false);
    finishedRef.current = false;
    wordStartRef.current = Date.now();
    setPhase("playing");
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ soundEnabled: next }),
    }).catch(() => undefined);
  };

  const currentWord = queue.length > 0 ? queue[idx % queue.length] : null;
  const showRussian =
    promptMode === "russian"
      ? true
      : promptMode === "definition"
      ? false
      : idx % 2 === 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWord || paused || feedback?.kind === "wrong") return;
    const typed = input.trim();
    if (!typed) return;

    const responseMs = Math.max(100, Date.now() - wordStartRef.current);
    const isExact = typed.toLowerCase() === currentWord.english.toLowerCase();

    // Feed weak-word tracking WITHOUT altering SM-2 schedule on correct answers
    fetch("/api/practice/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        wordId: currentWord.id,
        outcome: isExact ? "correct" : "wrong",
        exerciseKind: "spelling",
        responseMs,
        typedSpelling: isExact ? undefined : typed,
        preserveScheduleOnCorrect: true,
      }),
    }).catch(() => undefined);

    if (isExact) {
      playGameTone("correct", soundEnabled);
      setCorrectCount((c) => c + 1);
      setCorrectChars((c) => c + currentWord.english.length + 1);
      setFeedback({ kind: "correct" });
      setInput("");
      setIdx((i) => i + 1);
      wordStartRef.current = Date.now();
      setTimeout(() => setFeedback(null), 160);
    } else {
      playGameTone("wrong", soundEnabled);
      setWrongCount((w) => w + 1);
      setTypoCount((t) => t + 1);
      setMissedWords((prev) => [
        ...prev,
        {
          wordId: currentWord.id,
          english: currentWord.english,
          russian: currentWord.russian,
          definition: currentWord.definition,
          typed,
        },
      ]);
      setRemainingMs((prev) => Math.max(0, prev - PENALTY_SEC * 1000));
      setFeedback({ kind: "wrong", answer: currentWord.english });
      setTimeout(() => {
        setFeedback(null);
        setInput("");
        setIdx((i) => i + 1);
        wordStartRef.current = Date.now();
      }, 650);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-bg">
        <TopNav />
        <div className="flex flex-1 items-center justify-center text-[14px] text-text-subtle">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading Spelling Sprint…
        </div>
      </div>
    );
  }

  if (phase === "setup") {
    return (
      <div className="flex min-h-screen flex-col bg-bg">
        <TopNav />
        <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-center px-8 py-14">
          <Link
            href="/games"
            className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-text-subtle hover:text-text"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Games</span>
          </Link>

          <div className="rounded-[12px] border border-border bg-surface-elevated p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="font-serif text-[36px] font-medium leading-tight tracking-[-0.02em] text-text">
                  Spelling Sprint
                </h1>
                <p className="mt-1.5 text-[15px] text-text-muted">
                  Type the exact English word before time runs out. Mistakes cost{" "}
                  {PENALTY_SEC} seconds.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundEnabled ? "Mute sounds" : "Enable sounds"}
                title={soundEnabled ? "Sound on" : "Sound off"}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-border bg-bg text-text-subtle hover:text-text"
              >
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="mt-7 flex flex-col gap-6">
              <div>
                <p className="mb-2.5 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
                  Duration
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {DURATION_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setMode(d)}
                      className={`h-11 rounded-[10px] border text-[14px] font-medium tabular-nums transition-colors ${
                        mode === d
                          ? "border-text bg-surface text-text"
                          : "border-border bg-bg text-text-muted hover:border-border-strong hover:text-text"
                      }`}
                    >
                      {d} seconds
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2.5 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
                  Prompt cue
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: "alternate", label: "Alternate" },
                      { id: "russian", label: "Russian" },
                      { id: "definition", label: "Definition" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setPromptMode(opt.id);
                        fetch("/api/settings", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ sprintPromptMode: opt.id }),
                        }).catch(() => undefined);
                      }}
                      className={`h-10 rounded-[10px] border text-[13px] font-medium transition-colors ${
                        promptMode === opt.id
                          ? "border-text bg-surface text-text"
                          : "border-border bg-bg text-text-muted hover:border-border-strong hover:text-text"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <GameSourceSelector
                batches={batches}
                totalWords={allWords.length}
                weakCount={weakCount}
                value={source}
                onChange={setSource}
              />

              <button
                type="button"
                disabled={allWords.length === 0}
                onClick={startGame}
                className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-accent text-[15px] font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
              >
                <span>Start sprint</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (phase === "playing" && currentWord) {
    const secsLeft = Math.ceil(remainingMs / 1000);
    const pct = totalMs > 0 ? (remainingMs / totalMs) * 100 : 0;

    return (
      <GameFocusShell
        progressPct={pct}
        label="Spelling Sprint"
        meta={`${secsLeft}s · ${correctCount} exact`}
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
        onExit={() => router.push("/games")}
      >
        <div className="mx-auto flex w-full max-w-[660px] flex-col items-center text-center">
          <div className="mb-8 flex items-center gap-6 font-mono text-[13px] tabular-nums text-text-subtle">
            <span>{secsLeft}s</span>
            <span>·</span>
            <span>{correctCount} correct</span>
          </div>

          <span className="mb-3 text-[11px] font-medium uppercase tracking-[0.12em] text-text-subtle">
            {currentWord.partOfSpeech}
          </span>

          <h1
            className={
              showRussian
                ? "font-serif text-[44px] font-medium leading-[1.15] tracking-[-0.02em] text-text"
                : "max-w-[560px] font-serif text-[28px] font-medium leading-[1.35] text-text"
            }
          >
            {showRussian ? currentWord.russian : currentWord.definition}
          </h1>

          <form onSubmit={handleSubmit} className="mt-10 w-full max-w-[440px]">
            <motion.div
              animate={
                feedback?.kind === "wrong"
                  ? { x: [0, -6, 6, -4, 4, 0] }
                  : { x: 0 }
              }
              transition={{ duration: 0.22 }}
              className={`rounded-[12px] border transition-colors duration-150 ${
                feedback?.kind === "correct"
                  ? "border-correct-border bg-correct-bg/60"
                  : feedback?.kind === "wrong"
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
                value={input}
                onChange={(e) => {
                  if (e.target.value.length < input.length) {
                    setTypoCount((t) => t + 1);
                  }
                  setInput(e.target.value);
                }}
                placeholder="Type exact spelling…"
                className="w-full bg-transparent px-5 py-4 text-center font-serif text-[28px] text-text placeholder:font-sans placeholder:text-[16px] placeholder:text-text-subtle focus:outline-none"
              />
            </motion.div>

            <div className="mt-5 flex h-8 items-center justify-center text-[14px]">
              {feedback?.kind === "wrong" ? (
                <span className="font-medium text-incorrect">
                  Correct: <span className="font-serif text-[18px]">{feedback.answer}</span>{" "}
                  <span className="ml-1 font-mono text-[12px]">−{PENALTY_SEC}s</span>
                </span>
              ) : (
                <span className="text-[12px] text-text-subtle">
                  Press <span className="kbd mx-0.5">↵</span> to submit
                </span>
              )}
            </div>
          </form>
        </div>
      </GameFocusShell>
    );
  }

  // Results
  const durationSec = Math.max(1, Number(mode));
  const total = correctCount + wrongCount;
  const wpm = computeWPM(correctChars, durationSec);
  const accuracy = computeAccuracy(correctCount, total);

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />
      <main className="mx-auto w-full max-w-[720px] flex-1 px-8 py-14">
        <div className="text-center">
          <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
            Spelling Sprint · {mode}s · {sourceLabel}
          </p>
          <h1 className="mt-2 font-serif text-[50px] font-medium leading-none tabular-nums tracking-[-0.025em] text-text">
            {correctCount} words
          </h1>
          {isNewBest && (
            <p className="mt-2.5 text-[13px] font-medium text-correct">
              New personal best
            </p>
          )}
        </div>

        <div className="mt-10 grid grid-cols-3 gap-4">
          <div className="rounded-[12px] border border-border bg-surface-elevated p-5 text-center">
            <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-text-subtle">
              WPM
            </span>
            <p className="mt-1.5 font-serif text-[30px] font-medium tabular-nums text-text">
              {wpm}
            </p>
          </div>
          <div className="rounded-[12px] border border-border bg-surface-elevated p-5 text-center">
            <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-text-subtle">
              Accuracy
            </span>
            <p className="mt-1.5 font-serif text-[30px] font-medium tabular-nums text-text">
              {accuracy}%
            </p>
          </div>
          <div className="rounded-[12px] border border-border bg-surface-elevated p-5 text-center">
            <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-text-subtle">
              Missed
            </span>
            <p className="mt-1.5 font-serif text-[30px] font-medium tabular-nums text-text">
              {wrongCount}
            </p>
          </div>
        </div>

        {missedWords.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-3 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
              Missed words
            </h2>
            <div className="overflow-hidden rounded-[12px] border border-border bg-surface-elevated">
              {missedWords.map((m, i) => (
                <div
                  key={`${m.wordId}-${i}`}
                  className={`flex items-baseline justify-between gap-6 px-5 py-3.5 ${
                    i > 0 ? "border-t border-border" : ""
                  }`}
                >
                  <div>
                    <span className="font-serif text-[19px] font-medium text-text">
                      {m.english}
                    </span>
                    <span className="ml-2.5 text-[13px] text-text-muted">
                      {m.russian}
                    </span>
                  </div>
                  <code className="rounded bg-incorrect-bg px-2 py-0.5 font-mono text-[12px] text-incorrect">
                    {m.typed}
                  </code>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="mt-10 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={startGame}
            className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-accent px-6 text-[14px] font-medium text-accent-fg hover:opacity-90"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play again</span>
          </button>
          <Link
            href="/games"
            className="inline-flex h-11 items-center rounded-[10px] border border-border-strong bg-surface-elevated px-5 text-[14px] font-medium text-text hover:bg-surface"
          >
            Back to Games
          </Link>
        </div>
      </main>
    </div>
  );
}
