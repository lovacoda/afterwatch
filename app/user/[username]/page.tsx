"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

const AVATAR_SIZE = 88;

type PublicUser = {
  username: string;
  avatarUrl?: string | null;
  createdAt: string;
  commentCount: number;
  likeCount: number;
};

function getAvatarCrop(username: string) {
  try {
    const raw = localStorage.getItem(`afterwatch_avatarCrop_${username}`);
    if (!raw) return null;
    return JSON.parse(raw) as { scale: number; x: number; y: number };
  } catch {
    return null;
  }
}

export default function UserProfilePage() {
  const params = useParams();
  const router = useRouter();
  const username = decodeURIComponent((params.username as string) || "");

  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [crop, setCrop] = useState<{ scale: number; x: number; y: number } | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    function check() { setIsMobile(window.innerWidth <= 900); }
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    if (!username) return;
    setCrop(getAvatarCrop(username));

    fetch(`/api/user/${encodeURIComponent(username)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.ok) setUser(data.user);
        else setNotFound(true);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [username]);

  const avatarSrc = user?.avatarUrl || "/default_pp.png";
  const memberSince = user
    ? new Date(user.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })
    : "";

  const avatarStyle: React.CSSProperties = {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: "50%",
    border: "2.5px solid rgba(255,255,255,0.13)",
    overflow: "hidden",
    flexShrink: 0,
    backgroundImage: `url(${avatarSrc})`,
    backgroundRepeat: "no-repeat",
    backgroundSize: `${(crop?.scale ?? 1.2) * 100}% auto`,
    backgroundPosition: `${((crop?.x ?? 0) * AVATAR_SIZE) / 260}px ${((crop?.y ?? 0) * AVATAR_SIZE) / 260}px`,
  };

  return (
    <main
      style={{
        minHeight: `calc(100vh - ${isMobile ? 56 : 70}px)`,
        background: "radial-gradient(circle at top, #141927 0, #05060a 55%, #020308 100%)",
        color: "#E5E7EB",
        fontFamily: "Inter, system-ui, sans-serif",
        padding: isMobile ? "32px 16px 40px" : "56px 48px 60px",
        boxSizing: "border-box",
      }}
    >
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        {/* Back */}
        <button
          onClick={() => router.back()}
          style={{
            background: "none",
            border: "none",
            color: "rgba(255,255,255,0.4)",
            fontSize: 13,
            cursor: "pointer",
            padding: "0 0 28px 0",
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back
        </button>

        {loading && (
          <div style={{ opacity: 0.4, fontSize: 14 }}>Loading…</div>
        )}

        {notFound && !loading && (
          <div style={{ opacity: 0.5, fontSize: 15 }}>User not found.</div>
        )}

        {user && !loading && (
          <div
            style={{
              display: "flex",
              flexDirection: isMobile ? "column" : "row",
              alignItems: isMobile ? "center" : "flex-start",
              gap: isMobile ? 20 : 28,
              textAlign: isMobile ? "center" : "left",
            }}
          >
            {/* Avatar */}
            <div style={avatarStyle} />

            {/* Info */}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: isMobile ? 22 : 28, fontWeight: 700, letterSpacing: "-0.01em", marginBottom: 6 }}>
                {user.username}
              </div>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,0.35)", marginBottom: 20 }}>
                Member since {memberSince}
              </div>

              {/* Stats */}
              <div style={{ display: "flex", gap: isMobile ? 20 : 28, justifyContent: isMobile ? "center" : "flex-start" }}>
                <div>
                  <div style={{ fontSize: isMobile ? 20 : 24, fontWeight: 700 }}>{user.commentCount}</div>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>Comments</div>
                </div>
                <div>
                  <div style={{ fontSize: isMobile ? 20 : 24, fontWeight: 700 }}>{user.likeCount}</div>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>Likes received</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
