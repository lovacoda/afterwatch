import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { username: rawUsername } = await params;
  const username = decodeURIComponent(rawUsername).trim();

  const user = await prisma.user.findFirst({ where: { username: { equals: username, mode: "insensitive" } }, select: { id: true } });
  if (!user) return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });

  const favorites = await prisma.favoriteTitle.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ ok: true, favorites });
}
