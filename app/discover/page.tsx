// app/discover/page.tsx
"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../AuthContext";

type ModalDetails = {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  overview: string;
  backdrop: string | null;
  year?: string;
  rating: number;
  genres: string[];
  cast: string[];
};

type SectionProps = {
  title: string;
  href?: string;
  data: any[];
  myListMap: { [key: string]: boolean };
  onToggleMyList: (item: any) => void;
  onOpenDetails: (item: any) => void;
  isMobile: boolean;
};

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

function buildFallbackDetails(item: any): ModalDetails {
  const mediaType = (item.media_type || item.mediaType || "movie") as "movie" | "tv";
  const title = item.title || item.name || "";
  const dateSrc = item.release_date || item.first_air_date || item.air_date || "";
  const year = dateSrc ? dateSrc.slice(0, 4) : undefined;
  const rating = typeof item.vote_average === "number" ? item.vote_average : 0;
  const roundedRating = Math.round(rating * 10) / 10;
  const backdrop = item.backdrop_path
    ? `${TMDB_IMAGE_BASE}/w1280${item.backdrop_path}`
    : item.poster_path
    ? `${TMDB_IMAGE_BASE}/w780${item.poster_path}`
    : null;

  return {
    id: item.id,
    mediaType,
    title,
    overview: item.overview || "",
    backdrop,
    year,
    rating: roundedRating || 0,
    genres: [],
    cast: [],
  };
}

