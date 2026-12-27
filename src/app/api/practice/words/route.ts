import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getGuestPracticeWords, getUserPracticeWords } from "@/lib/user-data";
import { getUserFoldersSummary } from "@/lib/folders";

export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({
      isGuest: true,
      sessionLength: 8,
      words: getGuestPracticeWords(),
      folders: [],
    });
  }

  const [user, words, { folders }] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { sessionLength: true },
    }),
    getUserPracticeWords(session.user.id),
    getUserFoldersSummary(session.user.id),
  ]);

  return NextResponse.json({
    isGuest: false,
    sessionLength: user?.sessionLength ?? 12,
    words,
    folders,
  });
}
