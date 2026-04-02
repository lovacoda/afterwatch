import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";
import { reportLimiter, rateLimit } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  const me = await getUserFromRequest(req);

  if (!me) {
    return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });
  }

  const limited = await rateLimit(reportLimiter, `report:${me.id}`);
  if (limited) return limited;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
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
    where: { userId_commentId: { userId: me.id, commentId } },
    update: { reason: reason.trim() },
    create: { userId: me.id, commentId, reason: reason.trim() },
  });

  return NextResponse.json({ ok: true });
}
