import { RateLimiterMemory } from "rate-limiter-flexible";
import { NextRequest, NextResponse } from "next/server";

// Limiters — in-memory (single instance per process).
// For multi-instance deployments, swap RateLimiterMemory with RateLimiterRedis.

/** Login: 10 attempts per IP per 15 minutes */
export const loginLimiter = new RateLimiterMemory({
  points: 10,
  duration: 15 * 60,
});

/** Signup send-code: 5 requests per IP per hour */
export const sendCodeLimiter = new RateLimiterMemory({
  points: 5,
  duration: 60 * 60,
});

/** Forgot-password: 3 requests per IP per hour */
export const forgotPasswordLimiter = new RateLimiterMemory({
  points: 3,
  duration: 60 * 60,
});

/** Comments POST: 5 per user per minute */
export const commentLimiter = new RateLimiterMemory({
  points: 5,
  duration: 60,
});

/** Likes POST: 30 per user per minute */
export const likeLimiter = new RateLimiterMemory({
  points: 30,
  duration: 60,
});

/** Reports POST: 10 per user per hour */
export const reportLimiter = new RateLimiterMemory({
  points: 10,
  duration: 60 * 60,
});

/** Signup (OTP verify): 10 attempts per IP per 15 minutes */
export const signupLimiter = new RateLimiterMemory({
  points: 10,
  duration: 15 * 60,
});

/** Returns the client IP from a Next.js request */
export function getIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown"
  );
}

/**
 * Consume one point from `limiter` for `key`.
 * Returns a 429 NextResponse if the limit is exceeded, otherwise null.
 */
export async function rateLimit(
  limiter: RateLimiterMemory,
  key: string
): Promise<NextResponse | null> {
  try {
    await limiter.consume(key);
    return null;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please try again later." },
      { status: 429 }
    );
  }
}
