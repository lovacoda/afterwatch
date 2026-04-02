import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const me = await getUserFromRequest(req);
  if (!me) return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });

  const favorites = await prisma.favoriteTitle.findMany({
    where: { userId: me.id },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ ok: true, favorites });
}

export async function POST(req: NextRequest) {
  const me = await getUserFromRequest(req);
  if (!me) return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });

  const { tmdbId, mediaType, title, posterPath } = await req.json();
  if (!tmdbId || !mediaType || !title) {
    return NextResponse.json({ ok: false, error: "Missing fields" }, { status: 400 });
  }

  if (!["movie", "tv"].includes(mediaType)) {
    return NextResponse.json({ ok: false, error: "Invalid mediaType" }, { status: 400 });
  }

  const count = await prisma.favoriteTitle.count({ where: { userId: me.id } });
  if (count >= 8) {
    return NextResponse.json({ ok: false, error: "Maximum 8 favorites allowed" }, { status: 400 });
  }

  const fav = await prisma.favoriteTitle.upsert({
    where: { userId_tmdbId_mediaType: { userId: me.id, tmdbId, mediaType } },
    create: { userId: me.id, tmdbId, mediaType, title, posterPath: posterPath ?? null },
    update: {},
  });

  return NextResponse.json({ ok: true, favorite: fav });
}

export async function DELETE(req: NextRequest) {
  const me = await getUserFromRequest(req);
  if (!me) return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });

  const { tmdbId, mediaType } = await req.json();

  await prisma.favoriteTitle.deleteMany({
    where: { userId: me.id, tmdbId, mediaType },
  });

  return NextResponse.json({ ok: true });
}
