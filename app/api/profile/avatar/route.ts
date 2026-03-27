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

  const uploadDir = path.join(process.cwd(), "public", "avatars");
  await fs.mkdir(uploadDir, { recursive: true });

  const fileExtFromType =
    file.type && file.type.includes("/")
      ? file.type.split("/")[1]
      : "jpg";

  const safeExt = fileExtFromType.split(/[+;,\s]/)[0] || "jpg";

  const timestamp = Date.now();
  const fileName = `user_${user.id}_${timestamp}.${safeExt}`;
  const filePath = path.join(uploadDir, fileName);
  const publicPath = `/avatars/${fileName}`;

  const previousAvatar = user.avatarUrl as string | null;

  await fs.writeFile(filePath, buffer);

  if (previousAvatar && previousAvatar.startsWith("/avatars/")) {
    const previousPath = path.join(
      process.cwd(),
      "public",
      previousAvatar.replace(/^\//, "")
    );
    fs.unlink(previousPath).catch(() => {});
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
    const previousPath = path.join(process.cwd(), "public", previousAvatar.replace(/^\//, ""));
    fs.unlink(previousPath).catch(() => {});
  }

  await prisma.user.update({ where: { id: user.id }, data: { avatarUrl: null } });

  return NextResponse.json({ ok: true });
}
