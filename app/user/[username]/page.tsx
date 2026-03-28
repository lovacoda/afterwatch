"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

const AVATAR_SIZE = 96;
const CROP_SIZE = 260;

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
  const [avatarOpen, setAvatarOpen] = useState(false);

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

  const scale = crop?.scale ?? 1.2;
  const offsetX = crop?.x ?? (CROP_SIZE - CROP_SIZE * 1.2) / 2;
  const offsetY = crop?.y ?? (CROP_SIZE - CROP_SIZE * 1.2) / 2;

  const stats = user ? [
    { label: "Comments", value: user.commentCount },
    { label: "Likes received", value: user.likeCount },
  ] : [];

  return (
    <div
      style={{
        minHeight: `calc(100vh - ${isMobile ? 56 : 70}px)`,
        background: "radial-gradient(circle at top, #050816 0, #020309 45%, #010107 100%)",
        color: "#E5E7EB",
        fontFamily: "Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        display: "flex",
        justifyContent: "center",
        padding: isMobile ? "24px 16px 40px" : "48px 20px 60px",
        boxSizing: "border-box",
      }}
    >
      <div style={{ width: "100%", maxWidth: 640 }}>

        {/* Back button */}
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

        {loading && <div style={{ opacity: 0.5, fontSize: 14 }}>Loading…</div>}
        {notFound && !loading && <div style={{ opacity: 0.5, fontSize: 14 }}>User not found.</div>}

        {user && !loading && (
          <>
            {/* Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: isMobile ? 16 : 24,
                paddingBottom: 28,
                flexDirection: isMobile ? "column" : "row",
                textAlign: isMobile ? "center" : "left",
                borderBottom: "1px solid rgba(255,255,255,0.07)",
                marginBottom: 28,
              }}
            >
              {/* Avatar */}
              <div style={{ flexShrink: 0 }}>
                <div
                  onClick={() => setAvatarOpen(true)}
                  style={{
                    width: AVATAR_SIZE,
                    height: AVATAR_SIZE,
                    borderRadius: "50%",
                    overflow: "hidden",
                    border: "2px solid rgba(255,255,255,0.15)",
                    background: "radial-gradient(circle at top, #111827, #020617)",
                    position: "relative",
                    cursor: "pointer",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      top: "50%",
                      left: "50%",
                      width: CROP_SIZE,
                      height: CROP_SIZE,
                      borderRadius: "50%",
                      overflow: "hidden",
                      transform: `translate(-50%, -50%) scale(${AVATAR_SIZE / CROP_SIZE})`,
                      transformOrigin: "center center",
                      backgroundImage: `url(${avatarSrc})`,
                      backgroundRepeat: "no-repeat",
                      backgroundSize: `${scale * 100}% auto`,
                      backgroundPosition: `${offsetX}px ${offsetY}px`,
                    }}
                  />
                </div>
              </div>

              {/* Info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", marginBottom: 4 }}>
                  {user.username}
                </div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.4)" }}>
                  Member since {memberSince}
                </div>
              </div>
            </div>

            {/* Stats */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
                marginBottom: 28,
              }}
            >
              {stats.map((s) => (
                <div
                  key={s.label}
                  style={{
                    padding: "16px 20px",
                    borderRadius: 14,
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.07)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <span style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    {s.label}
                  </span>
                  <span style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.03em" }}>
                    {s.value}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Avatar lightbox */}
      {avatarOpen && (
        <div
          onClick={() => setAvatarOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.85)",
            backdropFilter: "blur(18px)",
            WebkitBackdropFilter: "blur(18px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            cursor: "zoom-out",
          }}
        >
          <div
            style={{
              width: 280,
              height: 280,
              borderRadius: "50%",
              overflow: "hidden",
              border: "3px solid rgba(255,255,255,0.18)",
              position: "relative",
              background: "radial-gradient(circle at top, #111827, #020617)",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                width: CROP_SIZE,
                height: CROP_SIZE,
                borderRadius: "50%",
                overflow: "hidden",
                transform: `translate(-50%, -50%) scale(${280 / CROP_SIZE})`,
                transformOrigin: "center center",
                backgroundImage: `url(${avatarSrc})`,
                backgroundRepeat: "no-repeat",
                backgroundSize: `${scale * 100}% auto`,
                backgroundPosition: `${offsetX}px ${offsetY}px`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
