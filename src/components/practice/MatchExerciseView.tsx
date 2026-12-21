"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
import type {
  ExerciseResultPayload,
  MatchExercise,
} from "@/lib/modes/types";

interface Props {
  exercise: MatchExercise;
  onComplete: (results: ExerciseResultPayload[]) => void;
  onAdvance: () => void;
}

export function MatchExerciseView({
  exercise,
  onComplete,
  onAdvance,
}: Props) {
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<{ left: string; right: string } | null>(null);
  const [mistakeIds, setMistakeIds] = useState<Set<string>>(new Set());
  const [draggedLeft, setDraggedLeft] = useState<string | null>(null);
  const [dragOverRight, setDragOverRight] = useState<string | null>(null);
  const reportedRef = useRef(false);
  const startTimeRef = useRef<number>(Date.now());
  const confusedMapRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    setSelectedLeft(null);
    setSelectedRight(null);
    setMatchedIds([]);
    setWrongPair(null);
    setMistakeIds(new Set());
    setDraggedLeft(null);
    setDragOverRight(null);
    reportedRef.current = false;
    startTimeRef.current = Date.now();
    confusedMapRef.current = new Map();
  }, [exercise.id]);

  const attemptMatch = (leftId: string, rightId: string) => {
    if (matchedIds.includes(leftId) || matchedIds.includes(rightId)) return;

    if (leftId === rightId) {
      const nextMatched = [...matchedIds, leftId];
      setMatchedIds(nextMatched);
      setSelectedLeft(null);
      setSelectedRight(null);
      setWrongPair(null);

      if (nextMatched.length === exercise.pairs.length && !reportedRef.current) {
        reportedRef.current = true;
        const avgPerPairMs = Math.max(
          200,
          Math.round(
            (Date.now() - startTimeRef.current) / Math.max(1, exercise.pairs.length)
          )
        );
        const results: ExerciseResultPayload[] = exercise.pairs.map((p) => {
          const hadMistake = mistakeIds.has(p.wordId);
          const confusedId = confusedMapRef.current.get(p.wordId);
          return {
            wordId: p.wordId,
            english: p.english,
            russian: p.word.russian,
            definition: p.word.definition,
            outcome: hadMistake ? "wrong" : "correct",
            exerciseKind: exercise.kind,
            responseMs: avgPerPairMs,
            ...(hadMistake && confusedId ? { confusedWithWordId: confusedId } : {}),
          };
        });
        onComplete(results);
      }
    } else {
      setWrongPair({ left: leftId, right: rightId });
      if (!confusedMapRef.current.has(leftId)) {
        confusedMapRef.current.set(leftId, rightId);
      }
      if (!confusedMapRef.current.has(rightId)) {
        confusedMapRef.current.set(rightId, leftId);
      }
      setMistakeIds((prev) => {
        const next = new Set(prev);
        next.add(leftId);
        next.add(rightId);
        return next;
      });
      setTimeout(() => {
        setWrongPair(null);
        setSelectedLeft(null);
        setSelectedRight(null);
      }, 360);
    }
  };

  const handleLeftClick = (wordId: string) => {
    if (matchedIds.includes(wordId) || wrongPair) return;
    if (selectedRight) {
      attemptMatch(wordId, selectedRight);
    } else {
      setSelectedLeft((prev) => (prev === wordId ? null : wordId));
    }
  };

  const handleRightClick = (wordId: string) => {
    if (matchedIds.includes(wordId) || wrongPair) return;
    if (selectedLeft) {
      attemptMatch(selectedLeft, wordId);
    } else {
      setSelectedRight((prev) => (prev === wordId ? null : wordId));
    }
  };

  const allMatched = matchedIds.length === exercise.pairs.length;

  useEffect(() => {
    if (!allMatched) return;
    const autoId = setTimeout(onAdvance, 650);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        clearTimeout(autoId);
        onAdvance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(autoId);
      window.removeEventListener("keydown", onKey);
    };
  }, [allMatched, onAdvance]);

  const isDefMode = exercise.kind === "match-def";

  return (
    <div
      className={`mx-auto w-full ${
        isDefMode ? "max-w-[820px]" : "max-w-[720px]"
      }`}
    >
      <div className="mb-8 text-center">
        <span className="text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
          {isDefMode ? "Match definitions" : "Match translations"}
        </span>
      </div>

      <div
        className={`grid items-stretch gap-x-5 gap-y-3 ${
          isDefMode ? "grid-cols-[260px_1fr]" : "grid-cols-[0.82fr_1.18fr]"
        }`}
      >
        {exercise.pairs.map((pair, idx) => {
          const target = exercise.shuffledTargets[idx];
          const leftMatched = matchedIds.includes(pair.wordId);
          const leftSelected = selectedLeft === pair.wordId;
          const leftWrong = wrongPair?.left === pair.wordId;

          const rightMatched = target ? matchedIds.includes(target.wordId) : false;
          const rightSelected = target ? selectedRight === target.wordId : false;
          const rightWrong = target ? wrongPair?.right === target.wordId : false;
          const rightOver = target
            ? dragOverRight === target.wordId && !rightMatched
            : false;

          return (
            <div key={pair.wordId} className="contents">
              {/* Left cell: English word */}
              <motion.button
                type="button"
                draggable={!leftMatched}
                onDragStart={(e) => {
                  setDraggedLeft(pair.wordId);
                  setSelectedLeft(pair.wordId);
                  const dt = (e as unknown as React.DragEvent).dataTransfer;
                  if (dt) {
                    dt.setData("text/plain", pair.wordId);
                    dt.effectAllowed = "move";
                  }
                }}
                onDragEnd={() => {
                  setDraggedLeft(null);
                  setDragOverRight(null);
                }}
                onClick={() => handleLeftClick(pair.wordId)}
                disabled={leftMatched}
                animate={
                  leftWrong
                    ? { x: [0, -6, 6, -4, 4, 0] }
                    : { x: 0, opacity: leftMatched ? 0.36 : 1 }
                }
                transition={{ duration: 0.22, ease: "easeOut" }}
                className={`flex h-full min-h-[76px] w-full items-center justify-between rounded-[12px] border px-5 py-4 text-left transition-colors duration-150 ${
                  leftMatched
                    ? "cursor-default border-correct-border bg-correct-bg/60 text-correct"
                    : leftWrong
                    ? "border-incorrect-border bg-incorrect-bg text-incorrect"
                    : leftSelected || draggedLeft === pair.wordId
                    ? "border-text bg-surface text-text"
                    : "cursor-pointer border-border bg-surface-elevated text-text hover:border-border-strong"
                }`}
              >
                <div className="flex flex-col">
                  <span className="font-serif text-[21px] font-medium leading-tight">
                    {pair.english}
                  </span>
                  <span className="mt-1 text-[11px] uppercase tracking-[0.08em] text-text-subtle">
                    {pair.word.partOfSpeech}
                  </span>
                </div>
                {leftMatched && (
                  <Check className="h-4 w-4 shrink-0 stroke-[2.2]" />
                )}
              </motion.button>

              {/* Right cell: Definition or Russian translation */}
              {target && (
                <motion.button
                  key={target.wordId}
                  type="button"
                  onClick={() => handleRightClick(target.wordId)}
                  onDragOver={(e) => {
                    if (rightMatched) return;
                    e.preventDefault();
                    setDragOverRight(target.wordId);
                  }}
                  onDragLeave={() => setDragOverRight(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverRight(null);
                    const leftId =
                      draggedLeft || e.dataTransfer.getData("text/plain");
                    if (leftId) {
                      attemptMatch(leftId, target.wordId);
                    }
                    setDraggedLeft(null);
                  }}
                  disabled={rightMatched}
                  animate={
                    rightWrong
                      ? { x: [0, -6, 6, -4, 4, 0] }
                      : { x: 0, opacity: rightMatched ? 0.36 : 1 }
                  }
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className={`flex h-full min-h-[76px] w-full items-center justify-between rounded-[12px] border px-5 py-4 text-left transition-colors duration-150 ${
                    rightMatched
                      ? "cursor-default border-correct-border bg-correct-bg/60 text-correct"
                      : rightWrong
                      ? "border-incorrect-border bg-incorrect-bg text-incorrect"
                      : rightSelected || rightOver
                      ? "border-text bg-surface text-text"
                      : "cursor-pointer border-border bg-surface-elevated text-text hover:border-border-strong"
                  }`}
                >
                  <span
                    className={
                      isDefMode
                        ? "text-[15px] leading-[1.45]"
                        : "text-[17px] font-medium leading-[1.4]"
                    }
                  >
                    {target.text}
                  </span>
                  {rightMatched && (
                    <Check className="ml-3 h-4 w-4 shrink-0 stroke-[2.2]" />
                  )}
                </motion.button>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-8 flex h-11 items-center justify-center">
        {allMatched && (
          <motion.button
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            type="button"
            onClick={onAdvance}
            className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-border-strong bg-surface-elevated px-5 text-[14px] font-medium text-text hover:bg-surface"
          >
            <span>Next</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </motion.button>
        )}
      </div>
    </div>
  );
}
