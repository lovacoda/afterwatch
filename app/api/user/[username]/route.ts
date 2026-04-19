import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { username: rawUsername } = await params;
  const username = decodeURIComponent(rawUsername).trim();

  const userRaw = await prisma.user.findFirst({
    where: { username: { equals: username, mode: "insensitive" } },
    select: {
      id: true,
      username: true,
      avatarUrl: true,
      bio: true,
      createdAt: true,
      _count: { select: { comments: true } },
    },
  });

  if (!userRaw) {
    return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });
  }

  const likeCount = await prisma.like.count({
    where: { comment: { userId: userRaw.id }, NOT: { userId: userRaw.id } },
  });

  return NextResponse.json({
    ok: true,
    user: {
      username: userRaw.username,
      avatarUrl: userRaw.avatarUrl ?? null,
      bio: userRaw.bio ?? null,
      createdAt: userRaw.createdAt,
      commentCount: userRaw._count.comments,
      likeCount,
    },
  });
}
