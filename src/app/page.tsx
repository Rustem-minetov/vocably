"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
import { TopNav } from "@/components/TopNav";
import { PageTransition } from "@/components/PageTransition";

const DEMO_OPTIONS = [
  { id: "1", label: "ограничение", correct: false },
  { id: "2", label: "двусмысленность", correct: true },
  { id: "3", label: "проницательность", correct: false },
  { id: "4", label: "неизбежность", correct: false },
];

export default function LandingPage() {
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <TopNav />

      <main className="mx-auto flex w-full max-w-[960px] flex-1 flex-col justify-center px-8 py-16">
        <PageTransition className="grid grid-cols-[1.15fr_0.85fr] items-center gap-16">
          <div>
            <p className="mb-4 text-[12px] font-medium uppercase tracking-[0.14em] text-text-subtle">
              English · Русский
            </p>
            <h1 className="font-serif text-[56px] font-medium leading-[1.06] tracking-[-0.025em] text-text">
              A quiet room for learning English words.
            </h1>
            <p className="mt-6 max-w-[460px] text-[18px] leading-[1.6] text-text-muted">
              Five focused exercises, gentle spaced repetition, and a
              distraction-free screen inspired by classic word puzzles.
            </p>

            <div className="mt-9 flex items-center gap-3.5">
              <Link
                href="/signup"
                className="inline-flex h-12 items-center gap-2 rounded-[10px] bg-accent px-6 text-[15px] font-medium text-accent-fg transition-opacity hover:opacity-90"
              >
                <span>Create free account</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/practice?guest=1&mode=mixed"
                className="inline-flex h-12 items-center rounded-[10px] border border-border-strong bg-surface-elevated px-5 text-[15px] font-medium text-text transition-colors hover:bg-surface"
              >
                Try a guest session
              </Link>
            </div>

            <div className="mt-10 flex items-center gap-8 border-t border-border pt-6 text-[13px] text-text-subtle">
              <span>210 curated starter words</span>
              <span>Keyboard-first UX</span>
              <span>Light &amp; dark paper themes</span>
            </div>
          </div>

          {/* Calm interactive card preview */}
          <div className="rounded-[12px] border border-border bg-surface-elevated p-8">
            <div className="mb-6 flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.12em] text-text-subtle">
              <span>EN → RU</span>
              <span>Preview</span>
            </div>

            <div className="mb-7 text-center">
              <p className="font-serif text-[38px] font-medium leading-tight tracking-[-0.02em] text-text">
                ambiguity
              </p>
              <p className="mt-1.5 font-mono text-[12px] text-text-subtle">
                /ˌæmbɪˈɡjuːəti/ · noun
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              {DEMO_OPTIONS.map((opt, idx) => {
                const isPicked = picked === opt.id;
                const showCorrect = picked !== null && opt.correct;
                const showWrong = isPicked && !opt.correct;

                return (
                  <motion.button
                    key={opt.id}
                    type="button"
                    whileTap={{ scale: 0.99 }}
                    onClick={() => setPicked(opt.id)}
                    className={`flex h-12 items-center justify-between rounded-[10px] border px-4 text-left text-[15px] transition-colors duration-150 ${
                      showCorrect
                        ? "border-correct-border bg-correct-bg text-correct"
                        : showWrong
                        ? "border-incorrect-border bg-incorrect-bg text-incorrect"
                        : "border-border bg-bg text-text hover:border-border-strong"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="kbd">{idx + 1}</span>
                      <span>{opt.label}</span>
                    </span>
                    {showCorrect && <Check className="h-4 w-4 stroke-[2.2]" />}
                  </motion.button>
                );
              })}
            </div>

            <div className="mt-5 flex h-5 items-center justify-center text-[13px] text-text-subtle">
              {picked ? (
                <button
                  type="button"
                  onClick={() => setPicked(null)}
                  className="underline decoration-border-strong underline-offset-4 hover:text-text"
                >
                  Reset preview
                </button>
              ) : (
                <span>Click an option to preview instant feedback</span>
              )}
            </div>
          </div>
        </PageTransition>
      </main>
    </div>
  );
}
