"use client";

import type { ExerciseItem, ExerciseResultPayload } from "@/lib/modes/types";
import { SpellingExerciseView } from "./SpellingExerciseView";
import { MatchExerciseView } from "./MatchExerciseView";
import { ChoiceExerciseView } from "./ChoiceExerciseView";

interface Props {
  exercise: ExerciseItem;
  onComplete: (results: ExerciseResultPayload[]) => void;
  onAdvance: () => void;
}

/**
 * Single dispatch point for all exercise types.
 * To add a new learning mode, register its builder in src/lib/modes/registry.ts
 * and add one branch here.
 */
export function ExerciseRenderer({ exercise, onComplete, onAdvance }: Props) {
  switch (exercise.kind) {
    case "spelling":
      return (
        <SpellingExerciseView
          exercise={exercise}
          onComplete={onComplete}
          onAdvance={onAdvance}
        />
      );
    case "match-def":
    case "match-ru":
      return (
        <MatchExerciseView
          exercise={exercise}
          onComplete={onComplete}
          onAdvance={onAdvance}
        />
      );
    case "choice-ru-en":
    case "choice-en-ru":
      return (
        <ChoiceExerciseView
          exercise={exercise}
          onComplete={onComplete}
          onAdvance={onAdvance}
        />
      );
  }
}
