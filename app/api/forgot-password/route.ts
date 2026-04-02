import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { forgotPasswordLimiter, getIp, rateLimit } from "@/lib/rateLimit";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

export async function POST(req: NextRequest) {
  const limited = await rateLimit(forgotPasswordLimiter, getIp(req));
  if (limited) return limited;

  const { email: rawEmail } = await req.json();
  const email = rawEmail?.toLowerCase().trim();

  if (!email) {
    return NextResponse.json({ ok: false, error: "Email required" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email } });

  // Always return ok to avoid user enumeration; add artificial delay to prevent timing attacks
  if (!user) {
    await new Promise((r) => setTimeout(r, 400 + Math.random() * 400));
    return NextResponse.json({ ok: true });
  }

  // Delete existing tokens for this user
  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1 hour

  await prisma.passwordResetToken.create({
    data: { token, userId: user.id, expiresAt },
  });

  const resetUrl = `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/reset-password?token=${token}`;

  try {
    await transporter.sendMail({
      from: `"Afterwatch" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: "Reset your Afterwatch password",
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#030712;color:#fff;border-radius:12px;">
          <h2 style="margin-top:0;color:#e63946;">Reset your password</h2>
          <p>Click the button below to reset your password. This link expires in 1 hour.</p>
          <a href="${resetUrl}" style="display:inline-block;margin:16px 0;padding:12px 24px;background:#e63946;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;">
            Reset Password
          </a>
          <p style="opacity:0.5;font-size:13px;">If you didn't request this, you can ignore this email.</p>
        </div>
      `,
    });
  } catch (err) {
    console.error("Failed to send reset email:", err);
    return NextResponse.json({ ok: false, error: "Failed to send email. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
