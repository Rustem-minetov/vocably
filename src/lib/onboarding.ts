export type SurveyReason = "career" | "travel" | "study" | "reading" | "general";
export type SurveyRole = "student" | "professional" | "freelancer" | "curious";
export type SurveyLevel = "beginner" | "intermediate" | "upper" | "advanced";

export interface SurveyAnswers {
  surveyReason?: SurveyReason | null;
  surveyRole?: SurveyRole | null;
  surveyLevel?: SurveyLevel | null;
  surveyDailyMinutes?: number | null;
}

export interface GoalPreset {
  wordCount: number;
  label: string;
}

export const GOAL_WORD_PRESETS: GoalPreset[] = [
  { wordCount: 100, label: "100 words" },
  { wordCount: 200, label: "200 words" },
  { wordCount: 400, label: "400 words" },
  { wordCount: 800, label: "800 words" },
];

export type DeadlinePresetId = "month" | "two_months" | "three_months" | "custom";

export function computeDeadlineFromPreset(
  preset: Exclude<DeadlinePresetId, "custom">,
  now: Date = new Date()
): Date {
  if (preset === "month") {
    // End of current month (at least 10 days out if near month end)
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const diffDays = Math.ceil(
      (endOfMonth.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
    );
    if (diffDays < 7) {
      return new Date(now.getFullYear(), now.getMonth() + 2, 0);
    }
    return endOfMonth;
  }
  const monthsAhead = preset === "two_months" ? 2 : 3;
  return new Date(now.getFullYear(), now.getMonth() + monthsAhead, now.getDate());
}

export function formatDateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function computeDailyTarget(
  goalWordCount: number,
  goalDeadline: Date,
  learnedCount = 0,
  now: Date = new Date()
): number {
  const remaining = Math.max(0, goalWordCount - learnedCount);
  if (remaining === 0) return 0;
  const diffDays = Math.max(
    1,
    Math.ceil((goalDeadline.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
  );
  return Math.max(1, Math.ceil(remaining / diffDays));
}

/**
 * Suggests default goal word count and deadline preset from onboarding survey answers.
 * Falls back to calm neutral defaults (200 words, 2 months) if skipped.
 */
export function suggestGoalFromSurvey(answers: SurveyAnswers): {
  wordCount: number;
  deadlinePreset: Exclude<DeadlinePresetId, "custom">;
} {
  const minutes = answers.surveyDailyMinutes ?? null;
  const level = answers.surveyLevel ?? null;
  const reason = answers.surveyReason ?? null;

  if (!minutes && !level && !reason) {
    return { wordCount: 200, deadlinePreset: "two_months" };
  }

  let wordCount = 200;
  if (minutes !== null) {
    if (minutes <= 5) wordCount = 100;
    else if (minutes <= 10) wordCount = 200;
    else if (minutes <= 20) wordCount = 400;
    else wordCount = 800;
  }

  let deadlinePreset: Exclude<DeadlinePresetId, "custom"> = "two_months";
  if (reason === "travel" || (minutes !== null && minutes >= 20 && wordCount <= 200)) {
    deadlinePreset = "month";
  } else if (reason === "study" || reason === "career") {
    deadlinePreset = wordCount >= 400 ? "three_months" : "two_months";
  } else if (level === "advanced" && wordCount >= 400) {
    deadlinePreset = "three_months";
  }

  return { wordCount, deadlinePreset };
}

export const REASON_OPTIONS: Array<{ id: SurveyReason; label: string; hint: string }> = [
  { id: "career", label: "Work & career", hint: "Meetings, emails, clearer writing" },
  { id: "reading", label: "Reading & media", hint: "Books, essays, films without subtitles" },
  { id: "study", label: "Exams & study", hint: "Structured vocabulary building" },
  { id: "travel", label: "Travel & daily life", hint: "Comfortable everyday conversation" },
];

export const ROLE_OPTIONS: Array<{ id: SurveyRole; label: string }> = [
  { id: "professional", label: "Working professional" },
  { id: "student", label: "Student" },
  { id: "freelancer", label: "Creator or freelancer" },
  { id: "curious", label: "Independent learner" },
];

export const LEVEL_OPTIONS: Array<{ id: SurveyLevel; label: string; hint: string }> = [
  { id: "beginner", label: "Starting out (A1–A2)", hint: "Building core everyday words" },
  { id: "intermediate", label: "Intermediate (B1)", hint: "Comfortable with basics, expanding nuance" },
  { id: "upper", label: "Upper-intermediate (B2)", hint: "Reading articles, sharpening precision" },
  { id: "advanced", label: "Advanced (C1+)", hint: "Refining style and rare vocabulary" },
];

export const DAILY_TIME_OPTIONS: Array<{ minutes: number; label: string; hint: string }> = [
  { minutes: 5, label: "5 minutes", hint: "One quick round a day" },
  { minutes: 10, label: "10 minutes", hint: "Steady calm habit" },
  { minutes: 20, label: "20 minutes", hint: "Meaningful weekly progress" },
  { minutes: 30, label: "30+ minutes", hint: "Focused intensive pace" },
];
