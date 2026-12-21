"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, CornerDownLeft, Sparkles, X } from "lucide-react";
import type {
  ExerciseResultPayload,
  SpellingExercise,
} from "@/lib/modes/types";
import { checkSpelling, type SpellingVerdict } from "@/lib/typo";

interface Props {
  exercise: SpellingExercise;
  onComplete: (results: ExerciseResultPayload[]) => void;
  onAdvance: () => void;
}

export function SpellingExerciseView({
  exercise,
  onComplete,
  onAdvance,
}: Props) {
  const [value, setValue] = useState("");
  const [verdict, setVerdict] = useState<SpellingVerdict | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const startTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    setValue("");
    setVerdict(null);
    startTimeRef.current = Date.now();
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [exercise.id]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (verdict) {
      onAdvance();
      return;
    }
    if (!value.trim()) return;

    const check = checkSpelling(value, exercise.word.english);
    setVerdict(check.verdict);
    const responseMs = Math.max(100, Date.now() - startTimeRef.current);

    const outcome = check.verdict === "exact" ? "correct" : check.verdict;
    onComplete([
      {
        wordId: exercise.word.id,
        english: exercise.word.english,
        russian: exercise.word.russian,
        definition: exercise.word.definition,
        outcome,
        userAnswer: value.trim(),
        exerciseKind: "spelling",
        responseMs,
        ...(outcome !== "correct" ? { typedSpelling: value.trim() } : {}),
      },
    ]);
  };

  useEffect(() => {
    if (!verdict) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        onAdvance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [verdict, onAdvance]);

  const showRussian =
    exercise.showPrompt === "both" || exercise.showPrompt === "russian";
  const showDef =
    exercise.showPrompt === "both" || exercise.showPrompt === "definition";

  const borderClass =
    verdict === "exact"
      ? "border-correct-border bg-correct-bg/50"
      : verdict === "almost"
      ? "border-almost-border bg-almost-bg/50"
      : verdict === "wrong"
      ? "border-incorrect-border bg-incorrect-bg/50"
      : "border-border-strong bg-surface-elevated focus-within:border-text";

  return (
    <div className="mx-auto flex w-full max-w-[660px] flex-col items-center text-center">
      <span className="mb-5 text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
        Spelling · {exercise.word.partOfSpeech}
      </span>

      {showRussian && (
        <h1 className="font-serif text-[44px] font-medium leading-[1.18] tracking-[-0.02em] text-text">
          {exercise.word.russian}
        </h1>
      )}

      {showDef && (
        <p
          className={`max-w-[540px] text-[18px] leading-[1.6] text-text-muted ${
            showRussian ? "mt-4" : "font-serif text-[28px] text-text"
          }`}
        >
          {exercise.word.definition}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-12 w-full max-w-[460px]">
        <motion.div
          animate={
            verdict === "wrong"
              ? { x: [0, -6, 6, -4, 4, 0] }
              : { x: 0 }
          }
          transition={{ duration: 0.24, ease: "easeOut" }}
          className={`relative flex items-center rounded-[12px] border transition-colors duration-150 ${borderClass}`}
        >
          <input
            ref={inputRef}
            type="text"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            disabled={verdict !== null}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Type the English word…"
            aria-label="English word"
            className="w-full bg-transparent px-5 py-4 text-center font-serif text-[28px] tracking-[-0.01em] text-text placeholder:font-sans placeholder:text-[16px] placeholder:text-text-subtle focus:outline-none disabled:cursor-default"
          />
        </motion.div>

        {!verdict ? (
          <div className="mt-5 flex items-center justify-center gap-3 text-[13px] text-text-subtle">
            <button
              type="submit"
              disabled={!value.trim()}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-accent px-5 text-[14px] font-medium text-accent-fg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>Check</span>
              <CornerDownLeft className="h-3.5 w-3.5 opacity-80" />
            </button>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 flex flex-col items-center gap-3"
          >
            {verdict === "exact" && (
              <div className="inline-flex items-center gap-2 rounded-full border border-correct-border bg-correct-bg px-4 py-1.5 text-[14px] font-medium text-correct">
                <Check className="h-4 w-4 stroke-[2.2]" />
                <span>Correct</span>
                {exercise.word.ipa && (
                  <span className="ml-1 font-mono text-[12px] font-normal opacity-80">
                    {exercise.word.ipa}
                  </span>
                )}
              </div>
            )}

            {verdict === "almost" && (
              <div className="inline-flex items-center gap-2 rounded-full border border-almost-border bg-almost-bg px-4 py-1.5 text-[14px] font-medium text-almost">
                <Sparkles className="h-4 w-4 stroke-[2]" />
                <span>Almost! Spelling:</span>
                <span className="font-serif text-[17px] font-semibold tracking-normal">
                  {exercise.word.english}
                </span>
              </div>
            )}

            {verdict === "wrong" && (
              <div className="inline-flex items-center gap-2 rounded-full border border-incorrect-border bg-incorrect-bg px-4 py-1.5 text-[14px] font-medium text-incorrect">
                <X className="h-4 w-4 stroke-[2.2]" />
                <span>Correct spelling:</span>
                <span className="font-serif text-[17px] font-semibold tracking-normal">
                  {exercise.word.english}
                </span>
              </div>
            )}

            {exercise.word.example && (
              <p className="max-w-[500px] text-[15px] italic leading-[1.6] text-text-muted">
                “{exercise.word.example}”
              </p>
            )}

            <button
              type="button"
              onClick={onAdvance}
              className="mt-2 inline-flex h-10 items-center gap-2 rounded-[10px] border border-border-strong bg-surface-elevated px-5 text-[14px] font-medium text-text transition-colors hover:bg-surface"
            >
              <span>Continue</span>
              <ArrowRight className="h-3.5 w-3.5" />
              <span className="kbd ml-1">↵</span>
            </button>
          </motion.div>
        )}
      </form>
    </div>
  );
}
