"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type SearchResult = {
  id: number;
  media_type: string;
  poster_path: string | null;
  title?: string;
  name?: string;
  vote_average?: number;
  vote_count?: number;
};

export default function SearchPage() {
  const params = useSearchParams();
  const router = useRouter();
  const qParam = params.get("q") || "";

  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    function check() { setIsMobile(window.innerWidth <= 900); }
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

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
        <div style={{ fontSize: isMobile ? 16 : 18, opacity: 0.5, marginBottom: isMobile ? 20 : 28 }}>
          {loading ? "Searching…" : `Results for "${qParam}"`}
          {!loading && results.length > 0 && (
            <span style={{ marginLeft: 8, opacity: 0.6 }}>({results.length})</span>
          )}
        </div>

        {!loading && results.length === 0 && qParam && (
          <div style={{ opacity: 0.5, fontSize: 14 }}>No results found.</div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: isMobile
              ? "repeat(auto-fill, minmax(130px, 1fr))"
              : "repeat(auto-fill, minmax(160px, 1fr))",
            gap: isMobile ? 10 : 16,
          }}
        >
          {results.map((r) => (
            <div
              key={`${r.media_type}-${r.id}`}
              onClick={() => router.push(`/title/${r.media_type}/${r.id}`)}
              className="afterwatch-card"
              style={{ width: "100%", aspectRatio: "2/3" }}
            >
              {r.poster_path ? (
                <img
                  src={`https://image.tmdb.org/t/p/w500${r.poster_path}`}
                  alt={r.title || r.name || ""}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    background: "radial-gradient(circle at top, #111827, #020617)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 12,
                    opacity: 0.5,
                  }}
                >
                  No image
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
