import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const token = req.cookies.get("afterwatch_token")?.value;
  const payload = token ? verifyAuthToken(token) : null;

  if (!payload) {
    return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });
  }

  const body = await req.json();
  const { commentId, reason } = body as { commentId: number; reason: string };

  if (!commentId || !reason?.trim()) {
    return NextResponse.json({ ok: false, error: "Missing fields" }, { status: 400 });
  }

  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!comment) {
    return NextResponse.json({ ok: false, error: "Comment not found" }, { status: 404 });
  }

  // Upsert — aynı kullanıcı aynı yorumu iki kez report edemez
  await prisma.report.upsert({
    where: { userId_commentId: { userId: payload.id, commentId } },
    update: { reason: reason.trim() },
    create: { userId: payload.id, commentId, reason: reason.trim() },
  });

  return NextResponse.json({ ok: true });
}
