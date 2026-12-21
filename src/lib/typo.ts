export type SpellingVerdict = "exact" | "almost" | "wrong";

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Computes Damerau-Levenshtein distance (treats adjacent transpositions as 1 edit).
 */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0)
  );

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }

  return dp[m][n];
}

export interface SpellingCheck {
  verdict: SpellingVerdict;
  distance: number;
  normalizedInput: string;
  normalizedTarget: string;
}

/**
 * Tolerates minor typos with an "almost!" state:
 * - length <= 3: exact only
 * - length 4..6: distance 1 -> almost
 * - length >= 7: distance <= 2 -> almost
 */
export function checkSpelling(input: string, target: string): SpellingCheck {
  const normalizedInput = normalize(input);
  const normalizedTarget = normalize(target);

  if (normalizedInput === normalizedTarget) {
    return {
      verdict: "exact",
      distance: 0,
      normalizedInput,
      normalizedTarget,
    };
  }

  if (!normalizedInput) {
    return {
      verdict: "wrong",
      distance: normalizedTarget.length,
      normalizedInput,
      normalizedTarget,
    };
  }

  const distance = damerauLevenshtein(normalizedInput, normalizedTarget);
  const maxAllowed =
    normalizedTarget.length <= 3 ? 0 : normalizedTarget.length <= 6 ? 1 : 2;

  return {
    verdict: distance <= maxAllowed ? "almost" : "wrong",
    distance,
    normalizedInput,
    normalizedTarget,
  };
}
