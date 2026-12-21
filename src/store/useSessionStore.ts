"use client";

import { create } from "zustand";
import type {
  ExerciseItem,
  ExerciseResultPayload,
  SessionModeId,
} from "@/lib/modes/types";

export interface CompletedSessionSummary {
  mode: SessionModeId;
  totalItems: number;
  correctCount: number;
  almostCount: number;
  wrongCount: number;
  durationSec: number;
  isGuest: boolean;
  streakCurrent: number | null;
  streakLongest: number | null;
  results: ExerciseResultPayload[];
}

interface SessionStore {
  queue: ExerciseItem[];
  currentIndex: number;
  mode: SessionModeId;
  isGuest: boolean;
  startedAt: number | null;
  results: ExerciseResultPayload[];
  skippedCount: number;
  lastSummary: CompletedSessionSummary | null;
  guestTrialUsed: boolean;

  startSession: (opts: {
    mode: SessionModeId;
    queue: ExerciseItem[];
    isGuest: boolean;
  }) => void;
  recordResult: (result: ExerciseResultPayload) => void;
  advance: () => void;
  skipCurrent: () => void;
  finishSession: (streak?: {
    streakCurrent: number;
    streakLongest: number;
  }) => CompletedSessionSummary;
  resetSession: () => void;
  markGuestTrialUsed: () => void;
}

const GUEST_KEY = "vocab_guest_trial_used";
const LAST_SUMMARY_KEY = "vocab_last_summary";

export const useSessionStore = create<SessionStore>((set, get) => ({
  queue: [],
  currentIndex: 0,
  mode: "mixed",
  isGuest: false,
  startedAt: null,
  results: [],
  skippedCount: 0,
  lastSummary: null,
  guestTrialUsed:
    typeof window !== "undefined"
      ? window.localStorage.getItem(GUEST_KEY) === "true"
      : false,

  startSession: ({ mode, queue, isGuest }) =>
    set({
      mode,
      queue,
      isGuest,
      currentIndex: 0,
      startedAt: Date.now(),
      results: [],
      skippedCount: 0,
      lastSummary: null,
    }),

  recordResult: (result) =>
    set((state) => ({
      results: [...state.results, result],
    })),

  advance: () =>
    set((state) => ({
      currentIndex: state.currentIndex + 1,
    })),

  skipCurrent: () =>
    set((state) => ({
      currentIndex: state.currentIndex + 1,
      skippedCount: state.skippedCount + 1,
    })),

  finishSession: (streak) => {
    const state = get();
    const correctCount = state.results.filter((r) => r.outcome === "correct").length;
    const almostCount = state.results.filter((r) => r.outcome === "almost").length;
    const wrongCount = state.results.filter((r) => r.outcome === "wrong").length;
    const totalItems = Math.max(1, state.results.length);
    const durationSec = state.startedAt
      ? Math.max(1, Math.round((Date.now() - state.startedAt) / 1000))
      : 0;

    const summary: CompletedSessionSummary = {
      mode: state.mode,
      totalItems,
      correctCount,
      almostCount,
      wrongCount,
      durationSec,
      isGuest: state.isGuest,
      streakCurrent: streak?.streakCurrent ?? null,
      streakLongest: streak?.streakLongest ?? null,
      results: state.results,
    };

    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(LAST_SUMMARY_KEY, JSON.stringify(summary));
      } catch {
        // ignore storage quota errors
      }
      if (state.isGuest) {
        window.localStorage.setItem(GUEST_KEY, "true");
      }
    }

    set({
      lastSummary: summary,
      guestTrialUsed: state.isGuest ? true : state.guestTrialUsed,
    });

    return summary;
  },

  resetSession: () =>
    set({
      queue: [],
      currentIndex: 0,
      startedAt: null,
      results: [],
      skippedCount: 0,
    }),

  markGuestTrialUsed: () => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(GUEST_KEY, "true");
    }
    set({ guestTrialUsed: true });
  },
}));

export function loadLastSummaryFromStorage(): CompletedSessionSummary | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(LAST_SUMMARY_KEY);
    return raw ? (JSON.parse(raw) as CompletedSessionSummary) : null;
  } catch {
    return null;
  }
}
