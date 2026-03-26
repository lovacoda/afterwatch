"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "../../AuthContext";

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

const CATEGORY_META: Record<string, { title: string; pages: number }> = {
  popular: { title: "Popular right now", pages: 5 },
  "top-series": { title: "Top rated series", pages: 5 },
  "top-anime": { title: "Top rated animes", pages: 5 },
  "top-movies": { title: "Top rated movies", pages: 5 },
};

async function fetchCategory(category: string, page: number, apiKey: string): Promise<any[]> {
  let url = "";
  let mediaType = "movie";

  if (category === "popular") {
    const [movies, tv] = await Promise.all([
      fetch(`https://api.themoviedb.org/3/movie/popular?api_key=${apiKey}&page=${page}`).then((r) => r.json()),
      fetch(`https://api.themoviedb.org/3/tv/popular?api_key=${apiKey}&page=${page}`).then((r) => r.json()),
    ]);
    return [
      ...(movies.results || []).map((m: any) => ({ ...m, media_type: "movie" })),
      ...(tv.results || []).map((m: any) => ({ ...m, media_type: "tv" })),
    ].filter((r) => r.poster_path);
  }

  if (category === "top-series") {
    url = `https://api.themoviedb.org/3/tv/top_rated?api_key=${apiKey}&page=${page}`;
    mediaType = "tv";
  } else if (category === "top-anime") {
    url = `https://api.themoviedb.org/3/discover/tv?api_key=${apiKey}&with_genres=16&with_original_language=ja&sort_by=vote_average.desc&vote_count.gte=200&page=${page}`;
    mediaType = "tv";
  } else if (category === "top-movies") {
    url = `https://api.themoviedb.org/3/movie/top_rated?api_key=${apiKey}&page=${page}`;
    mediaType = "movie";
  }

  const res = await fetch(url);
  const data = await res.json();
  return (data.results || [])
    .map((m: any) => ({ ...m, media_type: mediaType }))
    .filter((r: any) => r.poster_path);
}

export default function CategoryPage() {
  const router = useRouter();
  const params = useParams();
  const category = params.category as string;
  const { user } = useAuth();

  const meta = CATEGORY_META[category];

  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [myListMap, setMyListMap] = useState<{ [key: string]: boolean }>({});
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    function handleResize() {
      setIsMobile(window.innerWidth <= 768);
    }
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!meta) return;
    const API_KEY = process.env.NEXT_PUBLIC_TMDB_API_KEY as string;
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const pages = await Promise.all(
          Array.from({ length: meta.pages }, (_, i) => fetchCategory(category, i + 1, API_KEY))
        );
        if (!cancelled) {
          const all = pages.flat();
          const seen = new Set<number>();
          setItems(all.filter((item) => {
            if (seen.has(item.id)) return false;
            seen.add(item.id);
            return true;
          }));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [category]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch("/api/my-list", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data.ok) return;
        const map: { [key: string]: boolean } = {};
        (data.items || []).forEach((item: any) => {
          map[`${item.mediaType}_${item.tmdbId}`] = true;
        });
        setMyListMap(map);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user]);

  const handleToggleMyList = async (item: any) => {
    if (!user) {
      window.dispatchEvent(new Event("afterwatch_open_login"));
      return;
    }
    const key = `${item.media_type}_${item.id}`;
    try {
      const res = await fetch("/api/my-list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ tmdbId: item.id, mediaType: item.media_type }),
      });
      const data = await res.json();
      if (data.ok) {
        setMyListMap((prev) => {
          const current = !!prev[key];
          const next = typeof data.inList === "boolean" ? data.inList : !current;
          return { ...prev, [key]: next };
        });
      }
    } catch {}
  };

  if (!meta) {
    return (
      <div style={{ minHeight: "100vh", background: "#030712", color: "#E5E7EB", display: "flex", alignItems: "center", justifyContent: "center" }}>
        Category not found.
      </div>
    );
  }

  return (
    <div
      style={{
        background: "radial-gradient(circle at top, #141927 0, #05060a 55%, #020308 100%)",
        minHeight: "100vh",
        color: "#E5E7EB",
        fontFamily: "Inter, sans-serif",
        paddingBottom: 40,
      }}
    >
      {/* Header */}
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: isMobile ? "28px 16px 16px" : "40px 24px 20px" }}>
        <button
          onClick={() => router.back()}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            background: "none",
            border: "none",
            color: "#9ca3af",
            cursor: "pointer",
            fontSize: 14,
            padding: 0,
            marginBottom: 20,
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back
        </button>
        <div style={{ fontSize: isMobile ? 24 : 32, fontWeight: 700, letterSpacing: "-0.5px" }}>
          {meta.title}
        </div>
        {!loading && (
          <div style={{ fontSize: 14, color: "#6b7280", marginTop: 6 }}>
            {items.length} titles
          </div>
        )}
      </div>

      {/* Grid */}
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: isMobile ? "0 10px" : "0 24px" }}>
        {loading ? (
          <div style={{ color: "#6b7280", fontSize: 14, padding: "48px 0", textAlign: "center" }}>
            Loading...
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
              gap: isMobile ? 10 : 16,
            }}
          >
            {items.map((item) => {
              const key = `${item.media_type}_${item.id}`;
              const inList = !!myListMap[key];
              return (
                <div
                  key={item.id}
                  className="afterwatch-card"
                  style={{ width: "100%", aspectRatio: "2/3" }}
                  onClick={() => router.push(`/title/${item.media_type}/${item.id}`)}
                >
                  <img
                    src={`${TMDB_IMAGE_BASE}/w500${item.poster_path}`}
                    alt={item.title || item.name || ""}
                  />
                  <button
                    className={`afterwatch-card-watchlist${inList ? " in-list" : ""}`}
                    type="button"
                    onClick={(e) => { e.stopPropagation(); handleToggleMyList(item); }}
                    aria-label={inList ? "Remove from My List" : "Add to My List"}
                  >
                    {inList ? (
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="2,7 5.5,10.5 12,3.5" />
                      </svg>
                    ) : (
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                        <line x1="7" y1="2" x2="7" y2="12" />
                        <line x1="2" y1="7" x2="12" y2="7" />
                      </svg>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
