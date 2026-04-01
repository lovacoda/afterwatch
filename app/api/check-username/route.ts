import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const username = req.nextUrl.searchParams.get("username")?.toLowerCase().trim();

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

  const existing = await prisma.user.findUnique({ where: { username } });

  if (existing) {
    return NextResponse.json({ ok: true, status: "taken", message: "Username already taken" });
  }

  return NextResponse.json({ ok: true, status: "available", message: "Username available" });
}
