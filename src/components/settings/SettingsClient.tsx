"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { Check, Loader2 } from "lucide-react";
import { useTheme, type ThemePreference } from "@/components/ThemeProvider";
import { PageTransition } from "@/components/PageTransition";
import {
  computeDailyTarget,
  DAILY_TIME_OPTIONS,
  formatDateInputValue,
  LEVEL_OPTIONS,
  REASON_OPTIONS,
  ROLE_OPTIONS,
} from "@/lib/onboarding";

interface SettingsProps {
  initialName: string;
  email: string;
  initialSessionLength: number;
  initialSprintPromptMode: string;
  initialSoundEnabled: boolean;
  streakLongest: number;
  initialGoalWordCount: number | null;
  initialGoalDeadline: string | null;
  initialSurveyReason: string | null;
  initialSurveyRole: string | null;
  initialSurveyLevel: string | null;
  initialSurveyDailyMinutes: number | null;
}

const THEME_OPTIONS: Array<{ id: ThemePreference; label: string; hint: string }> = [
  { id: "light", label: "Light", hint: "Soft warm paper" },
  { id: "dark", label: "Dark", hint: "Soft charcoal" },
  { id: "system", label: "System", hint: "Matches your OS" },
];

const LENGTH_OPTIONS = [10, 12, 15];

