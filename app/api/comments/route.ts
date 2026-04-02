// app/api/comments/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken, getUserFromRequest } from "@/lib/auth";
import { commentLimiter, rateLimit } from "@/lib/rateLimit";

const MAX_COMMENT_LENGTH = 5000;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const idParam = searchParams.get("id");
  const typeParam = searchParams.get("type");

  if (!idParam || !typeParam) {
    return NextResponse.json(
      { ok: false, error: "Missing id or type" },
      { status: 400 }
    );
  }

  const tmdbId = parseInt(idParam, 10);
  if (Number.isNaN(tmdbId)) {
    return NextResponse.json(
      { ok: false, error: "Invalid id" },
      { status: 400 }
    );
  }

  const seasonParam = searchParams.get("season");
  const episodeParam = searchParams.get("episode");

  const where: any = {
    tmdbId,
    mediaType: typeParam,
  };

  if (typeParam === "tv") {
    if (seasonParam) where.season = parseInt(seasonParam, 10);
    if (episodeParam) where.episode = parseInt(episodeParam, 10);
  }

  // Get current user to check liked status
  const token = req.cookies.get("afterwatch_token")?.value;
  const mePayload = token ? verifyAuthToken(token) : null;

  const rows = await prisma.comment.findMany({
    where,
    orderBy: { createdAt: "asc" },
    include: {
      user: { select: { username: true, avatarUrl: true } },
      _count: { select: { likes: true } },
      likes: mePayload ? { where: { userId: mePayload.id }, select: { id: true } } : false,
      hiddenByUsers: mePayload ? { where: { userId: mePayload.id }, select: { id: true } } : false,
    },
  });

  const comments = rows.map((c) => ({
    id: c.id,
    text: c.text,
    tmdbId: c.tmdbId,
    mediaType: c.mediaType,
    season: c.season,
    episode: c.episode,
    createdAt: c.createdAt,
    parentId: c.parentId,
    user: { username: c.user.username, avatarUrl: c.user.avatarUrl },
    likes: c._count.likes,
    likedByMe: mePayload ? (c.likes as any[]).length > 0 : false,
    hiddenByMe: mePayload ? (c.hiddenByUsers as any[]).length > 0 : false,
  }));

  return NextResponse.json({ ok: true, comments });
}

export async function POST(req: NextRequest) {
  const me = await getUserFromRequest(req);
  if (!me) {
    return NextResponse.json(
      { ok: false, error: "Not authenticated" },
      { status: 401 }
    );
  }

  const limited = await rateLimit(commentLimiter, `comment:${me.id}`);
  if (limited) return limited;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
  const {
    type,
    id,
    text,
    season,
    episode,
    parentId,
    notifyCommentId,
  } = body as {
    type: string;
    id: string | number;
    text: string;
    season?: number;
    episode?: number;
    parentId?: number;
    notifyCommentId?: number;
  };

  if (!type || !id || !text?.trim()) {
    return NextResponse.json(
      { ok: false, error: "Missing fields" },
      { status: 400 }
    );
  }

  const ALLOWED_TYPES = ["movie", "tv"];
  if (!ALLOWED_TYPES.includes(type)) {
    return NextResponse.json(
      { ok: false, error: "Invalid type" },
      { status: 400 }
    );
  }

  if (text.trim().length > MAX_COMMENT_LENGTH) {
    return NextResponse.json(
      { ok: false, error: `Comment too long (max ${MAX_COMMENT_LENGTH} characters)` },
      { status: 400 }
    );
  }

  const tmdbId = typeof id === "string" ? parseInt(id, 10) : id;
  if (Number.isNaN(tmdbId as number)) {
    return NextResponse.json(
      { ok: false, error: "Invalid id" },
      { status: 400 }
    );
  }

  const comment = await prisma.comment.create({
    data: {
      text: text.trim(),
      tmdbId: tmdbId as number,
      mediaType: type,
      season: season ?? null,
      episode: episode ?? null,
      parentId: parentId ?? null,
      userId: me.id,
    },
    include: {
      user: {
        select: { username: true, avatarUrl: true },
      },
    },
  });

  if (parentId) {
    const targetId = notifyCommentId ?? parentId;
    const target = await prisma.comment.findUnique({ where: { id: targetId } });
    if (target && target.userId !== me.id) {
      await prisma.notification.create({
        data: {
          userId: target.userId,
          actorId: me.id,
          type: "REPLY",
          commentId: comment.id,
          parentId: parentId,
          tmdbId: tmdbId as number,
          mediaType: type,
        },
      });
    }
  }

  const result = {
    id: comment.id,
    text: comment.text,
    tmdbId: comment.tmdbId,
    mediaType: comment.mediaType,
    season: comment.season,
    episode: comment.episode,
    createdAt: comment.createdAt,
    parentId: comment.parentId,
    user: {
      username: comment.user.username,
      avatarUrl: comment.user.avatarUrl,
    },
  };

  return NextResponse.json({ ok: true, comment: result });
}

export async function PUT(req: NextRequest) {
  const me = await getUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
  const { id, text } = body as { id: number; text: string };

  if (!id || !text?.trim()) {
    return NextResponse.json({ ok: false, error: "Missing fields" }, { status: 400 });
  }

  if (text.trim().length > MAX_COMMENT_LENGTH) {
    return NextResponse.json(
      { ok: false, error: `Comment too long (max ${MAX_COMMENT_LENGTH} characters)` },
      { status: 400 }
    );
  }

  const comment = await prisma.comment.findUnique({ where: { id } });
  if (!comment) {
    return NextResponse.json({ ok: false, error: "Comment not found" }, { status: 404 });
  }

  if (comment.userId !== me.id) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const updated = await prisma.comment.update({
    where: { id },
    data: { text: text.trim() },
  });

  return NextResponse.json({ ok: true, comment: { id: updated.id, text: updated.text } });
}

export async function DELETE(req: NextRequest) {
  const me = await getUserFromRequest(req);
  if (!me) {
    return NextResponse.json(
      { ok: false, error: "Not authenticated" },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const idParam = searchParams.get("id");
  if (!idParam) {
    return NextResponse.json(
      { ok: false, error: "Missing id" },
      { status: 400 }
    );
  }

  const id = parseInt(idParam, 10);
  if (Number.isNaN(id)) {
    return NextResponse.json(
      { ok: false, error: "Invalid id" },
      { status: 400 }
    );
  }

  const comment = await prisma.comment.findUnique({ where: { id } });
  if (!comment) {
    return NextResponse.json(
      { ok: false, error: "Comment not found" },
      { status: 404 }
    );
  }

  if (comment.userId !== me.id) {
    return NextResponse.json(
      { ok: false, error: "Forbidden" },
      { status: 403 }
    );
  }

  await prisma.comment.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
