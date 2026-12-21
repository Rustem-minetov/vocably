import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { reviewBatchSchema } from "@/lib/validators";

/**
 * Turns a list of still-weak words (e.g. from exam results) into an immediate review batch
 * by scheduling them as due now and marking them `learning`.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = reviewBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid wordIds" }, { status: 400 });
  }

  const now = new Date();
  const updated = await prisma.userWord.updateMany({
    where: {
      userId: session.user.id,
      wordId: { in: parsed.data.wordIds },
    },
    data: {
      status: "learning",
      dueAt: now,
    },
  });

  return NextResponse.json({ scheduledCount: updated.count });
}
