import { z } from "zod";

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(80),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Please enter your password"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Invalid reset token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const wordInputSchema = z.object({
  english: z.string().trim().min(1, "English word is required").max(100),
  russian: z.string().trim().min(1, "Russian translation is required").max(200),
  definition: z.string().trim().min(1, "Definition is required").max(400),
  partOfSpeech: z.enum(["noun", "verb", "adjective", "adverb"]).default("noun"),
  example: z.string().trim().max(400).optional().default(""),
  ipa: z.string().trim().max(80).optional().nullable(),
  folderId: z.string().min(1).nullable().optional(),
});

export const wordUpdateSchema = wordInputSchema.partial().extend({
  status: z.enum(["new", "learning", "known"]).optional(),
});

export const folderCreateSchema = z.object({
  name: z.string().trim().min(1, "Folder name is required").max(60),
});

export const folderUpdateSchema = z.object({
  name: z.string().trim().min(1, "Folder name is required").max(60),
});

export const folderSplitSchema = z.object({
  size: z.number().int().min(3).max(200),
  scope: z.enum(["all", "unassigned"]).default("all"),
  prefix: z.string().trim().min(1).max(30).default("Folder"),
});

export const importWordsSchema = z.object({
  csv: z.string().min(1, "Please paste or upload CSV data"),
});

export const surveyReasonEnum = z.enum(["career", "travel", "study", "reading", "general"]);
export const surveyRoleEnum = z.enum(["student", "professional", "freelancer", "curious"]);
export const surveyLevelEnum = z.enum(["beginner", "intermediate", "upper", "advanced"]);

export const settingsSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
  sessionLength: z.number().int().min(8).max(20).optional(),
  sprintPromptMode: z.enum(["russian", "definition", "alternate"]).optional(),
  soundEnabled: z.boolean().optional(),
  surveyReason: surveyReasonEnum.nullable().optional(),
  surveyRole: surveyRoleEnum.nullable().optional(),
  surveyLevel: surveyLevelEnum.nullable().optional(),
  surveyDailyMinutes: z.number().int().min(5).max(120).nullable().optional(),
  goalWordCount: z.number().int().min(20).max(10000).nullable().optional(),
  goalDeadline: z.string().nullable().optional(),
});

export const onboardingSubmitSchema = z.object({
  skipped: z.boolean().default(false),
  surveyReason: surveyReasonEnum.nullable().optional(),
  surveyRole: surveyRoleEnum.nullable().optional(),
  surveyLevel: surveyLevelEnum.nullable().optional(),
  surveyDailyMinutes: z.number().int().min(5).max(120).nullable().optional(),
  decideLater: z.boolean().default(false),
  goalWordCount: z.number().int().min(20).max(10000).nullable().optional(),
  goalDeadline: z.string().nullable().optional(),
});

export const reviewItemSchema = z.object({
  wordId: z.string().min(1),
  outcome: z.enum(["correct", "almost", "wrong"]),
  exerciseKind: z
    .enum(["spelling", "match-def", "match-ru", "choice-ru-en", "choice-en-ru"])
    .optional(),
  responseMs: z.number().int().min(0).max(300000).optional(),
  confusedWithWordId: z.string().min(1).optional(),
  typedSpelling: z.string().max(120).optional(),
  preserveScheduleOnCorrect: z.boolean().optional(),
});

export const gameResultSchema = z.object({
  game: z.enum(["sprint", "speed"]),
  mode: z.enum(["30", "60", "90", "time_60", "words_25", "words_50"]),
  sourceLabel: z.string().max(80).default("All words"),
  score: z.number().int().min(0).max(2000),
  wpm: z.number().min(0).max(500),
  accuracy: z.number().min(0).max(100),
  correctCount: z.number().int().min(0).max(2000),
  wrongCount: z.number().int().min(0).max(2000),
  typoCount: z.number().int().min(0).max(10000).default(0),
  durationSec: z.number().int().min(0).max(3600),
  missedWords: z
    .array(
      z.object({
        wordId: z.string(),
        english: z.string(),
        russian: z.string(),
        definition: z.string(),
        typed: z.string(),
      })
    )
    .default([]),
});

export const dailySubmitSchema = z.object({
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  durationSec: z.number().int().min(1).max(7200),
  results: z
    .array(
      z.object({
        english: z.string(),
        typed: z.string(),
        correct: z.boolean(),
        responseMs: z.number().int().min(0).max(300000).optional(),
      })
    )
    .length(10),
});

export const completeSessionSchema = z.object({
  mode: z.string().min(1).max(40),
  totalItems: z.number().int().min(1).max(200),
  correctCount: z.number().int().min(0).max(200),
  almostCount: z.number().int().min(0).max(200),
  wrongCount: z.number().int().min(0).max(200),
  durationSec: z.number().int().min(0).max(14400),
});

export const examCreateSchema = z.object({
  kind: z.enum(["final", "mock"]).default("final"),
});

export const examUpdateSchema = z.object({
  status: z.enum(["in_progress", "paused", "completed"]).optional(),
  currentIndex: z.number().int().min(0).max(500).optional(),
  elapsedSec: z.number().int().min(0).max(36000).optional(),
  answers: z.array(z.any()).optional(),
});

export const reviewBatchSchema = z.object({
  wordIds: z.array(z.string().min(1)).min(1).max(200),
});
