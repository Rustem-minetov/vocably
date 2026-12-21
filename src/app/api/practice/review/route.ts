import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { reviewItemSchema } from "@/lib/validators";
import { recordWordReview } from "@/lib/review-service";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = reviewItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const result = await recordWordReview({
    userId: session.user.id,
    ...parsed.data,
  });

  if (!result) {
    return NextResponse.json({ error: "Word not in user list" }, { status: 404 });
  }

  return NextResponse.json(result);
}
