"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const CROP_SIZE = 260;

type Commenter = {
  rank: number;
  username: string;
  avatarUrl: string | null;
  commentCount: number;
};

function Avatar({ avatarUrl, username, size }: { avatarUrl: string | null; username: string; size: number }) {
  const src = avatarUrl || "/default_pp.png";
  let crop: { scale: number; x: number; y: number } | null = null;
  try {
    const stored = localStorage.getItem(`afterwatch_avatarCrop_${username}`);
    if (stored) crop = JSON.parse(stored);
  } catch {}

  return (
    <div style={{ width: size, height: size, borderRadius: "50%", overflow: "hidden", flexShrink: 0, background: "#111827", position: "relative" }}>
      <div style={{
        position: "absolute", top: "50%", left: "50%",
        width: CROP_SIZE, height: CROP_SIZE,
        borderRadius: "50%", overflow: "hidden",
        transform: `translate(-50%, -50%) scale(${size / CROP_SIZE})`,
        transformOrigin: "center center",
        backgroundImage: `url(${src})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: crop ? `${crop.scale * 100}% auto` : "cover",
        backgroundPosition: crop ? `${crop.x}px ${crop.y}px` : "center",
      }} />
    </div>
  );
}

const MEDAL: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

export default function LeaderboardPage() {
  const router = useRouter();
  const [commenters, setCommenters] = useState<Commenter[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    function check() { setIsMobile(window.innerWidth <= 900); }
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/leaderboard?page=${page}`)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        if (d.ok) {
          setCommenters(d.commenters);
          setTotal(d.total);
        }
        setLoading(false);
      })
      .catch(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page]);

  const handlePageChange = (next: number) => {
    setLoading(true);
    setPage(next);
  };

  const totalPages = total <= 100 ? 1 : 1 + Math.ceil((total - 100) / 500);

  return (
    <div style={{
      minHeight: isMobile ? "calc(100vh - 56px)" : "calc(100vh - 70px)",
      background: "#030712",
      color: "#E5E7EB",
      fontFamily: "Inter, sans-serif",
      paddingBottom: 60,
    }}>
      <div style={{ maxWidth: 640, margin: "0 auto", padding: isMobile ? "28px 14px 0" : "48px 16px 0" }}>

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ fontSize: isMobile ? 22 : 28, fontWeight: 800, letterSpacing: "-0.03em" }}>Leaderboard</div>
          <div style={{ fontSize: 13, color: "rgba(255,255,255,0.4)", marginTop: 6 }}>
            Spam activity will result in a permanent ban.
          </div>
        </div>

        {/* List */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {loading
            ? Array.from({ length: 10 }).map((_, i) => (
                <div key={i} style={{
                  display: "flex", alignItems: "center", gap: isMobile ? 10 : 14,
                  padding: isMobile ? "10px 12px" : "14px 18px", borderRadius: 14,
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}>
                  <div style={{ width: 28, height: 14, borderRadius: 4, background: "rgba(255,255,255,0.07)" }} />
                  <div style={{ width: 42, height: 42, borderRadius: "50%", background: "rgba(255,255,255,0.07)", flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ width: "40%", height: 12, borderRadius: 4, background: "rgba(255,255,255,0.07)", marginBottom: 6 }} />
                    <div style={{ width: "25%", height: 10, borderRadius: 4, background: "rgba(255,255,255,0.05)" }} />
                  </div>
                </div>
              ))
            : Array.from({ length: Math.max(page === 1 ? 3 : 0, commenters.length) }).map((_, i) => {
                const c = commenters[i] ?? null;
                const rank = page === 1 ? i + 1 : 100 + (page - 2) * 500 + i + 1;
                if (!c && rank > 3) return null;
                if (!c) return (
                  <div key={`empty-${rank}`} style={{
                    display: "flex", alignItems: "center", gap: isMobile ? 10 : 14,
                    padding: isMobile ? "10px 12px" : "14px 18px", borderRadius: 14,
                    background: "rgba(255,255,255,0.02)",
                    border: rank === 1
                      ? "1px solid rgba(250,204,21,0.12)"
                      : rank === 2
                      ? "1px solid rgba(148,163,184,0.1)"
                      : rank === 3
                      ? "1px solid rgba(180,120,60,0.1)"
                      : "1px solid rgba(255,255,255,0.04)",
                  }}>
                    <div style={{ width: 28, textAlign: "center", flexShrink: 0, fontSize: rank <= 3 ? 20 : 13, opacity: 0.3 }}>
                      {MEDAL[rank] ?? rank}
                    </div>
                    <div style={{ width: 42, height: 42, borderRadius: "50%", background: "rgba(255,255,255,0.05)", flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ width: "35%", height: 11, borderRadius: 4, background: "rgba(255,255,255,0.06)", marginBottom: 6 }} />
                      <div style={{ width: "20%", height: 9, borderRadius: 4, background: "rgba(255,255,255,0.04)" }} />
                    </div>
                  </div>
                );
                return (
                <div
                  key={c.username}
                  onClick={() => router.push(`/user/${encodeURIComponent(c.username)}`)}
                  style={{
                    display: "flex", alignItems: "center", gap: isMobile ? 10 : 14,
                    padding: isMobile ? "10px 12px" : "14px 18px", borderRadius: 14,
                    background: c.rank <= 3 ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.02)",
                    border: c.rank === 1
                      ? "1px solid rgba(250,204,21,0.25)"
                      : c.rank === 2
                      ? "1px solid rgba(148,163,184,0.2)"
                      : c.rank === 3
                      ? "1px solid rgba(180,120,60,0.2)"
                      : "1px solid rgba(255,255,255,0.06)",
                    cursor: "pointer",
                    transition: "background 150ms",
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.08)"; }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = c.rank <= 3
                      ? "rgba(255,255,255,0.05)"
                      : "rgba(255,255,255,0.02)";
                  }}
                >
                  <div style={{
                    width: 28, textAlign: "center", flexShrink: 0,
                    fontSize: c.rank <= 3 ? 20 : 13,
                    fontWeight: 700,
                    color: c.rank <= 3 ? undefined : "rgba(255,255,255,0.35)",
                  }}>
                    {MEDAL[c.rank] ?? c.rank}
                  </div>

                  <Avatar avatarUrl={c.avatarUrl} username={c.username} size={isMobile ? 36 : 42} />

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {c.username}
                    </div>
                    <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>
                      {c.commentCount} comment{c.commentCount !== 1 ? "s" : ""}
                    </div>
                  </div>
                </div>
                );
              })}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 32 }}>
            <button
              onClick={() => handlePageChange(Math.max(1, page - 1))}
              disabled={page === 1}
              style={{
                padding: "8px 20px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.12)",
                background: "rgba(255,255,255,0.05)", color: page === 1 ? "rgba(255,255,255,0.25)" : "#E5E7EB",
                fontSize: 13, fontWeight: 600, cursor: page === 1 ? "not-allowed" : "pointer",
              }}
            >
              ← Prev
            </button>
            <span style={{ display: "flex", alignItems: "center", fontSize: 13, color: "rgba(255,255,255,0.5)" }}>
              {page} / {totalPages}
            </span>
            <button
              onClick={() => handlePageChange(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              style={{
                padding: "8px 20px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.12)",
                background: "rgba(255,255,255,0.05)", color: page === totalPages ? "rgba(255,255,255,0.25)" : "#E5E7EB",
                fontSize: 13, fontWeight: 600, cursor: page === totalPages ? "not-allowed" : "pointer",
              }}
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
