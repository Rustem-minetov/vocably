"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Pause, Play, X } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

interface GameFocusShellProps {
  /** 0..100 progress or remaining-time percentage for the thin top bar */
  progressPct: number;
  label: string;
  meta?: string;
  paused: boolean;
  onTogglePause: () => void;
  onExit: () => void;
  children: React.ReactNode;
}

/**
 * Shared distraction-free Focus Mode shell for all typing games.
 * Shows ONLY the thin top progress/timer bar, the centered game, and 3 quiet buttons
 * (exit, pause, theme). Pressing Esc toggles the calm pause/exit overlay.
 */
export function GameFocusShell({
  progressPct,
  label,
  meta,
  paused,
  onTogglePause,
  onExit,
  children,
}: GameFocusShellProps) {
  const [topHovered, setTopHovered] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onTogglePause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onTogglePause]);

  return (
    <div className="relative flex min-h-screen flex-col bg-bg">
      {/* Thin top progress / timer bar */}
      <div className="fixed inset-x-0 top-0 z-40 h-[2px] bg-border">
        <motion.div
          className="h-full bg-text"
          initial={false}
          animate={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
          transition={{ duration: 0.14, ease: "linear" }}
        />
      </div>

      {/* Top edge hover strip with 3 quiet buttons */}
      <div
        className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between px-7"
        onMouseEnter={() => setTopHovered(true)}
        onMouseLeave={() => setTopHovered(false)}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            aria-label="Exit game"
            title="Exit"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-subtle transition-colors hover:bg-surface hover:text-text"
          >
            <X className="h-4 w-4 stroke-[1.75]" />
          </button>
          <span
            className={`text-[13px] text-text-subtle transition-opacity duration-200 ${
              topHovered ? "opacity-100" : "opacity-0"
            }`}
          >
            {label}
            {meta ? ` · ${meta}` : ""}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePause}
            aria-label={paused ? "Resume game" : "Pause game"}
            title="Pause (Esc)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-subtle transition-colors hover:bg-surface hover:text-text"
          >
            {paused ? (
              <Play className="h-3.5 w-3.5 stroke-[1.75]" />
            ) : (
              <Pause className="h-3.5 w-3.5 stroke-[1.75]" />
            )}
          </button>
          <ThemeToggle quiet />
        </div>
      </div>

      <main className="flex flex-1 flex-col items-center justify-center px-10 py-20">
        {children}
      </main>

      {/* Calm Pause / Exit overlay */}
      <AnimatePresence>
        {paused && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-bg/90 backdrop-blur-[2px]"
          >
            <div className="w-full max-w-[340px] rounded-[12px] border border-border bg-surface-elevated p-7 text-center">
              <h2 className="font-serif text-[28px] font-medium text-text">
                Paused
              </h2>
              <p className="mt-1.5 text-[14px] text-text-muted">
                Press <span className="kbd mx-0.5">Esc</span> to resume.
              </p>
              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-accent text-[14px] font-medium text-accent-fg hover:opacity-90"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="h-10 w-full rounded-[10px] border border-border-strong bg-bg text-[14px] font-medium text-text-muted hover:bg-surface hover:text-text"
                >
                  Exit game
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
