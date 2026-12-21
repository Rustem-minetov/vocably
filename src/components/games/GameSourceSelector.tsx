"use client";

import type { GameBatch, GameSourceSelection } from "@/lib/games/types";

interface Props {
  batches: GameBatch[];
  totalWords: number;
  weakCount: number;
  value: GameSourceSelection;
  onChange: (next: GameSourceSelection) => void;
}

export function GameSourceSelector({
  batches,
  totalWords,
  weakCount,
  value,
  onChange,
}: Props) {
  const toggleBatch = (idx: number) => {
    const exists = value.batchIndices.includes(idx);
    const nextIndices = exists
      ? value.batchIndices.filter((i) => i !== idx)
      : [...value.batchIndices, idx].sort((a, b) => a - b);

    if (nextIndices.length === 0) {
      onChange({ type: "all", batchIndices: [] });
    } else {
      onChange({ type: "batches", batchIndices: nextIndices });
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-text-subtle">
        Word source
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onChange({ type: "all", batchIndices: [] })}
          className={`h-9 rounded-[10px] border px-3.5 text-[13px] font-medium tabular-nums transition-colors ${
            value.type === "all"
              ? "border-text bg-surface text-text"
              : "border-border bg-bg text-text-muted hover:border-border-strong hover:text-text"
          }`}
        >
          All words ({totalWords})
        </button>

        <button
          type="button"
          onClick={() => onChange({ type: "weak", batchIndices: [] })}
          className={`h-9 rounded-[10px] border px-3.5 text-[13px] font-medium tabular-nums transition-colors ${
            value.type === "weak"
              ? "border-text bg-surface text-text"
              : "border-border bg-bg text-text-muted hover:border-border-strong hover:text-text"
          }`}
        >
          Weak words ({weakCount})
        </button>
      </div>

      {batches.length > 1 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {batches.map((b) => {
            const active =
              value.type === "batches" && value.batchIndices.includes(b.index);
            return (
              <button
                key={b.index}
                type="button"
                onClick={() => toggleBatch(b.index)}
                className={`rounded-[8px] border px-2.5 py-1 text-[12px] transition-colors ${
                  active
                    ? "border-text bg-surface text-text font-medium"
                    : "border-border bg-surface-elevated text-text-subtle hover:border-border-strong hover:text-text"
                }`}
              >
                {b.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
