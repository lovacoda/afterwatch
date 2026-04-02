import jwt from "jsonwebtoken";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

const AUTH_SECRET = process.env.AUTH_SECRET || "";

if (!AUTH_SECRET) {
  throw new Error("AUTH_SECRET is not set in .env");
}

export function signAuthToken(payload: { id: number; username: string; email: string; tokenVersion: number }) {
  return jwt.sign(payload, AUTH_SECRET, { expiresIn: "7d", algorithm: "HS256" });
}

export function verifyAuthToken(token: string) {
  try {
    return jwt.verify(token, AUTH_SECRET, { algorithms: ["HS256"] }) as {
      id: number;
      username: string;
      email: string;
      tokenVersion: number;
      iat: number;
      exp: number;
    };
  } catch {
    return null;
  }
}

export async function getUserFromRequest(req: NextRequest) {
  const token = req.cookies.get("afterwatch_token")?.value;
  if (!token) return null;

  const payload = verifyAuthToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.id },
  });

  if (!user) return null;

  // Token version mismatch — password was changed, token is invalidated
  if (user.tokenVersion !== payload.tokenVersion) return null;

  return user;
}
