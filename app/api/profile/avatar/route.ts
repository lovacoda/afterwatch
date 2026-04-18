// app/api/profile/avatar/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { Buffer } from "buffer";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";

export const runtime = "nodejs";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
const BUCKET = process.env.SUPABASE_BUCKET;

function getSupabase() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !BUCKET) {
    throw new Error(
      `Supabase env missing: URL=${!!SUPABASE_URL} KEY=${!!SUPABASE_SERVICE_KEY} BUCKET=${!!BUCKET}`
    );
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { persistSession: false },
  });
}

function extractSupabaseFileName(url: string | null): string | null {
  if (!url || !SUPABASE_URL) return null;
  if (!url.startsWith(SUPABASE_URL)) return null;
  const name = url.split("/").pop() ?? null;
  return name && name.length > 0 ? name : null;
}

export async function POST(req: NextRequest) {
  const user = await getUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let supabase;
  try {
    supabase = getSupabase();
  } catch (err) {
    console.error("[avatar] Supabase config error:", err);
    return NextResponse.json(
      { ok: false, error: "Storage not configured" },
      { status: 500 }
    );
  }

  const formData = await req.formData();
  const fileEntry = formData.get("file") ?? formData.get("avatar");
  const file = fileEntry as File | null;
  if (!file) {
    return NextResponse.json({ ok: false, error: "No file provided" }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const MAX_SIZE = 5 * 1024 * 1024;
  if (buffer.length > MAX_SIZE) {
    return NextResponse.json({ ok: false, error: "File too large (max 5MB)" }, { status: 400 });
  }
  if (buffer.length === 0) {
    return NextResponse.json({ ok: false, error: "Empty file" }, { status: 400 });
  }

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

  const MAGIC: Record<string, number[][]> = {
    jpg: [[0xFF, 0xD8, 0xFF]],
    png: [[0x89, 0x50, 0x4E, 0x47]],
    gif: [[0x47, 0x49, 0x46, 0x38]],
    webp: [[0x52, 0x49, 0x46, 0x46]],
  };
  const matchesMagic = (MAGIC[ext] ?? []).some((pattern) =>
    pattern.every((byte, i) => buffer[i] === byte)
  );
  if (!matchesMagic) {
    return NextResponse.json(
      { ok: false, error: "File content does not match declared type" },
      { status: 400 }
    );
  }

  const fileName = `user_${user.id}_${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET!)
    .upload(fileName, buffer, { contentType: mimeType, upsert: true });

  if (uploadError) {
    console.error("[avatar] Supabase upload error:", uploadError);
    return NextResponse.json(
      { ok: false, error: `Upload failed: ${uploadError.message}` },
      { status: 500 }
    );
  }

  const { data: urlData } = supabase.storage.from(BUCKET!).getPublicUrl(fileName);
  const publicUrl = urlData.publicUrl;

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { avatarUrl: publicUrl },
    select: { id: true, avatarUrl: true },
  });

  const previousAvatar = user.avatarUrl as string | null;
  const oldFileName = extractSupabaseFileName(previousAvatar);
  if (oldFileName && oldFileName !== fileName) {
    const { error: removeError } = await supabase.storage
      .from(BUCKET!)
      .remove([oldFileName]);
    if (removeError) {
      console.warn("[avatar] Old avatar cleanup failed:", removeError);
    }
  }

  return NextResponse.json({ ok: true, avatarUrl: updated.avatarUrl });
}

export async function DELETE(req: NextRequest) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const previousAvatar = user.avatarUrl as string | null;
  const oldFileName = extractSupabaseFileName(previousAvatar);
  if (oldFileName) {
    try {
      const supabase = getSupabase();
      const { error: removeError } = await supabase.storage.from(BUCKET!).remove([oldFileName]);
      if (removeError) console.warn("[avatar] Delete from Supabase failed:", removeError);
    } catch (err) {
      console.warn("[avatar] Supabase delete skipped:", err);
    }
  }

  await prisma.user.update({ where: { id: user.id }, data: { avatarUrl: null } });

  return NextResponse.json({ ok: true });
}
