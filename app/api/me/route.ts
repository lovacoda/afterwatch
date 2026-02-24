// app/api/me/route.ts

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("afterwatch_token")?.value;

  if (!token) {
    return NextResponse.json({ ok: false, user: null }, { status: 200 });
  }

  let payload: any;
  try {
    payload = verifyAuthToken(token);
  } catch {
    return NextResponse.json({ ok: false, user: null }, { status: 200 });
  }

  const userRaw = await prisma.user.findUnique({
    where: { id: payload.id },
    select: {
      id: true,
      username: true,
      email: true,
      avatarUrl: true,
      _count: {
        select: { comments: true },
      },
    },
  });

  if (!userRaw) {
    return NextResponse.json({ ok: false, user: null }, { status: 200 });
  }

  const user = {
    id: userRaw.id,
    username: userRaw.username,
    email: userRaw.email,
    avatarUrl: userRaw.avatarUrl,
    commentCount: userRaw._count.comments,
    likeCount: 0,
  };

  return NextResponse.json({ ok: true, user });
}
