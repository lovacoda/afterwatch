import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { RateLimiterMemory } from "rate-limiter-flexible";
import { getIp, rateLimit } from "@/lib/rateLimit";

const leaderboardLimiter = new RateLimiterMemory({
  points: 20,
  duration: 60,
});

export async function GET(req: NextRequest) {
  const limited = await rateLimit(leaderboardLimiter, getIp(req));
  if (limited) return limited;
  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = page === 1 ? 100 : 500;
  const skip = page === 1 ? 0 : 100 + (page - 2) * 500;

  const results = await prisma.comment.groupBy({
    by: ["userId"],
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    skip,
    take: limit,
  });

  const total = await prisma.comment.groupBy({
    by: ["userId"],
    _count: { id: true },
  });

  if (results.length === 0) {
    return NextResponse.json({ ok: true, commenters: [], total: total.length });
  }

  const users = await prisma.user.findMany({
    where: { id: { in: results.map((r) => r.userId) } },
    select: { id: true, username: true, avatarUrl: true },
  });

  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));

  const commenters = results.map((r, i) => ({
    rank: skip + i + 1,
    username: userMap[r.userId]?.username ?? "",
    avatarUrl: userMap[r.userId]?.avatarUrl ?? null,
    commentCount: r._count.id,
  }));

  return NextResponse.json({ ok: true, commenters, total: total.length });
}
