import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { wordInputSchema } from "@/lib/validators";
import { ensureUserStarterWords } from "@/lib/user-data";
import { getUserFoldersSummary } from "@/lib/folders";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  await ensureUserStarterWords(userId);
  const { folders, unassignedCount } = await getUserFoldersSummary(userId);

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const status = (url.searchParams.get("status") ?? "").trim();
  const pos = (url.searchParams.get("pos") ?? "").trim();
  const folderParam = (url.searchParams.get("folder") ?? "").trim();

  const folderWhere =
    folderParam === "unassigned"
      ? { folderId: null }
      : folderParam && folderParam !== "all"
      ? { folderId: folderParam }
      : {};

  const rows = await prisma.userWord.findMany({
    where: {
      userId,
      ...folderWhere,
      ...(status && status !== "all" ? { status } : {}),
      word: {
        ...(pos && pos !== "all" ? { partOfSpeech: pos } : {}),
        ...(q
          ? {
              OR: [
                { english: { contains: q, mode: "insensitive" } },
                { russian: { contains: q, mode: "insensitive" } },
                { definition: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
    },
    include: {
      word: true,
      folder: { select: { id: true, name: true } },
    },
    orderBy: [{ word: { english: "asc" } }],
  });

  const counts = await prisma.userWord.groupBy({
    by: ["status"],
    where: { userId },
    _count: { _all: true },
  });

  const summary = {
    total: 0,
    new: 0,
    learning: 0,
    known: 0,
  };
  for (const c of counts) {
    summary.total += c._count._all;
    if (c.status === "new") summary.new = c._count._all;
    if (c.status === "learning") summary.learning = c._count._all;
    if (c.status === "known") summary.known = c._count._all;
  }

  const words = rows.map((row) => ({
    id: row.word.id,
    userWordId: row.id,
    folderId: row.folderId,
    folderName: row.folder?.name ?? null,
    english: row.word.english,
    partOfSpeech: row.word.partOfSpeech,
    definition: row.word.definition,
    russian: row.word.russian,
    example: row.word.example,
    ipa: row.word.ipa,
    isSeed: row.word.isSeed,
    status: row.status,
    repetitions: row.repetitions,
    intervalDays: row.intervalDays,
    easeFactor: row.easeFactor,
    dueAt: row.dueAt.toISOString(),
    correctCount: row.correctCount,
    wrongCount: row.wrongCount,
  }));

  return NextResponse.json({ words, summary, folders, unassignedCount });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const body = await req.json();
  const parsed = wordInputSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid word data" },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Validate folder ownership if provided
  let validFolderId: string | null = null;
  if (data.folderId) {
    const folder = await prisma.wordFolder.findFirst({
      where: { id: data.folderId, userId },
      select: { id: true },
    });
    if (folder) validFolderId = folder.id;
  }

  const created = await prisma.$transaction(async (tx) => {
    const word = await tx.word.create({
      data: {
        english: data.english,
        russian: data.russian,
        definition: data.definition,
        partOfSpeech: data.partOfSpeech,
        example: data.example ?? "",
        ipa: data.ipa || null,
        isSeed: false,
        createdById: userId,
      },
    });

    const userWord = await tx.userWord.create({
      data: {
        userId,
        wordId: word.id,
        folderId: validFolderId,
        status: "new",
        dueAt: new Date(),
      },
      include: { folder: { select: { name: true } } },
    });

    return {
      id: word.id,
      userWordId: userWord.id,
      folderId: userWord.folderId,
      folderName: userWord.folder?.name ?? null,
      english: word.english,
      partOfSpeech: word.partOfSpeech,
      definition: word.definition,
      russian: word.russian,
      example: word.example,
      ipa: word.ipa,
      isSeed: word.isSeed,
      status: userWord.status,
      repetitions: userWord.repetitions,
      intervalDays: userWord.intervalDays,
      easeFactor: userWord.easeFactor,
      dueAt: userWord.dueAt.toISOString(),
      correctCount: userWord.correctCount,
      wrongCount: userWord.wrongCount,
    };
  });

  return NextResponse.json({ word: created }, { status: 201 });
}
