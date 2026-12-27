import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { wordUpdateSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: wordId } = await context.params;
  const userId = session.user.id;

  const userWord = await prisma.userWord.findUnique({
    where: { userId_wordId: { userId, wordId } },
    include: { word: true },
  });

  if (!userWord) {
    return NextResponse.json({ error: "Word not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = wordUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const hasWordFields =
    data.english !== undefined ||
    data.russian !== undefined ||
    data.definition !== undefined ||
    data.partOfSpeech !== undefined ||
    data.example !== undefined ||
    data.ipa !== undefined;

  let nextFolderId: string | null | undefined = undefined;
  if (data.folderId !== undefined) {
    if (data.folderId === null || data.folderId === "") {
      nextFolderId = null;
    } else {
      const f = await prisma.wordFolder.findFirst({
        where: { id: data.folderId, userId },
        select: { id: true },
      });
      nextFolderId = f ? f.id : null;
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    let targetWordId = wordId;

    if (hasWordFields) {
      if (userWord.word.isSeed) {
        // Clone shared seed word so editing doesn't mutate other users' lists
        const cloned = await tx.word.create({
          data: {
            english: data.english ?? userWord.word.english,
            russian: data.russian ?? userWord.word.russian,
            definition: data.definition ?? userWord.word.definition,
            partOfSpeech: data.partOfSpeech ?? userWord.word.partOfSpeech,
            example: data.example ?? userWord.word.example,
            ipa: data.ipa !== undefined ? data.ipa : userWord.word.ipa,
            isSeed: false,
            createdById: userId,
          },
        });
        targetWordId = cloned.id;
        await tx.userWord.update({
          where: { id: userWord.id },
          data: {
            wordId: cloned.id,
            ...(data.status ? { status: data.status } : {}),
            ...(nextFolderId !== undefined ? { folderId: nextFolderId } : {}),
          },
        });
      } else {
        await tx.word.update({
          where: { id: wordId },
          data: {
            ...(data.english !== undefined ? { english: data.english } : {}),
            ...(data.russian !== undefined ? { russian: data.russian } : {}),
            ...(data.definition !== undefined ? { definition: data.definition } : {}),
            ...(data.partOfSpeech !== undefined ? { partOfSpeech: data.partOfSpeech } : {}),
            ...(data.example !== undefined ? { example: data.example } : {}),
            ...(data.ipa !== undefined ? { ipa: data.ipa || null } : {}),
          },
        });
      }
    }

    if (
      (data.status || nextFolderId !== undefined) &&
      !(hasWordFields && userWord.word.isSeed)
    ) {
      await tx.userWord.update({
        where: { id: userWord.id },
        data: {
          ...(data.status ? { status: data.status } : {}),
          ...(nextFolderId !== undefined ? { folderId: nextFolderId } : {}),
          ...(data.status === "new"
            ? { repetitions: 0, intervalDays: 0, dueAt: new Date() }
            : {}),
        },
      });
    }

    const fresh = await tx.userWord.findUnique({
      where: { userId_wordId: { userId, wordId: targetWordId } },
      include: { word: true, folder: { select: { name: true } } },
    });
    return fresh!;
  });

  return NextResponse.json({
    word: {
      id: updated.word.id,
      userWordId: updated.id,
      folderId: updated.folderId,
      folderName: updated.folder?.name ?? null,
      english: updated.word.english,
      partOfSpeech: updated.word.partOfSpeech,
      definition: updated.word.definition,
      russian: updated.word.russian,
      example: updated.word.example,
      ipa: updated.word.ipa,
      isSeed: updated.word.isSeed,
      status: updated.status,
      repetitions: updated.repetitions,
      intervalDays: updated.intervalDays,
      easeFactor: updated.easeFactor,
      dueAt: updated.dueAt.toISOString(),
      correctCount: updated.correctCount,
      wrongCount: updated.wrongCount,
    },
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: wordId } = await context.params;
  const userId = session.user.id;

  const userWord = await prisma.userWord.findUnique({
    where: { userId_wordId: { userId, wordId } },
    include: { word: true },
  });

  if (!userWord) {
    return NextResponse.json({ error: "Word not found" }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.userWord.delete({ where: { id: userWord.id } });
    if (!userWord.word.isSeed && userWord.word.createdById === userId) {
      await tx.word.delete({ where: { id: wordId } }).catch(() => undefined);
    }
  });

  return NextResponse.json({ ok: true });
}
