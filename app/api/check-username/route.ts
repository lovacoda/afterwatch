import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { RateLimiterMemory } from "rate-limiter-flexible";
import { getIp, rateLimit } from "@/lib/rateLimit";

const checkUsernameLimiter = new RateLimiterMemory({
  points: 30,
  duration: 60,
});

export async function GET(req: NextRequest) {
  const limited = await rateLimit(checkUsernameLimiter, getIp(req));
  if (limited) return limited;

  const username = req.nextUrl.searchParams.get("username")?.trim();

  if (!username) {
    return NextResponse.json({ ok: false, error: "Missing username" }, { status: 400 });
  }

  if (username.length < 3) {
    return NextResponse.json({ ok: true, status: "invalid", message: "Too short (min 3 chars)" });
  }

  if (username.length > 30) {
    return NextResponse.json({ ok: true, status: "invalid", message: "Too long (max 30 chars)" });
  }

  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return NextResponse.json({ ok: true, status: "invalid", message: "Only letters, numbers, underscores" });
  }

  const existing = await prisma.user.findFirst({ where: { username: { equals: username, mode: "insensitive" } } });

  if (existing) {
    return NextResponse.json({ ok: true, status: "taken", message: "Username already taken" });
  }

  return NextResponse.json({ ok: true, status: "available", message: "Username available" });
}
