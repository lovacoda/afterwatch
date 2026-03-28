import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

function getUser(req: NextRequest) {
  const token = req.cookies.get("afterwatch_token")?.value;
  if (!token) return null;
  return verifyAuthToken(token);
}

// POST /api/likes — toggle like on a comment
export async function POST(req: NextRequest) {
  const me = getUser(req);
  if (!me) return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });

  const { commentId } = await req.json();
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
