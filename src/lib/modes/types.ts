import type { PartOfSpeech } from "@/data/seed-words";
import type { LearningStatus, ReviewOutcome } from "@/lib/srs";

export interface PracticeWord {
  id: string; // Word id
  userWordId?: string;
  folderId?: string | null;
  folderName?: string | null;
  english: string;
  partOfSpeech: PartOfSpeech;
  definition: string;
  russian: string;
  example: string;
  ipa: string | null;
  status: LearningStatus;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueAt: string; // ISO
  attempts?: number;
  correctCount: number;
  wrongCount: number;
  spellingFailCount?: number;
  avgResponseMs?: number;
  difficultyScore?: number;
  confusedWithWordIds?: string[];
  topConfusedEnglish?: string | null;
  lastSpellingError?: string | null;
}

export type ExerciseModeId =
  | "spelling"
  | "match-def"
  | "match-ru"
  | "choice-ru-en"
  | "choice-en-ru";

export type SessionModeId = ExerciseModeId | "mixed" | "weak";

export interface SpellingExercise {
  id: string;
  kind: "spelling";
  word: PracticeWord;
  showPrompt: "both" | "russian" | "definition";
}

export interface MatchPair {
  wordId: string;
  word: PracticeWord;
  english: string;
  target: string; // definition or russian translation
}

export interface MatchExercise {
  id: string;
  kind: "match-def" | "match-ru";
  pairs: MatchPair[];
  shuffledTargets: Array<{ wordId: string; text: string }>;
}

export interface ChoiceOption {
  wordId: string;
  label: string;
  isCorrect: boolean;
}

export interface ChoiceExercise {
  id: string;
  kind: "choice-ru-en" | "choice-en-ru";
  word: PracticeWord;
  prompt: string;
  options: ChoiceOption[];
}

export type ExerciseItem = SpellingExercise | MatchExercise | ChoiceExercise;

export interface ModeDefinition {
  id: SessionModeId;
  label: string;
  shortLabel: string;
  description: string;
  shortcut: string;
  isComposite?: boolean;
}

export interface ExerciseResultPayload {
  wordId: string;
  english: string;
  russian: string;
  definition: string;
  outcome: ReviewOutcome;
  userAnswer?: string;
  exerciseKind?: ExerciseModeId;
  responseMs?: number;
  confusedWithWordId?: string;
  confusedWithEnglish?: string;
  typedSpelling?: string;
}
