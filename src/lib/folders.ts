import { prisma } from "@/lib/prisma";
import { DIFFICULTY_WEIGHTS } from "@/lib/difficulty";

export interface FolderSummary {
  id: string;
  name: string;
  position: number;
  total: number;
  known: number;
  learning: number;
  fresh: number;
  weak: number;
  due: number;
}

/**
 * Splits a user's words into evenly sized folders (default 10 words per folder).
 * - scope="all": replaces all existing folders and reassigns every word alphabetically.
 * - scope="unassigned": keeps existing folders intact and groups only words with folderId = null.
 */
export async function splitUserWordsIntoFolders(
  userId: string,
  size = 10,
  scope: "all" | "unassigned" = "all",
  prefix = "Folder"
): Promise<{ folderCount: number; wordCount: number }> {
  const safeSize = Math.max(3, Math.min(200, Math.round(size)));
  const cleanPrefix = prefix.trim() || "Folder";

  const words = await prisma.userWord.findMany({
    where: {
      userId,
      ...(scope === "unassigned" ? { folderId: null } : {}),
    },
    include: { word: { select: { english: true } } },
    orderBy: [{ word: { english: "asc" } }],
  });

  if (words.length === 0) {
    return { folderCount: 0, wordCount: 0 };
  }

  let startPosition = 0;
  let startNumber = 1;

  if (scope === "unassigned") {
    const existingCount = await prisma.wordFolder.count({ where: { userId } });
    startPosition = existingCount;
    startNumber = existingCount + 1;
  }

  await prisma.$transaction(async (tx) => {
    if (scope === "all") {
      await tx.userWord.updateMany({
        where: { userId },
        data: { folderId: null },
      });
      await tx.wordFolder.deleteMany({ where: { userId } });
    }

    let createdFolders = 0;
    for (let i = 0; i < words.length; i += safeSize) {
      const slice = words.slice(i, i + safeSize);
      const folder = await tx.wordFolder.create({
        data: {
          userId,
          name: `${cleanPrefix} ${startNumber + createdFolders}`,
          position: startPosition + createdFolders,
        },
        select: { id: true },
      });

      await tx.userWord.updateMany({
        where: {
          userId,
          id: { in: slice.map((w) => w.id) },
        },
        data: { folderId: folder.id },
      });
      createdFolders++;
    }
  });

  const folderCount = Math.ceil(words.length / safeSize);
  return { folderCount, wordCount: words.length };
}

/**
 * Ensures a user with words has at least one folder (splits by 10 automatically once).
 */
export async function ensureUserDefaultFolders(userId: string, size = 10) {
  const [folderCount, wordCount] = await Promise.all([
    prisma.wordFolder.count({ where: { userId } }),
    prisma.userWord.count({ where: { userId } }),
  ]);
  if (folderCount === 0 && wordCount > 0) {
    await splitUserWordsIntoFolders(userId, size, "all", "Folder");
  }
}

/**
 * Returns all folders for a user along with word counts & progress metrics.
 */
export async function getUserFoldersSummary(
  userId: string
): Promise<{ folders: FolderSummary[]; unassignedCount: number }> {
  await ensureUserDefaultFolders(userId, 10);

  const now = new Date();
  const [folders, userWords] = await Promise.all([
    prisma.wordFolder.findMany({
      where: { userId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true, name: true, position: true },
    }),
    prisma.userWord.findMany({
      where: { userId },
      select: {
        folderId: true,
        status: true,
        difficultyScore: true,
        dueAt: true,
      },
    }),
  ]);

  const map = new Map<string, FolderSummary>();
  for (const f of folders) {
    map.set(f.id, {
      id: f.id,
      name: f.name,
      position: f.position,
      total: 0,
      known: 0,
      learning: 0,
      fresh: 0,
      weak: 0,
      due: 0,
    });
  }

  let unassignedCount = 0;
  for (const uw of userWords) {
    if (!uw.folderId || !map.has(uw.folderId)) {
      unassignedCount++;
      continue;
    }
    const stat = map.get(uw.folderId)!;
    stat.total++;
    if (uw.status === "known") stat.known++;
    else if (uw.status === "learning") stat.learning++;
    else stat.fresh++;

    if (uw.difficultyScore >= DIFFICULTY_WEIGHTS.weakThreshold) stat.weak++;
    if (uw.status !== "new" && uw.dueAt <= now) stat.due++;
  }

  return {
    folders: folders.map((f) => map.get(f.id)!),
    unassignedCount,
  };
}
