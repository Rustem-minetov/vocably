import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { folderSplitSchema } from "@/lib/validators";
import { getUserFoldersSummary, splitUserWordsIntoFolders } from "@/lib/folders";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = folderSplitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid split options" },
      { status: 400 }
    );
  }

  const result = await splitUserWordsIntoFolders(
    session.user.id,
    parsed.data.size,
    parsed.data.scope,
    parsed.data.prefix
  );
  const summary = await getUserFoldersSummary(session.user.id);

  return NextResponse.json({ ...result, ...summary });
}
