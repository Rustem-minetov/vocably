"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  SpeedMode,
} from "@/lib/games/types";
import { shuffle } from "@/lib/modes/registry";
import type { PracticeWord } from "@/lib/modes/types";

type Phase = "setup" | "playing" | "results";
const LINE_SIZE = 6;

const MODE_OPTIONS: Array<{ id: SpeedMode; label: string }> = [
  { id: "time_60", label: "60 seconds" },
  { id: "words_25", label: "25 words" },
  { id: "words_50", label: "50 words" },
];

export function SpeedTypingClient() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("setup");
  const [loading, setLoading] = useState(true);

  const [allWords, setAllWords] = useState<PracticeWord[]>([]);
  const [batches, setBatches] = useState<GameBatch[]>([]);
  const [weakCount, setWeakCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const [mode, setMode] = useState<SpeedMode>("time_60");
  const [source, setSource] = useState<GameSourceSelection>({
    type: "all",
    batchIndices: [],
  });
  const [sourceLabel, setSourceLabel] = useState("All words");

  // Active state
  const [words, setWords] = useState<GameWord[]>([]);
  const [wordIdx, setWordIdx] = useState(0);
  const [typed, setTyped] = useState("");
  const [paused, setPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [wordResults, setWordResults] = useState<Record<number, "ok" | "bad">>({});

  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [correctChars, setCorrectChars] = useState(0);
  const [typoCount, setTypoCount] = useState(0);
  const [missedWords, setMissedWords] = useState<MissedGameWord[]>([]);
  const [isNewBest, setIsNewBest] = useState(false);
  const [previousBest, setPreviousBest] = useState<{
    wpm: number;
    accuracy: number;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const wordStartRef = useRef<number>(Date.now());
  const startedTypingRef = useRef(false);
  const finishedRef = useRef(false);

  const statsRef = useRef({
    correctCount: 0,
    wrongCount: 0,
    correctChars: 0,
    typoCount: 0,
    elapsedSec: 0,
    missedWords: [] as MissedGameWord[],
  });

  useEffect(() => {
    statsRef.current = {
      correctCount,
      wrongCount,
      correctChars,
      typoCount,
      elapsedSec,
      missedWords,
    };
  }, [correctCount, wrongCount, correctChars, typoCount, elapsedSec, missedWords]);

  useEffect(() => {
    Promise.all([
      fetch("/api/practice/words", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/games", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([pData, gData]) => {
        setAllWords(pData.words ?? []);
        setBatches(gData.batches ?? []);
        setWeakCount(gData.weakCount ?? 0);
        setSoundEnabled(Boolean(gData.soundEnabled));
      })
      .finally(() => setLoading(false));
  }, []);

  const targetWordCount =
    mode === "words_25" ? 25 : mode === "words_50" ? 50 : null;

  const finishGame = useCallback(async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const s = statsRef.current;
    const finalElapsed = Math.max(1, mode === "time_60" ? 60 : Math.round(s.elapsedSec));
    const total = s.correctCount + s.wrongCount;
    const wpm = computeWPM(s.correctChars, finalElapsed);
    const accuracy = computeAccuracy(s.correctCount, total);

    setPhase("results");

    try {
      const res = await fetch("/api/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: "speed",
          mode,
          sourceLabel,
          score: s.correctCount,
          wpm,
          accuracy,
          correctCount: s.correctCount,
          wrongCount: s.wrongCount,
          typoCount: s.typoCount,
          durationSec: finalElapsed,
          missedWords: s.missedWords,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setIsNewBest(Boolean(data.isNewBest));
        setPreviousBest(data.previousBest ?? null);
      }
    } catch {
      // non-blocking
    }
  }, [mode, sourceLabel]);

  // Timer loop
  useEffect(() => {
    if (phase !== "playing" || paused) return;
    const tick = 0.1;
    const id = setInterval(() => {
      if (!startedTypingRef.current) return;
      setElapsedSec((prev) => {
        const next = Math.round((prev + tick) * 10) / 10;
        if (mode === "time_60" && next >= 60) {
          clearInterval(id);
          statsRef.current.elapsedSec = 60;
          finishGame();
          return 60;
        }
        return next;
      });
    }, 100);
    return () => clearInterval(id);
  }, [phase, paused, mode, finishGame]);

  useEffect(() => {
    if (phase === "playing" && !paused) {
      inputRef.current?.focus();
    }
  }, [phase, paused]);

  const startGame = () => {
    const picked = selectWordsForGameSource(allWords, source, batches);
    if (picked.words.length === 0) return;

    const needed = targetWordCount ?? 160;
    const built: GameWord[] = [];
    while (built.length < needed) {
      built.push(...shuffle(picked.words));
    }

    setWords(built.slice(0, needed));
    setSourceLabel(picked.label);
    setWordIdx(0);
    setTyped("");
    setPaused(false);
    setElapsedSec(0);
    setWordResults({});
    setCorrectCount(0);
    setWrongCount(0);
    setCorrectChars(0);
    setTypoCount(0);
    setMissedWords([]);
    setIsNewBest(false);
    setPreviousBest(null);
    startedTypingRef.current = false;
    finishedRef.current = false;
    wordStartRef.current = Date.now();
    setPhase("playing");
  };

  const commitCurrentWord = (rawValue: string) => {
    const current = words[wordIdx];
    if (!current || paused) return;
    const value = rawValue.trim();
    if (!value) return;

    const isExact = value === current.english;
    const responseMs = Math.max(100, Date.now() - wordStartRef.current);

    fetch("/api/practice/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        wordId: current.id,
        outcome: isExact ? "correct" : "wrong",
        exerciseKind: "spelling",
        responseMs,
        typedSpelling: isExact ? undefined : value,
        preserveScheduleOnCorrect: true,
      }),
    }).catch(() => undefined);

    setWordResults((prev) => ({ ...prev, [wordIdx]: isExact ? "ok" : "bad" }));

    if (isExact) {
      playGameTone("correct", soundEnabled);
      setCorrectCount((c) => c + 1);
      setCorrectChars((c) => c + current.english.length + 1);
    } else {
      playGameTone("wrong", soundEnabled);
      setWrongCount((w) => w + 1);
      setTypoCount((t) => t + 1);
      setMissedWords((prev) => [
        ...prev,
        {
          wordId: current.id,
          english: current.english,
          russian: current.russian,
          definition: current.definition,
          typed: value,
        },
      ]);
    }

    const nextIdx = wordIdx + 1;
    setTyped("");
    setWordIdx(nextIdx);
    wordStartRef.current = Date.now();

    if (targetWordCount !== null && nextIdx >= targetWordCount) {
      finishGame();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!startedTypingRef.current && val.length > 0) {
      startedTypingRef.current = true;
      wordStartRef.current = Date.now();
    }

    if (val.endsWith(" ")) {
      commitCurrentWord(val);
      return;
    }

    const current = words[wordIdx];
    if (current && val.length > typed.length) {
      const chIdx = val.length - 1;
      if (val[chIdx] !== current.english[chIdx]) {
        setTypoCount((t) => t + 1);
      }
    }
    setTyped(val);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitCurrentWord(typed);
    }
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

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-bg">
        <TopNav />
        <div className="flex flex-1 items-center justify-center text-[14px] text-text-subtle">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading Speed Typing…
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
                  Speed Typing
                </h1>
                <p className="mt-1.5 text-[15px] text-text-muted">
                  Type each word exactly as shown. Press Space or Enter to move
                  to the next word.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundEnabled ? "Mute sounds" : "Enable sounds"}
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
                  Mode
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {MODE_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`h-11 rounded-[10px] border text-[14px] font-medium transition-colors ${
                        mode === m.id
                          ? "border-text bg-surface text-text"
                          : "border-border bg-bg text-text-muted hover:border-border-strong hover:text-text"
                      }`}
                    >
                      {m.label}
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
                <span>Start typing</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (phase === "playing") {
    const lineStart = Math.floor(wordIdx / LINE_SIZE) * LINE_SIZE;
    const lineWords = words.slice(lineStart, lineStart + LINE_SIZE);
    const liveWpm = computeWPM(correctChars, elapsedSec);

    const progressPct =
      mode === "time_60"
        ? ((60 - elapsedSec) / 60) * 100
        : (wordIdx / (targetWordCount ?? 25)) * 100;

    return (
      <GameFocusShell
        progressPct={progressPct}
        label="Speed Typing"
        meta={
          mode === "time_60"
            ? `${Math.max(0, Math.ceil(60 - elapsedSec))}s · ${liveWpm} WPM`
            : `${wordIdx}/${targetWordCount} · ${liveWpm} WPM`
        }
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
        onExit={() => router.push("/games")}
      >
        <div
          className="mx-auto flex w-full max-w-[820px] flex-col items-center text-center"
          onClick={() => inputRef.current?.focus()}
        >
          <div className="mb-10 flex items-center gap-6 font-mono text-[13px] tabular-nums text-text-subtle">
            <span>
              {mode === "time_60"
                ? `${Math.max(0, Math.ceil(60 - elapsedSec))}s`
                : `${wordIdx} / ${targetWordCount}`}
            </span>
            <span>·</span>
            <span>{liveWpm} WPM</span>
          </div>

          {/* Short line of 6 words with character-level highlighting & thin caret */}
          <div className="flex flex-wrap items-baseline justify-center gap-x-7 gap-y-4 font-serif text-[40px] font-medium leading-[1.35] tracking-[-0.015em]">
            {lineWords.map((w, localIdx) => {
              const globalIdx = lineStart + localIdx;
              const isCurrent = globalIdx === wordIdx;
              const status = wordResults[globalIdx];

              if (!isCurrent) {
                return (
                  <span
                    key={`${w.id}-${globalIdx}`}
                    className={
                      status === "ok"
                        ? "text-text"
                        : status === "bad"
                        ? "text-incorrect underline decoration-incorrect/50 underline-offset-8"
                        : "text-text-subtle/75"
                    }
                  >
                    {w.english}
                  </span>
                );
              }

              const extraChars =
                typed.length > w.english.length
                  ? typed.slice(w.english.length)
                  : "";

              return (
                <span key={`${w.id}-${globalIdx}`} className="relative inline-flex">
                  {w.english.split("").map((ch, ci) => {
                    const hasTyped = ci < typed.length;
                    const matches = hasTyped && typed[ci] === ch;
                    const showCaret = ci === typed.length;
                    return (
                      <span
                        key={ci}
                        className={`relative ${
                          !hasTyped
                            ? "text-text-subtle/75"
                            : matches
                            ? "text-text"
                            : "text-incorrect"
                        }`}
                      >
                        {showCaret && (
                          <span
                            aria-hidden="true"
                            className="absolute -left-[1px] top-[0.14em] h-[0.95em] w-[2px] rounded-full bg-text"
                          />
                        )}
                        {ch}
                      </span>
                    );
                  })}
                  {extraChars && (
                    <span className="text-incorrect">{extraChars}</span>
                  )}
                  {typed.length >= w.english.length && (
                    <span
                      aria-hidden="true"
                      className="ml-[1px] inline-block h-[0.95em] w-[2px] self-center rounded-full bg-text"
                    />
                  )}
                </span>
              );
            })}
          </div>

          {/* Quiet translation cue for active word */}
          {words[wordIdx] && (
            <p className="mt-8 text-[14px] text-text-subtle">
              {words[wordIdx].russian}
            </p>
          )}

          {/* Always-focused hidden input */}
          <input
            ref={inputRef}
            type="text"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={typed}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            aria-label="Speed typing input"
            className="sr-only"
          />

          <p className="mt-10 text-[12px] text-text-subtle">
            Type to start timer · <span className="kbd mx-0.5">Space</span> or{" "}
            <span className="kbd mx-0.5">↵</span> next word
          </p>
        </div>
      </GameFocusShell>
    );
  }

  // Results
  const finalElapsed = Math.max(1, mode === "time_60" ? 60 : Math.round(elapsedSec));
  const total = correctCount + wrongCount;
  const wpm = computeWPM(correctChars, finalElapsed);
  const accuracy = computeAccuracy(correctCount, total);

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />
      <main className="mx-auto w-full max-w-[720px] flex-1 px-8 py-14">
        <div className="text-center">
          <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
            Speed Typing · {MODE_OPTIONS.find((m) => m.id === mode)?.label} ·{" "}
            {sourceLabel}
          </p>
          <h1 className="mt-2 font-serif text-[52px] font-medium leading-none tabular-nums tracking-[-0.025em] text-text">
            {wpm} WPM
          </h1>
          <p className="mt-2.5 text-[14px] text-text-muted">
            {isNewBest ? (
              <span className="font-medium text-correct">New personal best</span>
            ) : previousBest ? (
              <span className="tabular-nums">
                Personal best: {previousBest.wpm} WPM ({previousBest.accuracy}%)
              </span>
            ) : null}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-3 gap-4">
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
              Correct
            </span>
            <p className="mt-1.5 font-serif text-[30px] font-medium tabular-nums text-text">
              {correctCount}
            </p>
          </div>
          <div className="rounded-[12px] border border-border bg-surface-elevated p-5 text-center">
            <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-text-subtle">
              Mistakes
            </span>
            <p className="mt-1.5 font-serif text-[30px] font-medium tabular-nums text-text">
              {wrongCount}
            </p>
          </div>
        </div>

        {missedWords.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-3 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
              Mistakes by word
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
