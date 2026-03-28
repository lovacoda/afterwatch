import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const results = await prisma.comment.groupBy({
    by: ["userId"],
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 5,
  });

  if (results.length === 0) {
    return NextResponse.json({ ok: true, commenters: [] });
  }

  const users = await prisma.user.findMany({
    where: { id: { in: results.map((r) => r.userId) } },
    select: { id: true, username: true, avatarUrl: true },
  });

  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));

  const commenters = results.map((r) => ({
    username: userMap[r.userId]?.username ?? "",
    avatarUrl: userMap[r.userId]?.avatarUrl ?? null,
    commentCount: r._count.id,
  }));

  return NextResponse.json({ ok: true, commenters });
}
