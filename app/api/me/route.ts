// app/api/me/route.ts

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const me = await getUserFromRequest(req);

  if (!me) {
    return NextResponse.json({ ok: false, user: null }, { status: 200 });
  }

  const [commentCount, likeCount] = await Promise.all([
    prisma.comment.count({ where: { userId: me.id } }),
    prisma.like.count({ where: { comment: { userId: me.id }, NOT: { userId: me.id } } }),
  ]);

  const user = {
    id: me.id,
    username: me.username,
    email: me.email,
    avatarUrl: me.avatarUrl,
    createdAt: me.createdAt,
    commentCount,
    likeCount,
  };

  return NextResponse.json({ ok: true, user });
}
