import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { folderCreateSchema } from "@/lib/validators";
import { getUserFoldersSummary } from "@/lib/folders";
import { ensureUserStarterWords } from "@/lib/user-data";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureUserStarterWords(session.user.id);
  const data = await getUserFoldersSummary(session.user.id);
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = folderCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid folder name" },
      { status: 400 }
    );
  }

  const userId = session.user.id;
  const maxPos = await prisma.wordFolder.aggregate({
    where: { userId },
    _max: { position: true },
  });

  const folder = await prisma.wordFolder.create({
    data: {
      userId,
      name: parsed.data.name,
      position: (maxPos._max.position ?? -1) + 1,
    },
    select: { id: true, name: true, position: true },
  });

  return NextResponse.json(
    {
      folder: {
        ...folder,
        total: 0,
        known: 0,
        learning: 0,
        fresh: 0,
        weak: 0,
        due: 0,
      },
    },
    { status: 201 }
  );
}
