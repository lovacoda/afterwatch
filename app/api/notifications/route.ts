import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const me = await getUserFromRequest(req);
  if (!me) return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });

  // Clean up notifications older than 30 days
  await prisma.notification.deleteMany({
    where: {
      userId: me.id,
      createdAt: { lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    },
  });

  const notifications = await prisma.notification.findMany({
    where: { userId: me.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      actor: { select: { username: true, avatarUrl: true } },
      comment: { select: { text: true } },
    },
  });

  return NextResponse.json({ ok: true, notifications });
}

export async function PATCH(req: NextRequest) {
  const me = await getUserFromRequest(req);
  if (!me) return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });

  await prisma.notification.updateMany({
    where: { userId: me.id, read: false },
    data: { read: true },
  });

  return NextResponse.json({ ok: true });
}
