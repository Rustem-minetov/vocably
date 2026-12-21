import { prisma } from "@/lib/prisma";
import { getDailyDateKey } from "./engine";
import type { GamePersonalBests, SpeedMode, SprintMode } from "./types";

export async function getUserGamePersonalBests(
  userId: string
): Promise<GamePersonalBests> {
  const dateKey = getDailyDateKey();
  const [results, user, todayAttempt] = await Promise.all([
    prisma.gameResult.findMany({
      where: { userId },
      select: { game: true, mode: true, score: true, wpm: true, accuracy: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        dailyGameStreakCurrent: true,
        dailyGameStreakLongest: true,
      },
    }),
    prisma.dailyChallengeAttempt.findUnique({
      where: { userId_dateKey: { userId, dateKey } },
      select: {
        dateKey: true,
        score: true,
        totalItems: true,
        durationSec: true,
        pattern: true,
      },
    }),
  ]);

  const sprint: GamePersonalBests["sprint"] = {
    "30": null,
    "60": null,
    "90": null,
  };
  const speed: GamePersonalBests["speed"] = {
    time_60: null,
    words_25: null,
    words_50: null,
  };

  for (const r of results) {
    if (r.game === "sprint" && (r.mode === "30" || r.mode === "60" || r.mode === "90")) {
      const m = r.mode as SprintMode;
      const cur = sprint[m];
      if (!cur || r.score > cur.score || (r.score === cur.score && r.wpm > cur.wpm)) {
        sprint[m] = { score: r.score, wpm: r.wpm, accuracy: r.accuracy };
      }
    } else if (
      r.game === "speed" &&
      (r.mode === "time_60" || r.mode === "words_25" || r.mode === "words_50")
    ) {
      const m = r.mode as SpeedMode;
      const cur = speed[m];
      if (!cur || r.wpm > cur.wpm || (r.wpm === cur.wpm && r.accuracy > cur.accuracy)) {
        speed[m] = { wpm: r.wpm, accuracy: r.accuracy };
      }
    }
  }

  return {
    sprint,
    speed,
    daily: {
      streakCurrent: user?.dailyGameStreakCurrent ?? 0,
      streakLongest: user?.dailyGameStreakLongest ?? 0,
      completedToday: Boolean(todayAttempt),
      todayAttempt,
    },
  };
}
