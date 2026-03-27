"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

type SearchItem = {
  id: number;
  title: string;
  img: string;
  type: string;
};

export default function Home() {
  const router = useRouter();
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<SearchItem[]>([]);

  useEffect(() => {
    document.body.style.overflow = "hidden";

    function handleClickOutside() {
      setSearchResults([]);
    }
    window.addEventListener("click", handleClickOutside);

    return () => {
      window.removeEventListener("click", handleClickOutside);
      document.body.style.overflow = "";
    };
  }, []);

  async function handleSearch(q: string) {
    setSearchText(q);
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }

    const res = await fetch(
      `https://api.themoviedb.org/3/search/multi?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}&query=${q}`
    );
    const data = await res.json();

    const arr: SearchItem[] = (data.results || [])
      .filter((r: any) => r.poster_path)
      .sort((a: any, b: any) => (b.popularity || 0) - (a.popularity || 0))
      .map((r: any) => ({
        id: r.id,
        title: r.title || r.name || "",
        img: "https://image.tmdb.org/t/p/w500" + r.poster_path,
        type: r.media_type,
      }));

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
        height: "calc(100vh - 70px)",
        boxSizing: "border-box",
        background:
          "radial-gradient(circle at top, #141927 0, #05060a 55%, #020308 100%)",
        color: "#E5E7EB",
        fontFamily:
          "Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "40px 20px 260px",


      }}
    >
      <div
        style={{
          maxWidth: 820,
          width: "100%",
          textAlign: "center",
          position: "relative",
        }}
      >
        <div
          style={{
            fontSize: 64,
            fontWeight: 800,
            marginBottom: 12,
            letterSpacing: "-0.06em",
            opacity: 0.98,
          }}
        >
          AFTERWATCH
        </div>

        <div
          style={{
            fontSize: 18,
            opacity: 0.75,
            marginBottom: 10,
          }}
        >
          Search what you&apos;ve just finished and see how it made others feel.
        </div>

        <div
          style={{
            fontSize: 14,
            opacity: 0.5,
            marginBottom: 34,
          }}
        >
          Movies, series, anime – all in one shared reaction space.
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            justifyContent: "center",
          }}
        >
          <div
            style={{
              flex: 1,
              maxWidth: 640,
              height: 70,
              borderRadius: 999,
              background:
                "linear-gradient(120deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02))",
              border: "1px solid rgba(148,163,184,0.45)",
              padding: "0 6px 0 22px",
              display: "flex",
              alignItems: "center",
              boxShadow:
                "0 22px 60px rgba(0,0,0,0.75), inset 0 0 0 1px rgba(15,23,42,0.5)",
              backdropFilter: "blur(24px)",
              position: "relative",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <svg
              width="20" height="20" viewBox="0 0 24 24" fill="none"
              stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              style={{ flexShrink: 0, marginRight: 10 }}
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              autoFocus
              placeholder="Type a title…  (e.g. Breaking Bad, Arcane, Interstellar)"
              value={searchText}
              onChange={(e) => handleSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleSubmit();
                } else if (e.key === "Escape") {
                  setSearchResults([]);
                }
              }}
              onFocus={() => {
                if (searchText.trim().length >= 2) {
                  handleSearch(searchText);
                }
              }}
              style={{
                flex: 1,
                height: "100%",
                border: "none",
                outline: "none",
                background: "transparent",
                color: "#F9FAFB",
                fontSize: 16,
                paddingRight: 12,
              }}
            />

            <button
              onClick={handleSubmit}
              style={{
                height: 56,
                minWidth: 120,
                padding: "0 26px",
                borderRadius: 999,
                border: "none",
                background:
                  "linear-gradient(135deg, #f97373 0%, #ef4444 40%, #b91c1c 100%)",
                color: "#fff",
                fontSize: 15,
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                boxShadow:
                  "0 16px 40px rgba(239,68,68,0.45), 0 0 0 1px rgba(248,250,252,0.08)",
                transition:
                  "transform 120ms ease, box-shadow 120ms ease, opacity 120ms ease",
                opacity: searchText.trim() ? 1 : 0.65,
              }}
              onMouseDown={(e) => {
                e.currentTarget.style.transform = "scale(0.97)";
              }}
              onMouseUp={(e) => {
                e.currentTarget.style.transform = "scale(1)";
              }}
            >
              <span>Search</span>
              <span style={{ fontSize: 18 }}>↵</span>
            </button>

            {searchResults.length > 0 && (
              <div
                className="search-dropdown home-search-dropdown"
                style={{
                  position: "absolute",
                  top: 76,
                  left: 0,
                  right: 0,
                  margin: "auto",
                  width: "100%",
                  maxHeight: 350,
                  overflowY: "auto",
                  background: "#0d0e12",
                  border: "1px solid rgba(255,255,255,0.18)",
                  borderRadius: 12,
                  padding: "6px 0",
                  zIndex: 3000,
                }}
              >
                {searchResults.map((r, i) => (
                  <div
                    key={i}
                    onClick={() => {
                      setSearchResults([]);
                      router.push(`/title/${r.type}/${r.id}`);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "10px 18px",
                      cursor: "pointer",
                      borderBottom: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 54,
                        background: "#15171c",
                        borderRadius: 6,
                        overflow: "hidden",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <img
                        src={r.img}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                      />
                    </div>

                    <div style={{ fontSize: 14, opacity: 0.85 }}>
                      {r.title}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
