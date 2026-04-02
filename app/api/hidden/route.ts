import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const me = await getUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });
  }

  let commentId: number;
  try {
    ({ commentId } = await req.json() as { commentId: number });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
  if (!commentId) {
    return NextResponse.json({ ok: false, error: "Missing commentId" }, { status: 400 });
  }

  const existing = await prisma.hiddenComment.findUnique({
    where: { userId_commentId: { userId: me.id, commentId } },
  });

  if (existing) {
    await prisma.hiddenComment.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true, hidden: false });
  } else {
    await prisma.hiddenComment.create({ data: { userId: me.id, commentId } });
    return NextResponse.json({ ok: true, hidden: true });
  }
}
