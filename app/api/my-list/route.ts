// app/api/my-list/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma"; // projendeki prisma helper yolun buysa bırak, değilse düzelt
import { getUserFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Not authenticated" },
        { status: 401 }
      );
    }

    const items = await prisma.listItem.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ ok: true, items });
  } catch (e) {
    console.error("MY-LIST GET ERROR", e);
    return NextResponse.json(
      { ok: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Not authenticated" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const tmdbId = Number(body.tmdbId);
    const mediaType = String(body.mediaType || "").trim();

    if (!tmdbId || !mediaType) {
      return NextResponse.json(
        { ok: false, error: "tmdbId and mediaType are required" },
        { status: 400 }
      );
    }

    if (!["movie", "tv"].includes(mediaType)) {
      return NextResponse.json(
        { ok: false, error: "Invalid mediaType" },
        { status: 400 }
      );
    }

    // unique composite key ismi schema.prisma’daki @@unique ile aynı olmalı
    const existing = await prisma.listItem.findUnique({
      where: {
        userId_tmdbId_mediaType: {
          userId: user.id,
          tmdbId,
          mediaType,
        },
      },
    });

    let inList = false;

    if (existing) {
      await prisma.listItem.delete({ where: { id: existing.id } });
      inList = false;
    } else {
      await prisma.listItem.create({
        data: {
          userId: user.id,
          tmdbId,
          mediaType,
        },
      });
      inList = true;
    }

    return NextResponse.json({ ok: true, inList });
  } catch (e) {
    console.error("MY-LIST POST ERROR", e);
    return NextResponse.json(
      { ok: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
