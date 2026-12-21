"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import {
  computeDailyTarget,
  computeDeadlineFromPreset,
  DAILY_TIME_OPTIONS,
  formatDateInputValue,
  GOAL_WORD_PRESETS,
  LEVEL_OPTIONS,
  REASON_OPTIONS,
  ROLE_OPTIONS,
  suggestGoalFromSurvey,
  type DeadlinePresetId,
  type SurveyLevel,
  type SurveyReason,
  type SurveyRole,
} from "@/lib/onboarding";
import { ThemeToggle } from "@/components/ThemeToggle";

type Step = 0 | 1 | 2 | 3 | 4; // 0..3 survey questions, 4 = "Set your goal" (always shown!)

export function OnboardingClient({ name }: { name: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(0);
  const [skipped, setSkipped] = useState(false);

  const [reason, setReason] = useState<SurveyReason | null>(null);
  const [role, setRole] = useState<SurveyRole | null>(null);
  const [level, setLevel] = useState<SurveyLevel | null>(null);
  const [dailyMinutes, setDailyMinutes] = useState<number | null>(null);

  // Goal step state
  const [wordCount, setWordCount] = useState<number>(200);
  const [customWords, setCustomWords] = useState<string>("");
  const [deadlinePreset, setDeadlinePreset] =
    useState<DeadlinePresetId>("two_months");
  const [customDate, setCustomDate] = useState<string>(
    formatDateInputValue(computeDeadlineFromPreset("two_months"))
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Whenever user lands on Goal step (via finishing questions OR clicking Skip),
  // apply suggested defaults from whatever they answered (or neutral defaults if skipped)
  const goToGoalStep = useCallback(
    (didSkip: boolean) => {
      setSkipped(didSkip);
      const suggested = didSkip
        ? { wordCount: 200, deadlinePreset: "two_months" as const }
        : suggestGoalFromSurvey({
            surveyReason: reason,
            surveyRole: role,
            surveyLevel: level,
            surveyDailyMinutes: dailyMinutes,
          });
      setWordCount(suggested.wordCount);
      setCustomWords("");
      setDeadlinePreset(suggested.deadlinePreset);
      setCustomDate(
        formatDateInputValue(computeDeadlineFromPreset(suggested.deadlinePreset))
      );
      setStep(4);
    },
    [reason, role, level, dailyMinutes]
  );

  const handleSave = useCallback(
    async (decideLater: boolean) => {
      if (submitting) return;
      setError("");
      setSubmitting(true);

      const finalWords = customWords.trim()
        ? parseInt(customWords.trim(), 10)
        : wordCount;

      if (!decideLater && (!Number.isFinite(finalWords) || finalWords < 20)) {
        setError("Choose at least 20 words for your goal.");
        setSubmitting(false);
        return;
      }

      const deadlineIso =
        deadlinePreset === "custom"
          ? new Date(`${customDate}T23:59:59`).toISOString()
          : computeDeadlineFromPreset(deadlinePreset).toISOString();

      try {
        const res = await fetch("/api/onboarding", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            skipped,
            surveyReason: skipped ? null : reason,
            surveyRole: skipped ? null : role,
            surveyLevel: skipped ? null : level,
            surveyDailyMinutes: skipped ? null : dailyMinutes,
            decideLater,
            goalWordCount: decideLater ? null : finalWords,
            goalDeadline: decideLater ? null : deadlineIso,
          }),
        });
        if (!res.ok) {
          const data = await res.json();
          setError(data.error ?? "Could not save preferences.");
          setSubmitting(false);
          return;
        }
        router.push("/dashboard");
        router.refresh();
      } catch {
        setError("Network error. Please try again.");
        setSubmitting(false);
      }
    },
    [
      submitting,
      customWords,
      wordCount,
      deadlinePreset,
      customDate,
      skipped,
      reason,
      role,
      level,
      dailyMinutes,
      router,
    ]
  );

  const advanceSurvey = useCallback(() => {
    if (step < 3) setStep((s) => (s + 1) as Step);
    else goToGoalStep(false);
  }, [step, goToGoalStep]);

  // Keyboard shortcuts (1-4 select option, Enter advances)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        if (e.key === "Enter" && step === 4) {
          e.preventDefault();
          handleSave(false);
        }
        return;
      }

      const idx = ["1", "2", "3", "4"].indexOf(e.key);
      if (step === 0 && idx !== -1 && REASON_OPTIONS[idx]) {
        setReason(REASON_OPTIONS[idx].id);
        setTimeout(() => setStep(1), 160);
      } else if (step === 1 && idx !== -1 && ROLE_OPTIONS[idx]) {
        setRole(ROLE_OPTIONS[idx].id);
        setTimeout(() => setStep(2), 160);
      } else if (step === 2 && idx !== -1 && LEVEL_OPTIONS[idx]) {
        setLevel(LEVEL_OPTIONS[idx].id);
        setTimeout(() => setStep(3), 160);
      } else if (step === 3 && idx !== -1 && DAILY_TIME_OPTIONS[idx]) {
        const mins = DAILY_TIME_OPTIONS[idx].minutes;
        setDailyMinutes(mins);
        const suggested = suggestGoalFromSurvey({
          surveyReason: reason,
          surveyRole: role,
          surveyLevel: level,
          surveyDailyMinutes: mins,
        });
        setTimeout(() => {
          setSkipped(false);
          setWordCount(suggested.wordCount);
          setDeadlinePreset(suggested.deadlinePreset);
          setCustomDate(
            formatDateInputValue(
              computeDeadlineFromPreset(suggested.deadlinePreset)
            )
          );
          setStep(4);
        }, 160);
      } else if (step === 4) {
        if (idx !== -1 && GOAL_WORD_PRESETS[idx]) {
          setWordCount(GOAL_WORD_PRESETS[idx].wordCount);
          setCustomWords("");
        } else if (e.key === "Enter") {
          e.preventDefault();
          handleSave(false);
        }
      } else if (e.key === "Enter" && step < 4) {
        e.preventDefault();
        advanceSurvey();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, reason, role, level, handleSave, advanceSurvey]);

  const effectiveWords = customWords.trim()
    ? Math.max(0, parseInt(customWords.trim(), 10) || 0)
    : wordCount;

  const effectiveDeadline =
    deadlinePreset === "custom"
      ? new Date(`${customDate}T23:59:59`)
      : computeDeadlineFromPreset(deadlinePreset);

  const previewDaily =
    effectiveWords >= 20 && !Number.isNaN(effectiveDeadline.getTime())
      ? computeDailyTarget(effectiveWords, effectiveDeadline, 0)
      : null;

  const firstName = name.split(" ")[0] || "";

  return (
    <div className="relative flex min-h-screen flex-col bg-bg">
      {/* Minimal top strip: subtle progress + theme toggle */}
      <div className="fixed inset-x-0 top-0 z-20 flex h-16 items-center justify-between px-8">
        <div className="flex items-center gap-2">
          {[0, 1, 2, 3, 4].map((dot) => (
            <span
              key={dot}
              className={`h-1.5 rounded-full transition-all duration-200 ${
                dot === step
                  ? "w-6 bg-text"
                  : dot < step
                  ? "w-1.5 bg-text-muted"
                  : "w-1.5 bg-border-strong"
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-3">
          {step < 4 && (
            <button
              type="button"
              onClick={() => goToGoalStep(true)}
              className="rounded-[8px] px-3 py-1.5 text-[13px] font-medium text-text-subtle transition-colors hover:bg-surface hover:text-text"
            >
              Skip
            </button>
          )}
          <ThemeToggle quiet />
        </div>
      </div>

      {/* Centered calm survey / goal card */}
      <main className="flex flex-1 flex-col items-center justify-center px-8 py-20">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[580px]"
          >
            {step === 0 && (
              <div>
                <p className="mb-3 text-center text-[12px] font-medium uppercase tracking-[0.12em] text-text-subtle">
                  {firstName ? `Welcome, ${firstName}` : "Welcome"}
                </p>
                <h1 className="text-center font-serif text-[38px] font-medium leading-[1.15] tracking-[-0.02em] text-text">
                  Why are you learning English?
                </h1>
                <div className="mt-9 grid grid-cols-1 gap-3">
                  {REASON_OPTIONS.map((opt, idx) => {
                    const selected = reason === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setReason(opt.id);
                          setTimeout(() => setStep(1), 160);
                        }}
                        className={`flex items-center justify-between rounded-[12px] border px-5 py-4 text-left transition-colors ${
                          selected
                            ? "border-text bg-surface"
                            : "border-border bg-surface-elevated hover:border-border-strong"
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <span className="kbd">{idx + 1}</span>
                          <div>
                            <p className="font-serif text-[20px] font-medium text-text">
                              {opt.label}
                            </p>
                            <p className="text-[13px] text-text-subtle">
                              {opt.hint}
                            </p>
                          </div>
                        </div>
                        {selected && <Check className="h-4 w-4 text-text" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 1 && (
              <div>
                <h1 className="text-center font-serif text-[38px] font-medium leading-[1.15] tracking-[-0.02em] text-text">
                  Which describes you best?
                </h1>
                <div className="mt-9 grid grid-cols-2 gap-3">
                  {ROLE_OPTIONS.map((opt, idx) => {
                    const selected = role === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setRole(opt.id);
                          setTimeout(() => setStep(2), 160);
                        }}
                        className={`flex min-h-[82px] items-center justify-between rounded-[12px] border px-5 py-4 text-left transition-colors ${
                          selected
                            ? "border-text bg-surface"
                            : "border-border bg-surface-elevated hover:border-border-strong"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="kbd">{idx + 1}</span>
                          <span className="font-serif text-[19px] font-medium text-text">
                            {opt.label}
                          </span>
                        </div>
                        {selected && <Check className="h-4 w-4 text-text" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h1 className="text-center font-serif text-[38px] font-medium leading-[1.15] tracking-[-0.02em] text-text">
                  What’s your current level?
                </h1>
                <div className="mt-9 grid grid-cols-1 gap-3">
                  {LEVEL_OPTIONS.map((opt, idx) => {
                    const selected = level === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setLevel(opt.id);
                          setTimeout(() => setStep(3), 160);
                        }}
                        className={`flex items-center justify-between rounded-[12px] border px-5 py-4 text-left transition-colors ${
                          selected
                            ? "border-text bg-surface"
                            : "border-border bg-surface-elevated hover:border-border-strong"
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <span className="kbd">{idx + 1}</span>
                          <div>
                            <p className="font-serif text-[20px] font-medium text-text">
                              {opt.label}
                            </p>
                            <p className="text-[13px] text-text-subtle">
                              {opt.hint}
                            </p>
                          </div>
                        </div>
                        {selected && <Check className="h-4 w-4 text-text" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <h1 className="text-center font-serif text-[38px] font-medium leading-[1.15] tracking-[-0.02em] text-text">
                  How much time per day?
                </h1>
                <div className="mt-9 grid grid-cols-2 gap-3">
                  {DAILY_TIME_OPTIONS.map((opt, idx) => {
                    const selected = dailyMinutes === opt.minutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        onClick={() => {
                          setDailyMinutes(opt.minutes);
                          const suggested = suggestGoalFromSurvey({
                            surveyReason: reason,
                            surveyRole: role,
                            surveyLevel: level,
                            surveyDailyMinutes: opt.minutes,
                          });
                          setTimeout(() => {
                            setSkipped(false);
                            setWordCount(suggested.wordCount);
                            setDeadlinePreset(suggested.deadlinePreset);
                            setCustomDate(
                              formatDateInputValue(
                                computeDeadlineFromPreset(
                                  suggested.deadlinePreset
                                )
                              )
                            );
                            setStep(4);
                          }, 160);
                        }}
                        className={`flex min-h-[88px] flex-col justify-between rounded-[12px] border p-5 text-left transition-colors ${
                          selected
                            ? "border-text bg-surface"
                            : "border-border bg-surface-elevated hover:border-border-strong"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="font-serif text-[21px] font-medium text-text">
                            {opt.label}
                          </span>
                          <span className="kbd">{idx + 1}</span>
                        </div>
                        <span className="mt-1 text-[13px] text-text-subtle">
                          {opt.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="rounded-[12px] border border-border bg-surface-elevated p-8">
                <div className="text-center">
                  <h1 className="font-serif text-[36px] font-medium leading-[1.12] tracking-[-0.02em] text-text">
                    Set your goal
                  </h1>
                  <p className="mx-auto mt-3 max-w-[440px] text-[15px] leading-[1.6] text-text-muted">
                    This sets your daily target, shows your progress, and
                    unlocks a final exam built from the words you struggle with
                    most. You can change it anytime in Settings.
                  </p>
                </div>

                {/* Target word count */}
                <div className="mt-8">
                  <p className="mb-2.5 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
                    Target words
                  </p>
                  <div className="grid grid-cols-4 gap-2.5">
                    {GOAL_WORD_PRESETS.map((preset, idx) => {
                      const active =
                        !customWords.trim() && wordCount === preset.wordCount;
                      return (
                        <button
                          key={preset.wordCount}
                          type="button"
                          onClick={() => {
                            setWordCount(preset.wordCount);
                            setCustomWords("");
                          }}
                          className={`flex h-12 flex-col items-center justify-center rounded-[10px] border text-[15px] font-medium tabular-nums transition-colors ${
                            active
                              ? "border-text bg-surface text-text"
                              : "border-border bg-bg text-text-muted hover:border-border-strong hover:text-text"
                          }`}
                          title={`Shortcut ${idx + 1}`}
                        >
                          {preset.wordCount}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="number"
                    min={20}
                    max={10000}
                    value={customWords}
                    onChange={(e) => setCustomWords(e.target.value)}
                    placeholder="Or enter a custom word count…"
                    className="mt-2.5 h-10 w-full rounded-[10px] border border-border bg-bg px-3.5 text-[14px] text-text placeholder:text-text-subtle focus:border-text focus:outline-none"
                  />
                </div>

                {/* Deadline */}
                <div className="mt-6">
                  <p className="mb-2.5 text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
                    Deadline
                  </p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        { id: "month", label: "End of month" },
                        { id: "two_months", label: "2 months" },
                        { id: "three_months", label: "3 months" },
                      ] as const
                    ).map((opt) => {
                      const active = deadlinePreset === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setDeadlinePreset(opt.id);
                            setCustomDate(
                              formatDateInputValue(
                                computeDeadlineFromPreset(opt.id)
                              )
                            );
                          }}
                          className={`h-11 rounded-[10px] border px-3 text-[14px] font-medium transition-colors ${
                            active
                              ? "border-text bg-surface text-text"
                              : "border-border bg-bg text-text-muted hover:border-border-strong hover:text-text"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="date"
                    value={customDate}
                    min={formatDateInputValue(new Date())}
                    onChange={(e) => {
                      setCustomDate(e.target.value);
                      setDeadlinePreset("custom");
                    }}
                    className="mt-2.5 h-10 w-full rounded-[10px] border border-border bg-bg px-3.5 text-[14px] text-text focus:border-text focus:outline-none"
                  />
                </div>

                {previewDaily !== null && (
                  <p className="mt-5 text-center text-[13px] text-text-muted tabular-nums">
                    That’s roughly{" "}
                    <strong className="font-medium text-text">
                      {previewDaily} words / day
                    </strong>
                    .
                  </p>
                )}

                {error && (
                  <p className="mt-4 rounded-[8px] border border-incorrect-border bg-incorrect-bg px-3 py-2 text-center text-[13px] text-incorrect">
                    {error}
                  </p>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSave(false)}
                  className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-accent text-[15px] font-medium text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>Save goal and begin</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                <div className="mt-4 text-center">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSave(true)}
                    className="text-[13px] text-text-subtle underline decoration-border-strong underline-offset-4 transition-colors hover:text-text"
                  >
                    Decide later
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
