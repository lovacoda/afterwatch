import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  let token: string, password: string;
  try {
    ({ token, password } = await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  if (!token || !password) {
    return NextResponse.json({ ok: false, error: "Missing fields" }, { status: 400 });
  }

  if (password.length < 6) {
    return NextResponse.json({ ok: false, error: "Password must be at least 6 characters" }, { status: 400 });
  }

  const hashed = await bcrypt.hash(password, 10);

  try {
    await prisma.$transaction(async (tx) => {
      const resetToken = await tx.passwordResetToken.findUnique({ where: { token } });
      if (!resetToken || resetToken.expiresAt < new Date()) {
        throw new Error("INVALID_TOKEN");
      }
      await tx.user.update({ where: { id: resetToken.userId }, data: { password: hashed, tokenVersion: { increment: 1 } } });
      await tx.passwordResetToken.delete({ where: { token } });
    });
  } catch (err: any) {
    if (err?.message === "INVALID_TOKEN") {
      return NextResponse.json({ ok: false, error: "Invalid or expired reset link" }, { status: 400 });
    }
    return NextResponse.json({ ok: false, error: "Something went wrong" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