function SectionGrid({
  title,
  href,
  data,
  myListMap,
  onToggleMyList,
  onOpenDetails,
  isMobile,
}: SectionProps) {
  const router = useRouter();
  if (!Array.isArray(data) || data.length === 0) return null;

  const visible = href ? data.slice(0, 16) : data;

  return (
    <section
      style={{
        padding: isMobile ? "24px 10px 16px 6px" : "36px 24px 24px 12px",
      }}
    >
      <div
        style={{
          maxWidth: 1280,
          margin: "0 auto",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: isMobile ? 14 : 20,
          }}
        >
          {href ? (
            <Link
              href={href}
              style={{
                fontSize: isMobile ? 18 : 22,
                fontWeight: 600,
                letterSpacing: "-0.3px",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 8,
                borderLeft: "3px solid #2563eb",
                paddingLeft: 12,
                marginLeft: -15,
                textDecoration: "none", color: "inherit",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.75"; }}
              onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
            >
              {title}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.5, marginTop: 1 }}>
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </Link>
          ) : (
            <div
              style={{
                fontSize: isMobile ? 18 : 22,
                fontWeight: 600,
                letterSpacing: "-0.3px",
                display: "flex",
                alignItems: "center",
                gap: 8,
                borderLeft: "3px solid #2563eb",
                paddingLeft: 12,
                marginLeft: -15,
              }}
            >
              {title}
            </div>
          )}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
            gap: isMobile ? 10 : 16,
          }}
        >
          {visible.map((item, index) => {
            const key = `${item.media_type}_${item.id}`;
            const inList = !!myListMap[key];
            const hasPoster = !!item.poster_path;
            const rank = index < 5 ? index + 1 : null;

            return (
              <Link
                key={item.id}
                href={`/title/${item.media_type}/${item.id}`}
                className="afterwatch-card"
                data-title={item.title || item.name || ""}
                style={{
                  width: "100%",
                  aspectRatio: 2 / 3,
                  display: "block",
                  textDecoration: "none",
                  color: "inherit",
                }}
              >
                {hasPoster ? (
                  <img
                    src={`${TMDB_IMAGE_BASE}/w500${item.poster_path}`}
                    alt={item.title || item.name || ""}
                  />
                ) : (
                  <div
                    style={{
                      width: "100%",
                      height: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background:
                        "radial-gradient(circle at top, #111827, #020617)",
                      fontSize: 12,
                      opacity: 0.7,
                    }}
                  >
                    No image
                  </div>
                )}

                <button
                  className={`afterwatch-card-watchlist${
                    inList ? " in-list" : ""
                  }`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleMyList(item);
                  }}
                  aria-label={
                    inList ? "Remove from My List" : "Add to My List"
                  }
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

                <button
                  className="afterwatch-card-more"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenDetails(item);
                  }}
                  aria-label="More details"
                />
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function DiscoverPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const [popularItems, setPopularItems] = useState<any[]>([]);
  const [topRatedSeries, setTopRatedSeries] = useState<any[]>([]);
  const [topRatedAnime, setTopRatedAnime] = useState<any[]>([]);
  const [topRatedMovies, setTopRatedMovies] = useState<any[]>([]);

  const [myListMap, setMyListMap] = useState<{ [key: string]: boolean }>({});
  const [showModal, setShowModal] = useState(false);
  const [modalItem, setModalItem] = useState<any | null>(null);
  const [modalDetails, setModalDetails] = useState<ModalDetails | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("q") ?? "");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    function handleResize() {
      if (typeof window === "undefined") return;
      setIsMobile(window.innerWidth <= 900);
    }
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const API_KEY = process.env.NEXT_PUBLIC_TMDB_API_KEY as string;

    async function load() {
      if (!API_KEY) return;

      try {
        const [
          popularMoviesRes,
          popularTvRes,
          topRatedTvRes,
          topRatedMoviesRes,
          animeRes,
        ] = await Promise.all([
          fetch(
            `https://api.themoviedb.org/3/movie/popular?api_key=${API_KEY}`
          ),
          fetch(
            `https://api.themoviedb.org/3/tv/popular?api_key=${API_KEY}`
          ),
          fetch(
            `https://api.themoviedb.org/3/tv/top_rated?api_key=${API_KEY}`
          ),
          fetch(
            `https://api.themoviedb.org/3/movie/top_rated?api_key=${API_KEY}`
          ),
          fetch(
            `https://api.themoviedb.org/3/discover/tv?api_key=${API_KEY}&with_genres=16&with_original_language=ja&sort_by=vote_average.desc&vote_count.gte=200`
          ),
        ]);

        if (cancelled) return;

        const [popularMovies, popularTv, topRatedTv, topRatedMoviesJson, anime] =
          await Promise.all([
            popularMoviesRes.json(),
            popularTvRes.json(),
            topRatedTvRes.json(),
            topRatedMoviesRes.json(),
            animeRes.json(),
          ]);

        const popularMoviesWithType = (popularMovies.results || []).map(
          (m: any) => ({ ...m, media_type: "movie" })
        );
        const popularTvWithType = (popularTv.results || []).map((m: any) => ({
          ...m,
          media_type: "tv",
        }));

        setPopularItems([...popularMoviesWithType, ...popularTvWithType]);

        setTopRatedSeries(
          (topRatedTv.results || []).map((m: any) => ({
            ...m,
            media_type: "tv",
          }))
        );

        setTopRatedMovies(
          (topRatedMoviesJson.results || []).map((m: any) => ({
            ...m,
            media_type: "movie",
          }))
        );

        setTopRatedAnime(
          (anime.results || []).map((m: any) => ({
            ...m,
            media_type: "tv",
          }))
        );
      } catch (err) {
        console.error("Failed loading discover data", err);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadMyList() {
      try {
        const res = await fetch("/api/my-list", {
          credentials: "include",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;

        const map: { [key: string]: boolean } = {};
        for (const item of data.items || []) {
          const key = `${item.mediaType}_${item.tmdbId}`;
          map[key] = true;
        }
        setMyListMap(map);
      } catch {
        // ignore
      }
    }

    loadMyList();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleMyList = async (item: any) => {
    if (!user) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("afterwatch_open_login"));
      }
      return;
    }

    const key = `${item.media_type}_${item.id}`;

    try {
      const res = await fetch("/api/my-list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          tmdbId: item.id,
          mediaType: item.media_type,
          title: item.title || item.name || "",
          poster: item.poster_path
            ? `${TMDB_IMAGE_BASE}/w500${item.poster_path}`
            : null,
          backdrop: item.backdrop_path
            ? `${TMDB_IMAGE_BASE}/w780${item.backdrop_path}`
            : null,
        }),
      });

      if (!res.ok) return;
      const data = await res.json();

      setMyListMap((prev) => {
        const current = !!prev[key];
        const nextInList =
          typeof data.inList === "boolean" ? data.inList : !current;
        return {
          ...prev,
          [key]: nextInList,
        };
      });
    } catch {
      // ignore
    }
  };

  const handleOpenDetails = async (item: any) => {
    const fallback = buildFallbackDetails(item);
    setModalItem(item);
    setShowModal(true);
    setModalLoading(true);
    setModalDetails(fallback);

    try {
      const API_KEY = process.env.NEXT_PUBLIC_TMDB_API_KEY as string;
      if (!API_KEY) return;

      const res = await fetch(
        `https://api.themoviedb.org/3/${item.media_type}/${item.id}?api_key=${API_KEY}&append_to_response=credits`
      );
      if (!res.ok) {
        return;
      }
      const full = await res.json();

      const genres =
        (full.genres || []).map((g: any) => g.name as string) ?? [];
      const cast =
        (full.credits?.cast || [])
          .slice(0, 8)
          .map((c: any) => c.name as string) ?? [];

      const details: ModalDetails = {
        id: full.id,
        mediaType: (item.media_type || "movie") as "movie" | "tv",
        title: full.title || full.name || fallback.title,
        overview: full.overview || fallback.overview,
        backdrop:
          full.backdrop_path || full.poster_path
            ? `${TMDB_IMAGE_BASE}/w1280${
                full.backdrop_path || full.poster_path
              }`
            : fallback.backdrop,
        year: fallback.year,
        rating:
          typeof full.vote_average === "number"
            ? Math.round(full.vote_average * 10) / 10
            : fallback.rating,
        genres,
        cast,
      };

      setModalDetails(details);
    } catch (err) {
      console.error("Failed loading full details", err);
    } finally {
      setModalLoading(false);
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setModalItem(null);
    setModalDetails(null);
  };

  useEffect(() => {
    const q = searchQuery.trim();
    const current = searchParams.get("q") ?? "";
    if (q !== current) {
      router.replace(q ? `/discover?q=${encodeURIComponent(q)}` : "/discover", { scroll: false });
    }
    if (!q) {
      setSearchResults([]);
      return;
    }
    const API_KEY = process.env.NEXT_PUBLIC_TMDB_API_KEY as string;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await fetch(
          `https://api.themoviedb.org/3/search/multi?api_key=${API_KEY}&query=${encodeURIComponent(q)}&page=1`
        );
        const data = await res.json();
        if (!cancelled) {
          setSearchResults(
            (data.results || [])
              .filter(
                (r: any) => (r.media_type === "movie" || r.media_type === "tv") && r.poster_path
              )
              .sort((a: any, b: any) => (b.popularity || 0) - (a.popularity || 0))
          );
        }
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleOpenComments = () => {
    if (!modalItem) return;
    const target = `/title/${modalItem.media_type}/${modalItem.id}`;
    setShowModal(false);
    setTimeout(() => {
      router.push(target);
    }, 0);
  };

  const activeDetails = modalItem
    ? modalDetails || buildFallbackDetails(modalItem)
    : null;

  const inListForModal =
    activeDetails &&
    myListMap[`${activeDetails.mediaType}_${activeDetails.id}`];

  return (
    <div
      style={{
        background:
          "radial-gradient(circle at top, #141927 0, #05060a 55%, #020308 100%)",
        minHeight: "100vh",
        color: "#E5E7EB",
        fontFamily: "Inter, sans-serif",
        userSelect: "none",
        paddingBottom: 24,
      }}
    >
      {showModal && activeDetails && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.78)",
            backdropFilter: "blur(8px)",
            zIndex: 3000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 12,
          }}
          onClick={handleCloseModal}
        >
          <div
            style={{
              position: "relative",
              width: "min(880px, 96vw)",
              maxHeight: "min(520px, 90vh)",
              borderRadius: 18,
              overflow: "hidden",
              background: "#05060a",
              boxShadow: "0 26px 60px rgba(0, 0, 0, 0.9)",
              display: "flex",
              flexDirection: isMobile ? "column" : "row",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={handleCloseModal}
              style={{
                position: "absolute",
                top: 8,
                right: 10,
                zIndex: 10,
                width: 30,
                height: 30,
                borderRadius: 999,
                border: "none",
                background: "rgba(15,23,42,0.85)",
                color: "#E5E7EB",
                cursor: "pointer",
                fontSize: 16,
              }}
              aria-label="Close"
            >
              ×
            </button>

            <div
              style={{
                position: "relative",
                flex: isMobile ? "0 0 200px" : "0 0 40%",
                minHeight: isMobile ? 200 : 0,
              }}
            >
              {activeDetails.backdrop && (
                <img
                  src={activeDetails.backdrop}
                  alt={activeDetails.title}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              )}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background:
                    "linear-gradient(135deg, rgba(3,7,18,0.4), rgba(3,7,18,0.9))",
                }}
              />
            </div>

            <div
              style={{
                flex: 1,
                padding: isMobile ? "18px 16px 16px 16px" : "22px 24px 20px 22px",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div
                style={{
                  fontSize: isMobile ? 20 : 22,
                  fontWeight: 600,
                  letterSpacing: "-0.3px",
                }}
              >
                {activeDetails.title}
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  fontSize: 12,
                  opacity: 0.8,
                }}
              >
                {activeDetails.year && <span>{activeDetails.year}</span>}
                <span>•</span>
                <span>
                  {activeDetails.mediaType === "movie" ? "Movie" : "Series"}
                </span>
                {activeDetails.rating ? (
                  <>
                    <span>•</span>
                    <span>{activeDetails.rating.toFixed(1)} / 10</span>
                  </>
                ) : null}
              </div>

              {activeDetails.genres.length > 0 && (
                <div
                  style={{
                    fontSize: 12,
                    opacity: 0.85,
                  }}
                >
                  {activeDetails.genres.join(" • ")}
                </div>
              )}

              <div
                style={{
                  fontSize: 13,
                  lineHeight: 1.5,
                  maxHeight: 150,
                  overflow: "auto",
                  paddingRight: 4,
                  opacity: 0.9,
                }}
              >
                {activeDetails.overview || "No description available."}
              </div>

              {activeDetails.cast.length > 0 && (
                <div
                  style={{
                    fontSize: 12,
                    opacity: 0.85,
                  }}
                >
                  Cast: {activeDetails.cast.join(", ")}
                </div>
              )}

              <div
                style={{
                  marginTop: 6,
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <button
                  onClick={handleOpenComments}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 999,
                    border: "none",
                    background: "#e63946",
                    color: "#fff",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Open comments page
                </button>

                <button
                  onClick={() => {
                    if (!activeDetails) return;
                    const fakeItem = {
                      id: activeDetails.id,
                      media_type: activeDetails.mediaType,
                      title: activeDetails.title,
                      name: activeDetails.title,
                      poster_path: null,
                      backdrop_path: null,
                    };
                    handleToggleMyList(fakeItem);
                  }}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 999,
                    border: "1px solid rgba(249,250,251,0.45)",
                    background: "transparent",
                    color: "#E5E7EB",
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  {inListForModal ? "Remove from My List" : "Add to My List"}
                </button>
              </div>

              {modalLoading && (
                <div
                  style={{
                    marginTop: 8,
                    fontSize: 11,
                    opacity: 0.6,
                  }}
                >
                  Loading details…
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Hero + Search */}
      <div
        style={{
          textAlign: "center",
          padding: isMobile ? "48px 16px 32px" : "72px 24px 48px",
          background: "radial-gradient(ellipse at top, rgba(37,99,235,0.12) 0%, transparent 65%)",
        }}
      >
        <h1 style={{ fontSize: isMobile ? 32 : 52, fontWeight: 800, letterSpacing: "-1px", margin: "0 0 10px", lineHeight: 1.1 }}>
          Find your next watch
        </h1>
        <p style={{ fontSize: isMobile ? 14 : 16, color: "#6b7280", margin: "0 auto 32px", maxWidth: 420 }}>
          Browse popular movies, series, and anime — or search for something specific.
        </p>
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            maxWidth: 560,
            margin: "0 auto",
          }}
        >
          <svg
            width="18" height="18" viewBox="0 0 24 24" fill="none"
            stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{ position: "absolute", left: 18, pointerEvents: "none" }}
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search movies & series..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: "100%",
              height: isMobile ? 48 : 54,
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,0.1)",
              background: "rgba(255,255,255,0.06)",
              color: "#f9fafb",
              fontSize: isMobile ? 15 : 16,
              padding: "0 48px 0 50px",
              outline: "none",
              transition: "border-color 0.2s, background 0.2s",
              boxSizing: "border-box",
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = "rgba(59,130,246,0.6)";
              e.currentTarget.style.background = "rgba(255,255,255,0.08)";
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)";
              e.currentTarget.style.background = "rgba(255,255,255,0.06)";
            }}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              style={{
                position: "absolute", right: 16,
                background: "none", border: "none",
                color: "#6b7280", cursor: "pointer",
                padding: 4, display: "flex", alignItems: "center",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Search results */}
      {searchQuery.trim() && (
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: isMobile ? "8px 10px" : "8px 24px" }}>
          {searchLoading ? (
            <div style={{ color: "#6b7280", fontSize: 14, padding: "24px 0", textAlign: "center" }}>
              Searching...
            </div>
          ) : searchResults.length === 0 ? (
            <div style={{ color: "#6b7280", fontSize: 14, padding: "24px 0", textAlign: "center" }}>
              No results found for &ldquo;{searchQuery}&rdquo;
            </div>
          ) : (
            <SectionGrid
              title={`Results for "${searchQuery}"`}
              data={searchResults}
              myListMap={myListMap}
              onToggleMyList={handleToggleMyList}
              onOpenDetails={handleOpenDetails}
              isMobile={isMobile}
            />
          )}
        </div>
      )}

      {!searchQuery.trim() && (
        <>
          <SectionGrid
            title="Popular right now"
            href="/discover/popular"
            data={popularItems}
            myListMap={myListMap}
            onToggleMyList={handleToggleMyList}
            onOpenDetails={handleOpenDetails}
            isMobile={isMobile}
          />

          <SectionGrid
            title="Top rated series"
            href="/discover/top-series"
            data={topRatedSeries}
            myListMap={myListMap}
            onToggleMyList={handleToggleMyList}
            onOpenDetails={handleOpenDetails}
            isMobile={isMobile}
          />

          <SectionGrid
            title="Top rated animes"
            href="/discover/top-anime"
            data={topRatedAnime}
            myListMap={myListMap}
            onToggleMyList={handleToggleMyList}
            onOpenDetails={handleOpenDetails}
            isMobile={isMobile}
          />

          <SectionGrid
            title="Top rated movies"
            href="/discover/top-movies"
            data={topRatedMovies}
            myListMap={myListMap}
            onToggleMyList={handleToggleMyList}
            onOpenDetails={handleOpenDetails}
            isMobile={isMobile}
          />
        </>
      )}
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense>
      <DiscoverPageInner />
    </Suspense>
  );
}
