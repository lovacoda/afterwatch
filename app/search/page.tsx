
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
};


export default function SearchPage() {
  const params = useSearchParams();
  const router = useRouter();
  const qParam = params.get("q") || "";

  const [searchText, setSearchText] = useState(qParam);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [userLoggedIn, setUserLoggedIn] = useState(false);
  const [loggedUserName, setLoggedUserName] = useState("");
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [profilePic] = useState("/default_pp.png");

  useEffect(() => {
    setSearchText(qParam);
  }, [qParam]);

  useEffect(() => {
    async function load() {
      if (!qParam || qParam.length < 2) {
        setResults([]);
        return;
      }

      const res = await fetch(
        `https://api.themoviedb.org/3/search/multi?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}&query=${qParam}`
      );
      const data = await res.json();

const all = (data.results || []).filter(
  (r: any) => r.media_type === "movie" || r.media_type === "tv"
);

const C =
  all.length > 0
    ? all.reduce(
        (sum: number, r: any) => sum + (r.vote_average || 0),
        0
      ) / all.length
    : 0;

const m = 500;

const filtered = all
  .map((r: any) => {
    const v = r.vote_count || 0;
    const R = r.vote_average || 0;
    const score =
      (v / (v + m)) * R + (m / (v + m)) * C;
    return { ...r, _score: score };
  })
  .sort((a: any, b: any) => b._score - a._score);

setResults(filtered);

    }
    load();
  }, [qParam]);

  useEffect(() => {
    async function fetchMe() {
      try {
        const res = await fetch("/api/me", {
          method: "GET",
          credentials: "include",
        });
        const data = await res.json();
        if (data.ok && data.user) {
          setUserLoggedIn(true);
          setLoggedUserName(data.user.username);
        } else {
          setUserLoggedIn(false);
          setLoggedUserName("");
        }
      } catch {
        setUserLoggedIn(false);
        setLoggedUserName("");
      }
    }
    fetchMe();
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

  const arr = (data.results || []).map((r: any) => ({
    id: r.id,
    title: r.title || r.name || "",
    img: r.poster_path
      ? "https://image.tmdb.org/t/p/w500" + r.poster_path
      : null,
    type: r.media_type,
  }));

  setSearchResults(arr);
}

  async function handleLogout() {
    await fetch("/api/logout", {
      method: "POST",
      credentials: "include",
    });

    setUserLoggedIn(false);
    setLoggedUserName("");
    setShowProfileMenu(false);
  }

  function goToSearch() {
    const q = searchText.trim();
    if (!q) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  function handleCardClick(item: SearchResult) {
    const type = item.media_type === "tv" ? "tv" : "movie";
    router.push(`/title/${type}/${item.id}`);
  }

  return (
    <div
      style={{
        background: "radial-gradient(circle at top, #141927 0, #05060a 55%, #020308 100%)",
        minHeight: "100vh",
        color: "#E5E7EB",
        fontFamily: "Inter, sans-serif",
      }}
    >



      <div style={{ padding: 40 }}>
        <div style={{ fontSize: 20, marginBottom: 20 }}>
          Search results for "{qParam}"
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 20,
          }}
        >
          {results.map((r) => (
            <div
              key={`${r.media_type}-${r.id}`}
              onClick={() => handleCardClick(r)}
              style={{
                width: 160,
                height: 240,
                background: "#111",
                borderRadius: 10,
                cursor: "pointer",
                overflow: "hidden",
              }}
            >
              {r.poster_path ? (
                <img
                  src={`https://image.tmdb.org/t/p/w500${r.poster_path}`}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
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
