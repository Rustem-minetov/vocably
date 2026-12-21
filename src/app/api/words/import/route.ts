import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { importWordsSchema } from "@/lib/validators";
import { parseWordCSV } from "@/lib/csv";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const body = await req.json();
  const parsed = importWordsSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid CSV data" },
      { status: 400 }
    );
  }

  const { words, errors } = parseWordCSV(parsed.data.csv);

  if (words.length === 0) {
    return NextResponse.json(
      { error: errors[0] ?? "No valid rows found in CSV.", errors },
      { status: 400 }
    );
  }

  // Deduplicate against existing words in user's list (case-insensitive)
  const existing = await prisma.userWord.findMany({
    where: { userId },
    select: { word: { select: { english: true } } },
  });
  const existingSet = new Set(existing.map((e) => e.word.english.toLowerCase()));

  const toCreate = words.filter((w) => {
    const key = w.english.toLowerCase();
    if (existingSet.has(key)) return false;
    existingSet.add(key);
    return true;
  });

  const now = new Date();
  let importedCount = 0;

  if (toCreate.length > 0) {
    await prisma.$transaction(async (tx) => {
      for (const w of toCreate) {
        const word = await tx.word.create({
          data: {
            english: w.english,
            russian: w.russian,
            definition: w.definition,
            partOfSpeech: w.partOfSpeech,
            example: w.example,
            ipa: w.ipa || null,
            isSeed: false,
            createdById: userId,
          },
        });
        await tx.userWord.create({
          data: {
            userId,
            wordId: word.id,
            status: "new",
            dueAt: now,
          },
        });
        importedCount++;
      }
    });
  }

  return NextResponse.json({
    importedCount,
    skippedDuplicates: words.length - toCreate.length,
    errors,
  });
}
