"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

export function ThemeToggle({ quiet = false }: { quiet?: boolean }) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Light theme" : "Dark theme"}
      className={
        quiet
          ? "inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-subtle transition-colors duration-150 hover:bg-surface hover:text-text"
          : "inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-surface-elevated text-text-muted transition-colors duration-150 hover:border-border-strong hover:text-text"
      }
    >
      {isDark ? <Sun className="h-4 w-4 stroke-[1.75]" /> : <Moon className="h-4 w-4 stroke-[1.75]" />}
    </button>
  );
}
