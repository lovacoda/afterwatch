"use client";

import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState, Suspense } from "react";

type SearchResult = {
  id: number;
  media_type: string;
  poster_path: string | null;
  title?: string;
  name?: string;
  vote_average?: number;
  vote_count?: number;
};

function SearchPageInner() {
  const params = useSearchParams();
  const router = useRouter();
  const qParam = params.get("q") || "";

  const [inputValue, setInputValue] = useState(qParam);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function check() { setIsMobile(window.innerWidth <= 900); }
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Autofocus input when arriving with no query
  useEffect(() => {
    if (!qParam) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, []);

  // Sync input when URL param changes (e.g. back/forward)
  useEffect(() => {
    setInputValue(qParam);
  }, [qParam]);

  function handleInputChange(val: string) {
    setInputValue(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const trimmed = val.trim();
      if (trimmed) {
        router.replace(`/search?q=${encodeURIComponent(trimmed)}`);
      } else {
        router.replace("/search");
      }
    }, 350);
  }

  useEffect(() => {
    if (!qParam || qParam.length < 2) {
      setResults([]);
      return;
    }

    let cancelled = false;
    setLoading(true);

    async function load() {
      try {
        const res = await fetch(
          `https://api.themoviedb.org/3/search/multi?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}&query=${encodeURIComponent(qParam)}`
        );
        const data = await res.json();

        if (cancelled) return;

        const all = (data.results || []).filter(
          (r: any) => r.media_type === "movie" || r.media_type === "tv"
        );

        const C = all.length > 0
          ? all.reduce((sum: number, r: any) => sum + (r.vote_average || 0), 0) / all.length
          : 0;
        const m = 500;

        const filtered = all
          .map((r: any) => {
            const v = r.vote_count || 0;
            const R = r.vote_average || 0;
            const score = (v / (v + m)) * R + (m / (v + m)) * C;
            return { ...r, _score: score };
          })
          .sort((a: any, b: any) => b._score - a._score);

        setResults(filtered);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [qParam]);

  return (
    <div
      style={{
        background: "radial-gradient(circle at top, #141927 0, #05060a 55%, #020308 100%)",
        minHeight: `calc(100vh - ${isMobile ? 56 : 70}px)`,
        color: "#E5E7EB",
        fontFamily: "Inter, sans-serif",
        padding: isMobile ? "28px 16px 40px" : "48px 40px 60px",
        boxSizing: "border-box",
      }}
    >
      <div style={{ maxWidth: 1280, margin: "0 auto" }}>

        {/* Search input */}
        <div style={{ position: "relative", marginBottom: isMobile ? 20 : 28 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}>
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            placeholder="Search movies, series, anime…"
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const trimmed = inputValue.trim();
                if (trimmed) router.replace(`/search?q=${encodeURIComponent(trimmed)}`);
              }
            }}
            style={{
              width: "100%",
              height: isMobile ? 48 : 52,
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.12)",
              background: "rgba(255,255,255,0.05)",
              color: "#F9FAFB",
              fontSize: 16,
              padding: "0 16px 0 42px",
              outline: "none",
              boxSizing: "border-box",
            }}
          />
        </div>

        {qParam && (
          <div style={{ fontSize: isMobile ? 13 : 15, opacity: 0.45, marginBottom: isMobile ? 16 : 20 }}>
            {loading ? "Searching…" : results.length > 0 ? `${results.length} results for "${qParam}"` : ""}
          </div>
        )}

        {!loading && results.length === 0 && qParam && (
          <div style={{ opacity: 0.5, fontSize: 14 }}>No results found.</div>
        )}

        {!qParam && (
          <div style={{ opacity: 0.35, fontSize: 14 }}>Type something to search…</div>
        )}

        <div style={{ display: "flex", flexDirection: "column" }}>
          {results.map((r) => (
            <Link
              key={`${r.media_type}-${r.id}`}
              href={`/title/${r.media_type}/${r.id}`}
              style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,0.06)", cursor: "pointer", textDecoration: "none", color: "inherit" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.03)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              <div style={{ width: isMobile ? 42 : 48, height: isMobile ? 63 : 72, borderRadius: 8, overflow: "hidden", background: "#15171c", flexShrink: 0 }}>
                {r.poster_path ? (
                  <img src={`https://image.tmdb.org/t/p/w92${r.poster_path}`} alt={r.title || r.name || ""} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, opacity: 0.4 }}>No img</div>
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: isMobile ? 14 : 15, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {r.title || r.name}
                </div>
                <div style={{ fontSize: 12, opacity: 0.4, marginTop: 3 }}>
                  {r.media_type === "movie" ? "Movie" : "TV Series"}
                </div>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense>
      <SearchPageInner />
    </Suspense>
  );
}
