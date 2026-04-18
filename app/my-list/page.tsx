// app/my-list/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const TMDB_API_KEY = process.env
  .NEXT_PUBLIC_TMDB_API_KEY as string | undefined;

type RawListItem = {
  id: number;
  tmdbId: number;
  mediaType: string;
};

type ListCard = RawListItem & {
  title: string;
  year: string | null;
  posterUrl: string | null;
};

export default function MyListPage() {
  const router = useRouter();
  const [items, setItems] = useState<ListCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removedMap, setRemovedMap] = useState<{ [key: string]: boolean }>({});
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    function check() { setIsMobile(window.innerWidth <= 900); }
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch("/api/my-list", {
          method: "GET",
          headers: { Accept: "application/json" },
          credentials: "include",
        });

        if (!res.ok) {
          if (res.status === 401) {
            router.push("/login");
            return;
          }
          const data = await res.json().catch(() => null);
          throw new Error(data?.error || "Failed to load list");
        }

        const data = await res.json();
        const rawItems: RawListItem[] = Array.isArray(data.items)
          ? data.items
          : [];

        if (!TMDB_API_KEY) {
          if (!cancelled) {
            setItems(
              rawItems.map((item) => ({
                ...item,
                title: `${item.mediaType.toUpperCase()} #${item.tmdbId}`,
                year: null,
                posterUrl: null,
              }))
            );
          }
          return;
        }

        const detailed = await Promise.all(
          rawItems.map(async (item) => {
            try {
              const typePath = item.mediaType === "movie" ? "movie" : "tv";

              const tmdbRes = await fetch(
                `https://api.themoviedb.org/3/${typePath}/${item.tmdbId}?api_key=${TMDB_API_KEY}&language=en-US`
              );

              if (!tmdbRes.ok) {
                throw new Error("TMDB request failed");
              }

              const tmdb = await tmdbRes.json();

              const title =
                typePath === "movie"
                  ? tmdb.title || tmdb.name || "Untitled"
                  : tmdb.name || tmdb.title || "Untitled";

              const date: string | undefined =
                tmdb.release_date || tmdb.first_air_date;
              const year = date ? date.slice(0, 4) : null;

              const posterUrl = tmdb.poster_path
                ? `https://image.tmdb.org/t/p/w342${tmdb.poster_path}`
                : null;

              return {
                ...item,
                title,
                year,
                posterUrl,
              } as ListCard;
            } catch {
              return {
                ...item,
                title: `${item.mediaType.toUpperCase()} #${item.tmdbId}`,
                year: null,
                posterUrl: null,
              } as ListCard;
            }
          })
        );

        if (!cancelled) {
          setItems(detailed);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || "Unexpected error");
          setItems([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const hasItems = items.length > 0;

  return (
    <main
      style={{
        minHeight: `calc(100vh - ${isMobile ? 56 : 70}px)`,
        width: "100%",
        background:
          "radial-gradient(circle at top, #141927 0, #05060a 55%, #020308 100%)",
        color: "#E5E7EB",
        fontFamily: "Inter, system-ui, sans-serif",
        padding: isMobile ? "32px 16px 40px" : "60px 48px 40px",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 1400,
          display: "flex",
          flexDirection: "column",
          gap: 24,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <div
            style={{
              fontSize: isMobile ? 24 : 30,
              fontWeight: 700,
              letterSpacing: 0.2,
            }}
          >
            My List
          </div>
          <div
            style={{
              fontSize: 13,
              opacity: 0.75,
            }}
          >
            {loading
              ? "Loading your saved titles..."
              : error
              ? "Couldn't load your list."
              : hasItems
              ? `${items.length} title${
                  items.length > 1 ? "s" : ""
                } in your list`
              : "Your list is currently empty."}
          </div>
        </div>

        {error && !loading && (
          <div
            style={{
              fontSize: 13,
              color: "#fecaca",
              background: "rgba(127,29,29,0.2)",
              borderRadius: 10,
              padding: "10px 12px",
              border: "1px solid rgba(252,165,165,0.6)",
              maxWidth: 480,
            }}
          >
            {error}
          </div>
        )}

        {!loading && !error && !hasItems && (
          <div
            style={{
              fontSize: 14,
              opacity: 0.8,
              marginTop: 10,
            }}
          >
            Add movies and series from their title pages to see them here.
          </div>
        )}

        {!loading && hasItems && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: isMobile ? "repeat(auto-fill, minmax(140px, 1fr))" : "repeat(auto-fill, minmax(180px, 1fr))",
              gap: isMobile ? 12 : 24,
            }}
          >
            {items.map((item) => {
              const key = `${item.mediaType}_${item.tmdbId}`;
              const removed = !!removedMap[key];

              return (
                <Link
                  key={item.id}
                  href={`/title/${item.mediaType}/${item.tmdbId}`}
                  style={{
                    display: "block",
                    border: "none",
                    padding: 0,
                    background: "transparent",
                    textDecoration: "none",
                    color: "inherit",
                  }}
                >
                  <div className="afterwatch-card">
                    {item.posterUrl ? (
                      <img src={item.posterUrl} alt={item.title} />
                    ) : (
                      <div
                        style={{
                          width: "100%",
                          height: "100%",
                          background:
                            "radial-gradient(circle at top, #111827, #020617)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 12,
                          color: "#9CA3AF",
                        }}
                      >
                        No artwork
                      </div>
                    )}

                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        background:
                          "linear-gradient(to top, rgba(0,0,0,0.82), rgba(0,0,0,0.16), transparent)",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "flex-end",
                        padding: "10px 12px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: "#F9FAFB",
                          textShadow: "0 1px 3px rgba(0,0,0,0.8)",
                          lineHeight: 1.25,
                        }}
                      >
                        {item.title}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: "#D1D5DB",
                          marginTop: 2,
                        }}
                      >
                        {item.mediaType === "movie"
                          ? "Movie"
                          : item.mediaType === "tv"
                          ? "Series"
                          : item.mediaType}
                        {item.year ? ` • ${item.year}` : ""}
                      </div>
                    </div>

                    <button
                      className={`afterwatch-card-watchlist${
                        removed ? "" : " in-list"
                      }`}
                      onClick={async (e) => {
                        e.stopPropagation();
                        const key = `${item.mediaType}_${item.tmdbId}`;

                        try {
                          const res = await fetch("/api/my-list", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            credentials: "include",
                            body: JSON.stringify({
                              tmdbId: item.tmdbId,
                              mediaType: item.mediaType,
                              title: item.title,
                              poster: item.posterUrl,
                              backdrop: null,
                            }),
                          });

                          if (!res.ok) return;

                          setRemovedMap((prev) => ({
                            ...prev,
                            [key]: !prev[key],
                          }));
                        } catch {
                          // ignore
                        }
                      }}
                    >
                      {removed ? (
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                          <line x1="7" y1="2" x2="7" y2="12" />
                          <line x1="2" y1="7" x2="12" y2="7" />
                        </svg>
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="2,7 5.5,10.5 12,3.5" />
                        </svg>
                      )}
                    </button>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
