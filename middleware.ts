import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Routes that require authentication — token presence check only (full DB
// validation still happens inside each route via getUserFromRequest)
const PROTECTED_PREFIXES = [
  "/api/comments",
  "/api/likes",
  "/api/hidden",
  "/api/reports",
  "/api/my-list",
  "/api/profile",
  "/api/notifications",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PROTECTED_PREFIXES.some((p) => pathname.startsWith(p))) {
    const token = request.cookies.get("afterwatch_token")?.value;
    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 }
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