export function SettingsClient({
  initialName,
  email,
  initialSessionLength,
  initialSprintPromptMode,
  initialSoundEnabled,
  streakLongest,
  initialGoalWordCount,
  initialGoalDeadline,
  initialSurveyReason,
  initialSurveyRole,
  initialSurveyLevel,
  initialSurveyDailyMinutes,
}: SettingsProps) {
  const { preference, setTheme } = useTheme();
  const [name, setName] = useState(initialName);
  const [sessionLength, setSessionLength] = useState(initialSessionLength);
  const [sprintPromptMode, setSprintPromptMode] = useState(
    initialSprintPromptMode || "alternate"
  );
  const [soundEnabled, setSoundEnabled] = useState(initialSoundEnabled);
  const [goalWordCount, setGoalWordCount] = useState<string>(
    initialGoalWordCount ? String(initialGoalWordCount) : ""
  );
  const [goalDeadline, setGoalDeadline] = useState<string>(
    initialGoalDeadline
      ? formatDateInputValue(new Date(initialGoalDeadline))
      : ""
  );
  const [surveyReason, setSurveyReason] = useState<string>(
    initialSurveyReason ?? ""
  );
  const [surveyRole, setSurveyRole] = useState<string>(initialSurveyRole ?? "");
  const [surveyLevel, setSurveyLevel] = useState<string>(
    initialSurveyLevel ?? ""
  );
  const [surveyDailyMinutes, setSurveyDailyMinutes] = useState<string>(
    initialSurveyDailyMinutes ? String(initialSurveyDailyMinutes) : ""
  );

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");

    const parsedWords = goalWordCount.trim()
      ? parseInt(goalWordCount.trim(), 10)
      : null;

    if (
      parsedWords !== null &&
      (!Number.isFinite(parsedWords) || parsedWords < 20 || parsedWords > 10000)
    ) {
      setError("Goal word count must be between 20 and 10,000.");
      setSaving(false);
      return;
    }

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          sessionLength,
          sprintPromptMode,
          soundEnabled,
          goalWordCount: parsedWords,
          goalDeadline: goalDeadline
            ? new Date(`${goalDeadline}T23:59:59`).toISOString()
            : null,
          surveyReason: surveyReason || null,
          surveyRole: surveyRole || null,
          surveyLevel: surveyLevel || null,
          surveyDailyMinutes: surveyDailyMinutes
            ? parseInt(surveyDailyMinutes, 10)
            : null,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Could not save settings.");
      } else {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      }
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  };

  const previewDaily =
    goalWordCount && goalDeadline
      ? computeDailyTarget(
          parseInt(goalWordCount, 10) || 0,
          new Date(`${goalDeadline}T23:59:59`),
          0
        )
      : null;

  return (
    <PageTransition className="mx-auto w-full max-w-[700px] px-8 py-12">
      <div className="border-b border-border pb-7">
        <h1 className="font-serif text-[40px] font-medium tracking-[-0.02em] text-text">
          Settings
        </h1>
        <p className="mt-1.5 text-[15px] text-text-muted">
          Appearance, learning goal, survey preferences, and account details.
        </p>
      </div>

      {/* Theme */}
      <section className="mt-9">
        <h2 className="mb-3 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
          Theme
        </h2>
        <div className="grid grid-cols-3 gap-3">
          {THEME_OPTIONS.map((opt) => {
            const active = preference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id, true)}
                className={`rounded-[12px] border p-4 text-left transition-colors ${
                  active
                    ? "border-text bg-surface"
                    : "border-border bg-surface-elevated hover:border-border-strong"
                }`}
              >
                <p className="font-serif text-[19px] font-medium text-text">
                  {opt.label}
                </p>
                <p className="mt-0.5 text-[12px] text-text-subtle">
                  {opt.hint}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <form onSubmit={handleSave} className="mt-9 flex flex-col gap-9">
        {/* Session length */}
        <section>
          <h2 className="mb-3 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            Session length
          </h2>
          <div className="flex items-center gap-3">
            {LENGTH_OPTIONS.map((len) => {
              const active = sessionLength === len;
              return (
                <button
                  key={len}
                  type="button"
                  onClick={() => setSessionLength(len)}
                  className={`h-11 rounded-[10px] border px-5 text-[14px] font-medium tabular-nums transition-colors ${
                    active
                      ? "border-text bg-surface text-text"
                      : "border-border bg-surface-elevated text-text-muted hover:border-border-strong hover:text-text"
                  }`}
                >
                  {len} items
                </button>
              );
            })}
          </div>
        </section>

        {/* Games preferences */}
        <section className="rounded-[12px] border border-border bg-surface-elevated p-6">
          <h2 className="mb-4 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            Typing games
          </h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-text-muted">
                Spelling Sprint prompt
              </label>
              <select
                value={sprintPromptMode}
                onChange={(e) => setSprintPromptMode(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text focus:border-text focus:outline-none"
              >
                <option value="alternate">Alternate RU / Definition</option>
                <option value="russian">Russian translation</option>
                <option value="definition">English definition</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex h-10 w-full cursor-pointer items-center justify-between rounded-[10px] border border-border bg-bg px-3.5 text-[14px] text-text">
                <span>Subtle game sounds</span>
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[var(--text)]"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Learning goal */}
        <section
          id="goal"
          className="rounded-[12px] border border-border bg-surface-elevated p-6"
        >
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
              Learning goal
            </h2>
            {previewDaily !== null && previewDaily > 0 && (
              <span className="text-[12px] text-text-muted tabular-nums">
                ~{previewDaily} words / day
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="goalWordCount"
                className="mb-1.5 block text-[13px] font-medium text-text-muted"
              >
                Target word count
              </label>
              <input
                id="goalWordCount"
                type="number"
                min={20}
                max={10000}
                value={goalWordCount}
                onChange={(e) => setGoalWordCount(e.target.value)}
                placeholder="e.g. 200"
                className="h-10 w-full rounded-[10px] border border-border bg-bg px-3.5 text-[14px] tabular-nums text-text focus:border-text focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="goalDeadline"
                className="mb-1.5 block text-[13px] font-medium text-text-muted"
              >
                Deadline
              </label>
              <input
                id="goalDeadline"
                type="date"
                value={goalDeadline}
                onChange={(e) => setGoalDeadline(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-border bg-bg px-3.5 text-[14px] text-text focus:border-text focus:outline-none"
              />
            </div>
          </div>

          {(goalWordCount || goalDeadline) && (
            <button
              type="button"
              onClick={() => {
                setGoalWordCount("");
                setGoalDeadline("");
              }}
              className="mt-3 text-[12px] text-text-subtle underline decoration-border-strong underline-offset-4 hover:text-text"
            >
              Clear goal
            </button>
          )}
        </section>

        {/* Onboarding survey answers */}
        <section className="rounded-[12px] border border-border bg-surface-elevated p-6">
          <h2 className="mb-4 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            Learning profile
          </h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-text-muted">
                Primary goal
              </label>
              <select
                value={surveyReason}
                onChange={(e) => setSurveyReason(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text focus:border-text focus:outline-none"
              >
                <option value="">Not specified</option>
                {REASON_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-text-muted">
                About you
              </label>
              <select
                value={surveyRole}
                onChange={(e) => setSurveyRole(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text focus:border-text focus:outline-none"
              >
                <option value="">Not specified</option>
                {ROLE_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-text-muted">
                Current level
              </label>
              <select
                value={surveyLevel}
                onChange={(e) => setSurveyLevel(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text focus:border-text focus:outline-none"
              >
                <option value="">Not specified</option>
                {LEVEL_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-text-muted">
                Daily time
              </label>
              <select
                value={surveyDailyMinutes}
                onChange={(e) => setSurveyDailyMinutes(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text focus:border-text focus:outline-none"
              >
                <option value="">Not specified</option>
                {DAILY_TIME_OPTIONS.map((o) => (
                  <option key={o.minutes} value={o.minutes}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Account */}
        <section className="rounded-[12px] border border-border bg-surface-elevated p-6">
          <h2 className="mb-4 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
            Account
          </h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="name"
                className="mb-1.5 block text-[13px] font-medium text-text-muted"
              >
                Display name
              </label>
              <input
                id="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-border bg-bg px-3.5 text-[14px] text-text focus:border-text focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-text-muted">
                Email
              </label>
              <input
                type="email"
                disabled
                value={email}
                className="h-10 w-full rounded-[10px] border border-border bg-surface px-3.5 text-[14px] text-text-subtle"
              />
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-[8px] border border-incorrect-border bg-incorrect-bg px-3 py-2 text-[13px] text-incorrect">
              {error}
            </p>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-border pt-5">
            <span className="text-[13px] text-text-subtle">
              Longest streak: {streakLongest}{" "}
              {streakLongest === 1 ? "day" : "days"}
            </span>

            <div className="flex items-center gap-3">
              {saved && (
                <span className="inline-flex items-center gap-1 text-[13px] text-correct">
                  <Check className="h-3.5 w-3.5" /> Saved
                </span>
              )}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-accent px-5 text-[14px] font-medium text-accent-fg hover:opacity-90 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save changes</span>
              </button>
            </div>
          </div>
        </section>
      </form>

      {/* Brief SRS & Difficulty note */}
      <section className="mt-9 rounded-[12px] border border-border bg-surface p-6">
        <h2 className="font-serif text-[20px] font-medium text-text">
          How spaced repetition &amp; weak-word tracking work
        </h2>
        <p className="mt-2 text-[14px] leading-[1.6] text-text-muted">
          vocably uses a simplified SM-2 scheduler paired with a 0–100 difficulty
          score computed in <code className="font-mono text-[12px]">src/lib/difficulty.ts</code>{" "}
          from recent errors (last 10 results), time since last mistake, slow
          response time, repeated confusions, and spelling misses. Harder words
          return sooner, confused counterparts are paired together in exercises
          and exams, and consecutive exact answers decay the difficulty score
          down steadily.
        </p>
      </section>

      <div className="mt-8 flex justify-end">
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/" })}
          className="h-10 rounded-[10px] border border-border-strong px-4 text-[14px] font-medium text-text-muted transition-colors hover:bg-surface hover:text-text"
        >
          Sign out
        </button>
      </div>
    </PageTransition>
  );
}
