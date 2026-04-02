// app/api/signup/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { signAuthToken } from "@/lib/auth";
import { signupLimiter, getIp, rateLimit } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  const limited = await rateLimit(signupLimiter, getIp(req));
  if (limited) return limited;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
  const email = body.email?.toLowerCase().trim();
  const username = body.username?.toLowerCase().trim();
  const password = body.password;
  const code = body.code?.trim();

  if (!email || !username || !password || !code) {
    return NextResponse.json({ ok: false, error: "Missing fields" }, { status: 400 });
  }

  // Verify the code
  const verification = await prisma.emailVerification.findFirst({
    where: { email },
    orderBy: { createdAt: "desc" },
  });

  const codeMatch = verification && code.length === verification.code.length
    ? crypto.timingSafeEqual(Buffer.from(verification.code), Buffer.from(code))
    : false;

  if (!verification || !codeMatch) {
    return NextResponse.json({ ok: false, error: "Invalid verification code" }, { status: 400 });
  }

  if (verification.expiresAt < new Date()) {
    return NextResponse.json({ ok: false, error: "Verification code expired" }, { status: 400 });
  }

  // Check again for existing user (race condition guard)
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }] },
  });
  if (existing) {
    return NextResponse.json({ ok: false, error: "Username or email already taken" }, { status: 400 });
  }

  const hashed = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: { username, email, password: hashed },
  });

  // Clean up verification code
  await prisma.emailVerification.deleteMany({ where: { email } });

  const token = signAuthToken({ id: user.id, username: user.username, email: user.email, tokenVersion: user.tokenVersion });

  const res = NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      avatarUrl: user.avatarUrl ?? null,
    },
  });

  res.cookies.set("afterwatch_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return res;
}
