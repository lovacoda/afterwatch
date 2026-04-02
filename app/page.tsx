"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

type SearchItem = {
  id: number;
  title: string;
  img: string;
  type: string;
};

type Commenter = {
  username: string;
  avatarUrl: string | null;
  commentCount: number;
};

const CROP_SIZE = 260;

function renderAvatar(avatarUrl: string | null, username: string | null, size: number) {
  const src = avatarUrl || "/default_pp.png";
  let crop: { scale: number; x: number; y: number } | null = null;
  if (username) {
    try {
      const stored = localStorage.getItem(`afterwatch_avatarCrop_${username}`);
      if (stored) crop = JSON.parse(stored);
    } catch {}
  }
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", overflow: "hidden", flexShrink: 0, background: "radial-gradient(circle at top, #111827, #020617)", position: "relative" }}>
      <div style={{
        position: "absolute", top: "50%", left: "50%",
        width: CROP_SIZE, height: CROP_SIZE, borderRadius: "50%", overflow: "hidden",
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

function TopCommentersList({ commenters, router }: { commenters: Commenter[]; router: ReturnType<typeof useRouter> }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {Array.from({ length: 5 }).map((_, i) => {
        const c = commenters[i] ?? null;
        return c ? (
          <div
            key={c.username}
            onClick={() => router.push(`/user/${encodeURIComponent(c.username)}`)}
            style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", transition: "background 150ms", padding: "10px 12px", borderRadius: 14, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.09)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
          >
            <span style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.4)", width: 16, flexShrink: 0 }}>{i + 1}</span>
            {renderAvatar(c.avatarUrl, c.username, 32)}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.username}</div>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginTop: 2 }}>{c.commentCount} comment{c.commentCount !== 1 ? "s" : ""}</div>
            </div>
          </div>
        ) : (
          <div key={`empty-${i}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 14, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)" }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.15)", width: 16, flexShrink: 0 }}>{i + 1}</span>
            <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(255,255,255,0.06)", flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div style={{ height: 10, width: "60%", borderRadius: 4, background: "rgba(255,255,255,0.06)" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const cardStyle = {
  padding: "28px 24px",
  borderRadius: 20,
  background: "rgba(10,12,18,0.95)",
  border: "1px solid rgba(255,255,255,0.08)",
  boxShadow: "0 22px 60px rgba(0,0,0,0.75), inset 0 0 0 1px rgba(15,23,42,0.5)",
  backdropFilter: "blur(24px)" as const,
  display: "flex",
  flexDirection: "column" as const,
  gap: 20,
};


export default function Home() {
  const router = useRouter();
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<SearchItem[]>([]);
  const [isMobile, setIsMobile] = useState(false);
  const [commenters, setCommenters] = useState<Commenter[]>([]);

  useEffect(() => {
    function checkWidth() { setIsMobile(window.innerWidth <= 900); }
    checkWidth();
    window.addEventListener("resize", checkWidth);
    return () => window.removeEventListener("resize", checkWidth);
  }, []);

  useEffect(() => {
    fetch("/api/top-commenters")
      .then((r) => r.json())
      .then((d) => { if (d.ok) setCommenters(d.commenters); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isMobile) return;
    document.body.style.overflow = "hidden";
    function handleClickOutside() { setSearchResults([]); }
    window.addEventListener("click", handleClickOutside);
    return () => {
      window.removeEventListener("click", handleClickOutside);
      document.body.style.overflow = "";
    };
  }, [isMobile]);

  async function handleSearch(q: string) {
    setSearchText(q);
    if (q.length < 2) { setSearchResults([]); return; }
    const res = await fetch(`https://api.themoviedb.org/3/search/multi?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}&query=${q}`);
    const data = await res.json();
    const arr: SearchItem[] = (data.results || [])
      .filter((r: any) => r.poster_path)
      .sort((a: any, b: any) => (b.popularity || 0) - (a.popularity || 0))
      .map((r: any) => ({ id: r.id, title: r.title || r.name || "", img: "https://image.tmdb.org/t/p/w500" + r.poster_path, type: r.media_type }));
    setSearchResults(arr);
  }

  function handleSubmit() {
    const q = searchText.trim();
    if (!q) return;
    setSearchResults([]);
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <div
      style={{
        minHeight: `calc(100vh - ${isMobile ? 56 : 70}px)`,
        boxSizing: "border-box",
        background: "radial-gradient(circle at top, #141927 0, #05060a 55%, #020308 100%)",
        color: "#E5E7EB",
        fontFamily: "Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: isMobile ? "32px 16px 40px" : "40px 20px 200px",
        position: "relative",
      }}
    >
      {/* Main content */}
      <div style={{ maxWidth: 820, width: "100%", textAlign: "center", position: "relative" }}>
        <div style={{ fontSize: isMobile ? 38 : 64, fontWeight: 800, marginBottom: isMobile ? 10 : 12, letterSpacing: "-0.06em", opacity: 0.98 }}>
          AFTERWATCH
        </div>
        <div style={{ fontSize: isMobile ? 14 : 18, opacity: 0.75, marginBottom: 8, lineHeight: 1.5, padding: isMobile ? "0 8px" : 0 }}>
          Search what you&apos;ve just finished and see how it made others feel.
        </div>
        <div style={{ fontSize: isMobile ? 12 : 14, opacity: 0.5, marginBottom: isMobile ? 24 : 34 }}>
          Movies, series, anime – all in one shared reaction space.
        </div>

        {/* Search bar */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center" }}>
          <div
            style={{ flex: 1, maxWidth: 640, height: isMobile ? 52 : 70, borderRadius: 999, background: "linear-gradient(120deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02))", border: "1px solid rgba(148,163,184,0.45)", padding: isMobile ? "0 4px 0 16px" : "0 6px 0 22px", display: "flex", alignItems: "center", boxShadow: "0 22px 60px rgba(0,0,0,0.75), inset 0 0 0 1px rgba(15,23,42,0.5)", backdropFilter: "blur(24px)", position: "relative" }}
            onClick={(e) => e.stopPropagation()}
          >
            <svg width={isMobile ? 16 : 20} height={isMobile ? 16 : 20} viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginRight: 8 }}>
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              autoFocus={false}
              placeholder={isMobile ? "Search a title…" : "Type a title…  (e.g. Breaking Bad, Arcane, Interstellar)"}
              value={searchText}
              onChange={(e) => handleSearch(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); else if (e.key === "Escape") setSearchResults([]); }}
              onFocus={() => { if (searchText.trim().length >= 2) handleSearch(searchText); }}
              style={{ flex: 1, height: "100%", border: "none", outline: "none", background: "transparent", color: "#F9FAFB", fontSize: isMobile ? 14 : 16, paddingRight: 8 }}
            />
            <button
              onClick={handleSubmit}
              style={{ height: isMobile ? 40 : 56, minWidth: isMobile ? 44 : 120, padding: isMobile ? "0 14px" : "0 26px", borderRadius: 999, border: "none", background: "linear-gradient(135deg, #f97373 0%, #ef4444 40%, #b91c1c 100%)", color: "#fff", fontSize: isMobile ? 13 : 15, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: isMobile ? 0 : 8, boxShadow: "0 16px 40px rgba(239,68,68,0.45), 0 0 0 1px rgba(248,250,252,0.08)", transition: "transform 120ms ease, box-shadow 120ms ease, opacity 120ms ease", opacity: searchText.trim() ? 1 : 0.65, flexShrink: 0 }}
              onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.97)"; }}
              onMouseUp={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
            >
              {isMobile ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              ) : (
                <><span>Search</span><span style={{ fontSize: 18 }}>↵</span></>
              )}
            </button>

            {searchResults.length > 0 && (
              <div className="search-dropdown home-search-dropdown" style={{ position: "absolute", top: isMobile ? 58 : 76, left: 0, right: 0, margin: "auto", width: "100%", maxHeight: 350, overflowY: "auto", background: "#0d0e12", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 12, padding: "6px 0", zIndex: 3000 }}>
                {searchResults.map((r, i) => (
                  <div key={i} onClick={() => { setSearchResults([]); router.push(`/title/${r.type}/${r.id}`); }} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 18px", cursor: "pointer", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
                    <div style={{ width: 38, height: 54, background: "#15171c", borderRadius: 6, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <img src={r.img} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    </div>
                    <div style={{ fontSize: 14, opacity: 0.85 }}>{r.title}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Top Commenters — desktop */}
      {!isMobile && (
        <div style={{ ...cardStyle, position: "absolute", right: 20, top: 24, width: 280, overflow: "hidden" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, paddingBottom: 4 }}>
            <div
              onClick={() => router.push("/leaderboard")}
              style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-0.04em", color: "rgba(255,255,255,0.7)", cursor: "pointer" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#fff"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.7)"; }}
            >
              TOP COMMENTERS ›
            </div>
            <div style={{ width: "100%", height: 1, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.25) 30%, rgba(255,255,255,0.25) 70%, transparent)" }} />
          </div>
          <TopCommentersList commenters={commenters} router={router} />
          {commenters.length === 0 && (
            <div style={{
              position: "absolute", inset: 0,
              background: "rgba(3,7,18,0.72)",
              borderRadius: 20,
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12,
              padding: "0 24px",
            }}>
              <div style={{ fontSize: 14, fontWeight: 700, textAlign: "center", color: "rgba(255,255,255,0.85)" }}>No comments yet</div>
              <div style={{ fontSize: 12, textAlign: "center", color: "rgba(255,255,255,0.45)" }}>Be the first to comment!</div>
              <button
                onClick={() => router.push("/discover")}
                style={{
                  marginTop: 4,
                  padding: "8px 20px",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.15)",
                  background: "rgba(255,255,255,0.08)",
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Start Commenting
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
