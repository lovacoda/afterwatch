// app/api/profile/avatar/route.ts

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAuthToken } from "@/lib/auth";
import fs from "fs";
import path from "path";

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get("afterwatch_token")?.value;
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Not authenticated" },
        { status: 401 }
      );
    }

    let payload: any;
    try {
      payload = verifyAuthToken(token);
    } catch {
      return NextResponse.json(
        { ok: false, error: "Invalid token" },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json(
        { ok: false, error: "No file" },
        { status: 400 }
      );
    }

    const blob = file as Blob;
    const arrayBuffer = await blob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const avatarsDir = path.join(process.cwd(), "public", "avatars");
    if (!fs.existsSync(avatarsDir)) {
      fs.mkdirSync(avatarsDir, { recursive: true });
    }

    const fileAny = file as any;
    const mime = fileAny.type || "image/jpeg";
    let ext = "jpg";
    if (mime === "image/png") ext = "png";
    else if (mime === "image/webp") ext = "webp";

    const fileName = `u${payload.id}-${Date.now()}.${ext}`;
    const filePath = path.join(avatarsDir, fileName);

    await fs.promises.writeFile(filePath, buffer);

    const avatarUrl = `/avatars/${fileName}`;

    await prisma.user.update({
      where: { id: payload.id },
      data: { avatarUrl },
    });

    return NextResponse.json({ ok: true, avatarUrl });
  } catch (err) {
    console.error("Avatar upload failed", err);
    return NextResponse.json(
      { ok: false, error: "Upload failed" },
      { status: 500 }
    );
  }
}
