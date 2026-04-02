import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { likeLimiter, rateLimit } from "@/lib/rateLimit";

// POST /api/likes — toggle like on a comment
export async function POST(req: NextRequest) {
  const me = await getUserFromRequest(req);
  if (!me) return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });

  const limited = await rateLimit(likeLimiter, `like:${me.id}`);
  if (limited) return limited;

  let commentId: number;
  try {
    ({ commentId } = await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
  if (!commentId) return NextResponse.json({ ok: false, error: "Missing commentId" }, { status: 400 });


  const existing = await prisma.like.findUnique({
    where: { userId_commentId: { userId: me.id, commentId } },
  });

  if (existing) {
    await prisma.like.delete({ where: { userId_commentId: { userId: me.id, commentId } } });
    const count = await prisma.like.count({ where: { commentId } });
    return NextResponse.json({ ok: true, liked: false, count });
  } else {
    await prisma.like.create({ data: { userId: me.id, commentId } });
    const count = await prisma.like.count({ where: { commentId } });
    return NextResponse.json({ ok: true, liked: true, count });
  }
}
