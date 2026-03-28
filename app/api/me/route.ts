// app/api/me/route.ts

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("afterwatch_token")?.value;

  if (!token) {
    return NextResponse.json({ ok: false, user: null }, { status: 200 });
  }

  const payload = verifyAuthToken(token);
  if (!payload) {
    return NextResponse.json({ ok: false, user: null }, { status: 200 });
  }

  const [userRaw, likeCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: payload.id },
      select: {
        id: true,
        username: true,
        email: true,
        avatarUrl: true,
        createdAt: true,
        _count: {
          select: { comments: true },
        },
      },
    }),
    prisma.like.count({ where: { comment: { userId: payload.id } } }),
  ]);

  if (!userRaw) {
    return NextResponse.json({ ok: false, user: null }, { status: 200 });
  }

  const user = {
    id: userRaw.id,
    username: userRaw.username,
    email: userRaw.email,
    avatarUrl: userRaw.avatarUrl,
    createdAt: userRaw.createdAt,
    commentCount: userRaw._count.comments,
    likeCount,
  };

  return NextResponse.json({ ok: true, user });
}
