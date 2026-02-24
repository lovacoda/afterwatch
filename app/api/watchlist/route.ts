// app/api/watchlist/route.ts

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";

async function getUserFromRequest(req: NextRequest) {
  const token = req.cookies.get("afterwatch_token")?.value;
  if (!token) return null;
  const payload = verifyAuthToken(token);
  if (!payload) return null;
  return payload;
}

export async function GET(req: NextRequest) {
  const payload = await getUserFromRequest(req);
  if (!payload) {
    return NextResponse.json(
      { ok: false, error: "Not authenticated" },
      { status: 401 }
    );
  }

  const items = await prisma.watchlistItem.findMany({
    where: { userId: payload.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ ok: true, items });
}

export async function POST(req: NextRequest) {
  const payload = await getUserFromRequest(req);
  if (!payload) {
    return NextResponse.json(
      { ok: false, error: "Not authenticated" },
      { status: 401 }
    );
  }

  const body = await req.json();
  const tmdbId = Number(body.tmdbId);
  const mediaType = body.mediaType as string | undefined;
  const title = (body.title ?? "").toString();
  const poster =
    typeof body.poster === "string" && body.poster.length > 0
      ? (body.poster as string)
      : null;

  if (!tmdbId || !mediaType || !title) {
    return NextResponse.json(
      { ok: false, error: "Missing fields" },
      { status: 400 }
    );
  }

  const item = await prisma.watchlistItem.upsert({
    where: {
      userId_tmdbId_mediaType: {
        userId: payload.id,
        tmdbId,
        mediaType,
      },
    },
    update: {
      title,
      poster,
    },
    create: {
      userId: payload.id,
      tmdbId,
      mediaType,
      title,
      poster,
    },
  });

  return NextResponse.json({ ok: true, item });
}

export async function DELETE(req: NextRequest) {
  const payload = await getUserFromRequest(req);
  if (!payload) {
    return NextResponse.json(
      { ok: false, error: "Not authenticated" },
      { status: 401 }
    );
  }

  const body = await req.json();
  const tmdbId = Number(body.tmdbId);
  const mediaType = body.mediaType as string | undefined;

  if (!tmdbId || !mediaType) {
    return NextResponse.json(
      { ok: false, error: "Missing fields" },
      { status: 400 }
    );
  }

  await prisma.watchlistItem.deleteMany({
    where: {
      userId: payload.id,
      tmdbId,
      mediaType,
    },
  });

  return NextResponse.json({ ok: true });
}
