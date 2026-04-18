// app/api/profile/avatar/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { Buffer } from "buffer";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

const BUCKET = process.env.SUPABASE_BUCKET!;

export async function POST(req: NextRequest) {
  const user = await getUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const fileEntry = formData.get("file") ?? formData.get("avatar");
  const file = fileEntry as File | null;

  if (!file) {
    return NextResponse.json({ ok: false, error: "No file provided" }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Dosya boyutu sınırı: 5MB
  const MAX_SIZE = 5 * 1024 * 1024;
  if (buffer.length > MAX_SIZE) {
    return NextResponse.json({ ok: false, error: "File too large (max 5MB)" }, { status: 400 });
  }

  // İzin verilen tipler (SVG yasak — XSS riski)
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
    webp: [[0x52, 0x49, 0x46, 0x46]],
  };
  const magicPatterns = MAGIC[ext] ?? [];
  const matchesMagic = magicPatterns.some((pattern) =>
    pattern.every((byte, i) => buffer[i] === byte)
  );
  if (!matchesMagic) {
    return NextResponse.json({ ok: false, error: "File content does not match declared type" }, { status: 400 });
  }

  const fileName = `user_${user.id}_${Date.now()}.${ext}`;

  // Eski avatarı sil
  const previousAvatar = user.avatarUrl as string | null;
  if (previousAvatar) {
    const oldFileName = previousAvatar.split("/").pop();
    if (oldFileName) {
      await supabase.storage.from(BUCKET).remove([oldFileName]);
    }
  }

  // Supabase Storage'a yükle
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(fileName, buffer, { contentType: mimeType, upsert: false });

  if (uploadError) {
    return NextResponse.json({ ok: false, error: "Upload failed" }, { status: 500 });
  }

  // Public URL al
  const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(fileName);
  const publicUrl = urlData.publicUrl;

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { avatarUrl: publicUrl },
    select: { id: true, avatarUrl: true },
  });

  return NextResponse.json({ ok: true, avatarUrl: updated.avatarUrl });
}

export async function DELETE(req: NextRequest) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const previousAvatar = user.avatarUrl as string | null;
  if (previousAvatar) {
    const oldFileName = previousAvatar.split("/").pop();
    if (oldFileName) {
      await supabase.storage.from(BUCKET).remove([oldFileName]);
    }
  }

  await prisma.user.update({ where: { id: user.id }, data: { avatarUrl: null } });

  return NextResponse.json({ ok: true });
}
