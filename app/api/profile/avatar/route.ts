// app/api/profile/avatar/route.ts
import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { Buffer } from "buffer";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const user = await getUserFromRequest(req);
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const formData = await req.formData();
  const fileEntry = formData.get("file") ?? formData.get("avatar");
  const file = fileEntry as File | null;

  if (!file) {
    return NextResponse.json(
      { ok: false, error: "No file provided" },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Dosya boyutu sınırı: 5MB
  const MAX_SIZE = 5 * 1024 * 1024;
  if (buffer.length > MAX_SIZE) {
    return NextResponse.json({ ok: false, error: "File too large (max 5MB)" }, { status: 400 });
  }

  // İzin verilen uzantılar (SVG yasak — XSS riski)
  const ALLOWED_EXTENSIONS: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
  };

  const mimeType = file.type.toLowerCase();
  const ext = ALLOWED_EXTENSIONS[mimeType];
  if (!ext) {
    return NextResponse.json({ ok: false, error: "Unsupported file type" }, { status: 400 });
  }

  // Magic bytes doğrulaması
  const MAGIC: Record<string, number[][]> = {
    jpg: [[0xFF, 0xD8, 0xFF]],
    png: [[0x89, 0x50, 0x4E, 0x47]],
    gif: [[0x47, 0x49, 0x46, 0x38]],
    webp: [[0x52, 0x49, 0x46, 0x46]], // RIFF header
  };
  const magicPatterns = MAGIC[ext] ?? [];
  const matchesMagic = magicPatterns.some((pattern) =>
    pattern.every((byte, i) => buffer[i] === byte)
  );
  if (!matchesMagic) {
    return NextResponse.json({ ok: false, error: "File content does not match declared type" }, { status: 400 });
  }

  const uploadDir = path.join(process.cwd(), "public", "avatars");
  await fs.mkdir(uploadDir, { recursive: true });

  const timestamp = Date.now();
  const fileName = `user_${user.id}_${timestamp}.${ext}`;

  // Path traversal koruması
  const resolvedPath = path.resolve(uploadDir, fileName);
  if (!resolvedPath.startsWith(path.resolve(uploadDir))) {
    return NextResponse.json({ ok: false, error: "Invalid file path" }, { status: 400 });
  }

  const filePath = resolvedPath;
  const publicPath = `/avatars/${fileName}`;

  const previousAvatar = user.avatarUrl as string | null;

  await fs.writeFile(filePath, buffer);

  if (previousAvatar && previousAvatar.startsWith("/avatars/")) {
    const previousPath = path.resolve(
      process.cwd(),
      "public",
      previousAvatar.replace(/^\//, "")
    );
    if (previousPath.startsWith(path.resolve(uploadDir))) {
      fs.unlink(previousPath).catch(() => {});
    }
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { avatarUrl: publicPath },
    select: { id: true, avatarUrl: true },
  });

  return NextResponse.json({
    ok: true,
    avatarUrl: updated.avatarUrl,
  });
}

export async function DELETE(req: NextRequest) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const previousAvatar = user.avatarUrl as string | null;
  if (previousAvatar && previousAvatar.startsWith("/avatars/")) {
    const avatarsDir = path.resolve(process.cwd(), "public", "avatars");
    const previousPath = path.resolve(process.cwd(), "public", previousAvatar.replace(/^\//, ""));
    if (previousPath.startsWith(avatarsDir)) {
      fs.unlink(previousPath).catch(() => {});
    }
  }

  await prisma.user.update({ where: { id: user.id }, data: { avatarUrl: null } });

  return NextResponse.json({ ok: true });
}
