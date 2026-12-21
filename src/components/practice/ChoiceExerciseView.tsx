"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, X } from "lucide-react";
import type {
  ChoiceExercise,
  ExerciseResultPayload,
} from "@/lib/modes/types";

interface Props {
  exercise: ChoiceExercise;
  onComplete: (results: ExerciseResultPayload[]) => void;
  onAdvance: () => void;
}

export function ChoiceExerciseView({
  exercise,
  onComplete,
  onAdvance,
}: Props) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    setChosenId(null);
    startTimeRef.current = Date.now();
  }, [exercise.id]);

  const handleSelect = useCallback(
    (wordId: string) => {
      if (chosenId) return;
      setChosenId(wordId);

      const option = exercise.options.find((o) => o.wordId === wordId);
      const isCorrect = Boolean(option?.isCorrect);
      const responseMs = Math.max(100, Date.now() - startTimeRef.current);

      onComplete([
        {
          wordId: exercise.word.id,
          english: exercise.word.english,
          russian: exercise.word.russian,
          definition: exercise.word.definition,
          outcome: isCorrect ? "correct" : "wrong",
          userAnswer: option?.label,
          exerciseKind: exercise.kind,
          responseMs,
          ...(!isCorrect && option
            ? {
                confusedWithWordId: option.wordId,
                confusedWithEnglish: option.label,
              }
            : {}),
        },
      ]);
    },
    [chosenId, exercise, onComplete]
  );

  const chosenOption = chosenId
    ? exercise.options.find((o) => o.wordId === chosenId)
    : null;
  const wasCorrect = Boolean(chosenOption?.isCorrect);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!chosenId) {
        const idx = ["1", "2", "3", "4"].indexOf(e.key);
        if (idx !== -1 && exercise.options[idx]) {
          e.preventDefault();
          handleSelect(exercise.options[idx].wordId);
        }
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onAdvance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chosenId, exercise.options, handleSelect, onAdvance]);

  useEffect(() => {
    if (!chosenId || !wasCorrect) return;
    const t = setTimeout(onAdvance, 850);
    return () => clearTimeout(t);
  }, [chosenId, wasCorrect, onAdvance]);

  const isRuToEn = exercise.kind === "choice-ru-en";

  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col items-center text-center">
      <span className="mb-5 text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
        {isRuToEn ? "RU → EN" : "EN → RU"} · {exercise.word.partOfSpeech}
      </span>

      <h1 className="font-serif text-[48px] font-medium leading-[1.12] tracking-[-0.02em] text-text">
        {exercise.prompt}
      </h1>

      {!isRuToEn && exercise.word.ipa && (
        <p className="mt-2 font-mono text-[13px] text-text-subtle">
          {exercise.word.ipa}
        </p>
      )}

      <div className="mt-12 grid w-full grid-cols-2 gap-3.5">
        {exercise.options.map((option, idx) => {
          const isChosen = chosenId === option.wordId;
          const revealCorrect = chosenId !== null && option.isCorrect;
          const revealWrong = isChosen && !option.isCorrect;

          let stateClass =
            "border-border bg-surface-elevated text-text hover:border-border-strong hover:bg-surface/60";
          if (revealCorrect) {
            stateClass =
              "border-correct-border bg-correct-bg text-correct";
          } else if (revealWrong) {
            stateClass =
              "border-incorrect-border bg-incorrect-bg text-incorrect";
          } else if (chosenId !== null) {
            stateClass =
              "border-border bg-surface-elevated/60 text-text-subtle opacity-60";
          }

          return (
            <motion.button
              key={option.wordId}
              type="button"
              onClick={() => handleSelect(option.wordId)}
              disabled={chosenId !== null}
              animate={
                revealWrong ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }
              }
              transition={{ duration: 0.22, ease: "easeOut" }}
              className={`flex min-h-[76px] items-center justify-between gap-3 rounded-[12px] border px-5 py-4 text-left transition-colors duration-150 ${stateClass} ${
                chosenId === null ? "cursor-pointer" : "cursor-default"
              }`}
            >
              <div className="flex items-center gap-3.5">
                <span className="kbd shrink-0">{idx + 1}</span>
                <span
                  className={
                    isRuToEn
                      ? "font-serif text-[22px] font-medium leading-tight"
                      : "text-[17px] font-medium leading-[1.35]"
                  }
                >
                  {option.label}
                </span>
              </div>
              {revealCorrect && <Check className="h-4 w-4 shrink-0 stroke-[2.2]" />}
              {revealWrong && <X className="h-4 w-4 shrink-0 stroke-[2.2]" />}
            </motion.button>
          );
        })}
      </div>

      {/* Stable height feedback slot to eliminate layout shift */}
      <div className="mt-8 flex min-h-[76px] flex-col items-center justify-start gap-2.5">
        {chosenId && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="flex flex-col items-center gap-2.5"
          >
            <p className="max-w-[560px] text-[14px] leading-[1.55] text-text-muted">
              {exercise.word.definition}
            </p>
            {!wasCorrect && (
              <button
                type="button"
                onClick={onAdvance}
                className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-border-strong bg-surface-elevated px-4 text-[13px] font-medium text-text hover:bg-surface"
              >
                <span>Continue</span>
                <ArrowRight className="h-3.5 w-3.5" />
                <span className="kbd ml-0.5">↵</span>
              </button>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
