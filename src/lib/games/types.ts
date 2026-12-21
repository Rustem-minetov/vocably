export type GameId = "sprint" | "speed" | "daily";
export type SprintMode = "30" | "60" | "90";
export type SpeedMode = "time_60" | "words_25" | "words_50";
export type SprintPromptMode = "russian" | "definition" | "alternate";

export type GameSourceType = "all" | "weak" | "batches";

export interface GameSourceSelection {
  type: GameSourceType;
  batchIndices: number[]; // 0-indexed batch numbers when type === "batches"
}

export interface GameWord {
  id: string;
  english: string;
  russian: string;
  definition: string;
  partOfSpeech: string;
  difficultyScore: number;
}

export interface GameBatch {
  index: number;
  label: string;
  count: number;
  wordIds: string[];
}

export interface MissedGameWord {
  wordId: string;
  english: string;
  russian: string;
  definition: string;
  typed: string;
}

export interface GamePersonalBests {
  sprint: Record<SprintMode, { score: number; wpm: number; accuracy: number } | null>;
  speed: Record<SpeedMode, { wpm: number; accuracy: number } | null>;
  daily: {
    streakCurrent: number;
    streakLongest: number;
    completedToday: boolean;
    todayAttempt: {
      dateKey: string;
      score: number;
      totalItems: number;
      durationSec: number;
      pattern: string;
    } | null;
  };
}
