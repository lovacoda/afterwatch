import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromRequest } from "@/lib/auth";

const MAX_BIO_LENGTH = 160;

export async function PUT(req: NextRequest) {
  const authUser = await getUserFromRequest(req);
  if (!authUser) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: { bio?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const bio = typeof body.bio === "string" ? body.bio.trim() : "";

  if (bio.length > MAX_BIO_LENGTH) {
    return NextResponse.json(
      { ok: false, error: `Bio must be ${MAX_BIO_LENGTH} characters or less` },
      { status: 400 }
    );
  }

  await prisma.user.update({
    where: { id: authUser.id },
    data: { bio: bio || null },
  });

  return NextResponse.json({ ok: true, bio: bio || null });
}
