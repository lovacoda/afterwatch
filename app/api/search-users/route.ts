import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { RateLimiterMemory } from "rate-limiter-flexible";
import { getIp, rateLimit } from "@/lib/rateLimit";

const searchUsersLimiter = new RateLimiterMemory({
  points: 30,
  duration: 60,
});

export async function GET(req: NextRequest) {
  const limited = await rateLimit(searchUsersLimiter, getIp(req));
  if (limited) return limited;

  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length < 1) {
    return NextResponse.json({ ok: true, users: [] });
  }

  const users = await prisma.user.findMany({
    where: {
      username: { contains: q, mode: "insensitive" },
    },
    select: { username: true, avatarUrl: true },
    orderBy: { username: "asc" },
    take: 8,
  });

  return NextResponse.json({ ok: true, users });
}
