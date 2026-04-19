import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import nodemailer from "nodemailer";
import { promises as dns } from "dns";
import { sendCodeLimiter, getIp, rateLimit } from "@/lib/rateLimit";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

async function hasMxRecord(domain: string): Promise<boolean> {
  try {
    const records = await Promise.race<any>([
      dns.resolveMx(domain),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3000)),
    ]);
    return Array.isArray(records) && records.length > 0;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const limited = await rateLimit(sendCodeLimiter, getIp(req));
  if (limited) return limited;

  const body = await req.json();
  const email = body.email?.toLowerCase().trim();
  const username = body.username?.trim();
  const password = body.password;

  if (!email || !username || !password) {
    return NextResponse.json({ ok: false, error: "Missing fields" }, { status: 400 });
  }

  if (username.length < 3 || username.length > 30) {
    return NextResponse.json({ ok: false, error: "Username must be 3–30 characters" }, { status: 400 });
  }

  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return NextResponse.json({ ok: false, error: "Username can only contain letters, numbers, and underscores" }, { status: 400 });
  }

  if (!/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(email)) {
    return NextResponse.json({ ok: false, error: "Invalid email address" }, { status: 400 });
  }

  if (password.length < 6) {
    return NextResponse.json({ ok: false, error: "Password must be at least 6 characters" }, { status: 400 });
  }

  const domain = email.split("@")[1];
  const validDomain = await hasMxRecord(domain);
  if (!validDomain) {
    return NextResponse.json({ ok: false, error: "Invalid email address" }, { status: 400 });
  }

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { username: { equals: username, mode: "insensitive" } }] },
  });
  if (existing) {
    return NextResponse.json({ ok: false, error: "Username or email already taken" }, { status: 400 });
  }

  // Delete previous codes for this email + expired codes globally (lazy cleanup)
  await Promise.all([
    prisma.emailVerification.deleteMany({ where: { email } }),
    prisma.emailVerification.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
  ]);

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = new Date(Date.now() + 1000 * 60 * 15); // 15 minutes

  await prisma.emailVerification.create({ data: { email, code, expiresAt } });

  try {
    await transporter.sendMail({
      from: `"Afterwatch" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: "Your Afterwatch verification code",
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#030712;color:#fff;border-radius:12px;">
          <h2 style="margin-top:0;color:#3b82f6;">Verify your email</h2>
          <p>Enter this code to complete your signup. It expires in 15 minutes.</p>
          <div style="font-size:36px;font-weight:700;letter-spacing:10px;text-align:center;margin:24px 0;color:#fff;">${code}</div>
          <p style="opacity:0.5;font-size:13px;">If you didn't request this, you can ignore this email.</p>
        </div>
      `,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Failed to send email. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
