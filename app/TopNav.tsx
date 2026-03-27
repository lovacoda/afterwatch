"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type React from "react";
import { useAuth } from "./AuthContext";

type SearchItem = {
  id: number;
  title: string;
  img: string;
  type: string;
};

export default function TopNav() {
  const router = useRouter();
  const [avatarCrop, setAvatarCrop] = useState<{ scale: number; x: number; y: number } | null>(null);
  const { user, setUser } = useAuth();

  const userLoggedIn = !!user;
  const loggedUserName = user?.username || "";
  const profilePic = user?.avatarUrl || "/default_pp.png";

  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<SearchItem[]>([]);
  const [highlightIndex, setHighlightIndex] = useState<number>(-1);

  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const [showSignup, setShowSignup] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [signupUsername, setSignupUsername] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [signupError, setSignupError] = useState("");
  const [loginError, setLoginError] = useState("");
  const [signupSuccess, setSignupSuccess] = useState(false);

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    function checkWidth() {
      if (typeof window === "undefined") return;
      setIsMobile(window.innerWidth <= 768);
    }
    checkWidth();
    window.addEventListener("resize", checkWidth);
    return () => {
      window.removeEventListener("resize", checkWidth);
    };
  }, []);

  useEffect(() => {
    function handleOpenLogin() {
      setShowLogin(true);
      setShowSignup(false);
      setLoginError("");
    }

    window.addEventListener("afterwatch_open_login", handleOpenLogin);
    return () => {
      window.removeEventListener("afterwatch_open_login", handleOpenLogin);
    };
  }, []);

  useEffect(() => {
    if (!user?.username) {
      setAvatarCrop(null);
      return;
    }
    try {
      const stored = window.localStorage.getItem("afterwatch_avatarCrop_" + user.username);
      if (stored) {
        setAvatarCrop(JSON.parse(stored));
      } else {
        setAvatarCrop(null);
      }
    } catch {
      setAvatarCrop(null);
    }
  }, [user?.username]);

  useEffect(() => {
    function handleClickOutside() {
      setSearchResults([]);
      setHighlightIndex(-1);
      setShowProfileMenu(false);
    }
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, []);

  async function handleSearch(q: string) {
    setSearchText(q);
    if (q.length < 2) {
      setSearchResults([]);
      setHighlightIndex(-1);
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
    setHighlightIndex(-1);
  }

  function goToSearch() {
    const q = searchText.trim();
    if (!q) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
    setSearchResults([]);
    setHighlightIndex(-1);
  }

  async function handleLogout() {
    await fetch("/api/logout", {
      method: "POST",
      credentials: "include",
    });

    setUser(null);
    setShowProfileMenu(false);
    setSignupSuccess(false);
    setAvatarCrop(null);
  }

  async function handleSignup() {
    setSignupError("");
    const res = await fetch("/api/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        username: signupUsername,
        email: signupEmail,
        password: signupPassword,
      }),
    });

    const data = await res.json();

    if (data.ok && data.user) {
      setUser({
        username: data.user.username,
        avatarUrl: data.user.avatarUrl || undefined,
      });
      setSignupSuccess(true);
    } else {
      setSignupError(data.error || "Signup failed");
    }
  }

  async function handleLogin() {
    setLoginError("");
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        email: loginEmail,
        password: loginPassword,
      }),
    });

    const data = await res.json();

    if (data.ok && data.user) {
      setUser({
        username: data.user.username,
        avatarUrl: data.user.avatarUrl || undefined,
      });
      setSignupSuccess(true);
    } else {
      setLoginError(data.error || "Wrong email or password");
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      if (searchResults.length === 0) return;
      e.preventDefault();
      setHighlightIndex((prev) => {
        const next = prev + 1;
        if (next >= searchResults.length) return 0;
        return next;
      });
    } else if (e.key === "ArrowUp") {
      if (searchResults.length === 0) return;
      e.preventDefault();
      setHighlightIndex((prev) => {
        if (prev === -1) return searchResults.length - 1;
        const next = prev - 1;
        if (next < 0) return searchResults.length - 1;
        return next;
      });
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlightIndex >= 0 && highlightIndex < searchResults.length) {
        const item = searchResults[highlightIndex];
        router.push(`/title/${item.type}/${item.id}`);
        setSearchResults([]);
        setHighlightIndex(-1);
      } else {
        goToSearch();
      }
    } else if (e.key === "Escape") {
      setSearchResults([]);
      setHighlightIndex(-1);
    }
  }

  useEffect(() => {
    function handleCropChange() {
      if (!loggedUserName) return;
      try {
        const stored = window.localStorage.getItem("afterwatch_avatarCrop_" + loggedUserName);
        if (stored) {
          setAvatarCrop(JSON.parse(stored));
        }
      } catch {}
    }

    window.addEventListener("afterwatch_avatarCrop_changed", handleCropChange);
    return () => {
      window.removeEventListener("afterwatch_avatarCrop_changed", handleCropChange);
    };
  }, [loggedUserName]);

  const rootStyle: React.CSSProperties = {
    position: "sticky",
    top: 0,
    zIndex: 2000,
    height: isMobile ? 60 : 70,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: isMobile ? "0 12px 6px" : "0 22px",
    borderBottom: "1px solid rgba(255,255,255,0.08)",
    backdropFilter: "blur(18px)",
    background: "linear-gradient(to bottom, rgba(3,7,18,0.9), rgba(3,7,18,0.6), transparent)",
    columnGap: isMobile ? 10 : 32,
    rowGap: 8,
    flexWrap: isMobile ? "wrap" : "nowrap",
  };

  const leftStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: isMobile ? 16 : 32,
    flexShrink: 0,
    minWidth: 0,
  };

  const navLinksStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: isMobile ? 12 : 22,
    fontSize: isMobile ? 12 : 14,
    opacity: 0.75,
    flexWrap: isMobile ? "wrap" : "nowrap",
  };

  const searchWrapperStyle: React.CSSProperties = {
    position: "relative",
    display: "flex",
    justifyContent: isMobile ? "flex-start" : "flex-end",
    flex: isMobile ? "1 0 100%" : 1,
    marginRight: isMobile ? 0 : 0,
    marginTop: isMobile ? 6 : 0,
    order: isMobile ? 2 : 0,
  };

  const searchInputStyle: React.CSSProperties = {
    width: "100%",
    minWidth: 0,
    height: 36,
    borderRadius: 10,
    background: "#101114",
    border: "1px solid rgba(255,255,255,0.1)",
    padding: "0 12px 0 34px",
    outline: "none",
    color: "#f3f4f6",
    fontSize: 13,
  };

  const searchDropdownStyle: React.CSSProperties = {
    position: "absolute",
    top: 46,
    left: 0,
    right: 0,
    width: "100%",
    maxHeight: 400,
    overflowY: "auto",
    background: "#0d0e12",
    border: "1px solid rgba(255,255,255,0.18)",
    borderRadius: 10,
    zIndex: 3000,
  };

  const authButtonsWrapperStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 8,
    order: 1,
    flexShrink: 0,
  };

  const userBlockWrapperStyle: React.CSSProperties = {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: isMobile ? 10 : 12,
    order: 1,
    flexShrink: 0,
  };

  return (
    <>
      <div style={rootStyle}>
        {!isMobile && (
          <div style={{
            position: "absolute",
            left: "50%",
            transform: "translateX(-50%)",
            fontSize: 16,
            fontWeight: 600,
            opacity: 0.9,
            letterSpacing: 0,
            whiteSpace: "nowrap",
            pointerEvents: "none",
          }}>
            JUST COMMENT, NOTHING MORE...
          </div>
        )}
        <div style={leftStyle}>
          <div
            onClick={() => router.push("/")}
            style={{
              fontSize: isMobile ? 18 : 22,
              fontWeight: 700,
              cursor: "pointer",
              letterSpacing: isMobile ? 0.4 : 0.6,
              whiteSpace: "nowrap",
            }}
          >
            AFTERWATCH
          </div>

          <div style={navLinksStyle}>
            <div
              style={{ cursor: "pointer", whiteSpace: "nowrap" }}
              onClick={() => {
                if (userLoggedIn) {
                  router.push("/my-list");
                } else {
                  setShowLogin(true);
                  setShowSignup(false);
                  setLoginError("");
                }
              }}
            >
              My List
            </div>
            <div
              style={{ cursor: "pointer", whiteSpace: "nowrap" }}
              onClick={() => router.push("/discover")}
            >
              Discover
            </div>
          </div>
        </div>

        <div
          style={searchWrapperStyle}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ position: "relative", width: isMobile ? "100%" : 240, display: "flex", alignItems: "center" }}>
          <svg
            width="15" height="15" viewBox="0 0 24 24" fill="none"
            stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{ position: "absolute", left: 12, pointerEvents: "none", flexShrink: 0 }}
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            placeholder="Search a title…"
            value={searchText}
            onChange={(e) => handleSearch(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              if (searchText.trim().length >= 2) {
                handleSearch(searchText);
              }
            }}
            style={searchInputStyle}
          />

          {searchResults.length > 0 && (
            <div className="search-dropdown" style={searchDropdownStyle}>
              {searchResults.map((r, i) => (
                <div
                  key={i}
                  onClick={() => {
                    router.push(`/title/${r.type}/${r.id}`);
                    setSearchResults([]);
                    setHighlightIndex(-1);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "8px 10px",
                    cursor: "pointer",
                    borderBottom: "1px solid rgba(255,255,255,0.08)",
                    backgroundColor: i === highlightIndex ? "#1b1f2b" : "transparent",
                  }}
                >
                  <div
                    style={{
                      width: 34,
                      height: 50,
                      background: "#15171c",
                      borderRadius: 6,
                      overflow: "hidden",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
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

                  <div
                    style={{
                      fontSize: 13,
                      opacity: 0.8,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {r.title}
                  </div>
                </div>
              ))}
            </div>
          )}
          </div>
        </div>

        {!userLoggedIn && (
          <div style={authButtonsWrapperStyle}>
            <button
              onClick={() => {
                setShowSignup(true);
                setShowLogin(false);
                setSignupError("");
                setSignupSuccess(false);
              }}
              style={{
                height: isMobile ? 32 : 34,
                padding: isMobile ? "0 14px" : "0 18px",
                borderRadius: 8,
                border: "none",
                background: "#e63946",
                color: "#fff",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Sign up
            </button>
            <button
              onClick={() => {
                setShowLogin(true);
                setShowSignup(false);
                setLoginError("");
              }}
              style={{
                height: isMobile ? 32 : 34,
                padding: isMobile ? "0 14px" : "0 18px",
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,0.5)",
                background: "transparent",
                color: "#fff",
                fontSize: 13,
                fontWeight: 500,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Log in
            </button>
          </div>
        )}

        {userLoggedIn && (
          <div style={userBlockWrapperStyle}>
            <div style={{ cursor: "pointer", opacity: 0.7, display: "flex", alignItems: "center" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                cursor: "pointer",
                gap: 10,
              }}
              onClick={(e) => {
                e.stopPropagation();
                setShowProfileMenu((prev) => !prev);
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  border: "1px solid rgba(255,255,255,0.3)",
                  overflow: "hidden",
                  position: "relative",
                  background: "#05060a",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: "50%",
                    left: "50%",
                    width: 260,
                    height: 260,
                    borderRadius: "50%",
                    overflow: "hidden",
                    transform: `translate(-50%, -50%) scale(${34 / 260})`,
                    transformOrigin: "center center",
                    backgroundImage: `url(${profilePic})`,
                    backgroundRepeat: "no-repeat",
                    backgroundSize: `${(avatarCrop?.scale ?? 1.2) * 100}% auto`,
                    backgroundPosition: `${avatarCrop?.x ?? 0}px ${avatarCrop?.y ?? 0}px`,
                  }}
                />
              </div>
              <div
                style={{
                  fontSize: 13,
                  opacity: 0.7,
                  maxWidth: isMobile ? 80 : 120,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {loggedUserName}
              </div>
            </div>

            {showProfileMenu && (
              <div
                style={{
                  position: "absolute",
                  top: isMobile ? 52 : 60,
                  right: 0,
                  background: "#111216",
                  border: "1px solid rgba(255,255,255,0.12)",
                  borderRadius: 8,
                  display: "flex",
                  flexDirection: "column",
                  padding: "10px",
                  width: 160,
                  zIndex: 4000,
                }}
              >
                <div
                  onClick={() => {
                    router.push("/profile");
                    setShowProfileMenu(false);
                  }}
                  style={{
                    padding: "8px 10px",
                    cursor: "pointer",
                    fontSize: 14,
                    color: "#f9fafb",
                    borderRadius: 6,
                    marginBottom: 4,
                    background: "rgba(31,41,55,0.8)",
                  }}
                >
                  Profile
                </div>

                <div
                  onClick={handleLogout}
                  style={{
                    padding: "8px 10px",
                    cursor: "pointer",
                    fontSize: 14,
                    color: "#ccc",
                    borderRadius: 6,
                  }}
                >
                  Log out
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {showSignup && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 9999,
            padding: 12,
          }}
        >
          <div
            style={{
              position: "relative",
              width: "min(380px, 96vw)",
              background: "#111216",
              borderRadius: 12,
              padding: "26px 22px",
              display: "flex",
              flexDirection: "column",
              gap: 14,
              border: "1px solid rgba(255,255,255,0.12)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              onClick={() => {
                setShowSignup(false);
                setSignupError("");
                setSignupUsername("");
                setSignupEmail("");
                setSignupPassword("");
                setSignupSuccess(false);
              }}
              style={{
                position: "absolute",
                top: 6,
                right: 12,
                fontSize: 22,
                opacity: 0.55,
                cursor: "pointer",
              }}
            >
              ×
            </div>

            {!signupSuccess ? (
              <>
                <div style={{ fontSize: 20, fontWeight: 600 }}>Create account</div>

                <input
                  placeholder="Username"
                  value={signupUsername}
                  onChange={(e) => setSignupUsername(e.target.value)}
                  style={{
                    height: 38,
                    borderRadius: 8,
                    padding: "0 10px",
                    border: "1px solid rgba(255,255,255,0.2)",
                    background: "#0c0d11",
                    color: "#fff",
                  }}
                />

                <input
                  placeholder="Email"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  style={{
                    height: 38,
                    borderRadius: 8,
                    padding: "0 10px",
                    border: "1px solid rgba(255,255,255,0.2)",
                    background: "#0c0d11",
                    color: "#fff",
                  }}
                />

                <input
                  type="password"
                  placeholder="Password"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSignup()}
                  style={{
                    height: 38,
                    borderRadius: 8,
                    padding: "0 10px",
                    border: "1px solid rgba(255,255,255,0.2)",
                    background: "#0c0d11",
                    color: "#fff",
                  }}
                />

                <button
                  onClick={handleSignup}
                  style={{
                    height: 40,
                    borderRadius: 8,
                    border: "none",
                    background: "#e63946",
                    color: "#fff",
                    fontSize: 15,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Sign up
                </button>
                {signupError && (
                  <div
                    style={{
                      color: "#ff6565",
                      fontSize: 13,
                      textAlign: "center",
                      paddingTop: 4,
                    }}
                  >
                    {signupError}
                  </div>
                )}
              </>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 260,
                  gap: 14,
                }}
              >
                <div
                  style={{
                    fontSize: 22,
                    color: "lightgreen",
                    fontWeight: 700,
                  }}
                >
                  Welcome!
                </div>

                <button
                  onClick={() => {
                    setShowSignup(false);
                    setShowLogin(false);
                  }}
                  style={{
                    marginTop: 15,
                    width: 160,
                    height: 40,
                    borderRadius: 8,
                    border: "none",
                    background: "#2c2f36",
                    color: "#fff",
                    fontSize: 15,
                    cursor: "pointer",
                  }}
                >
                  Continue
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showLogin && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 9999,
            padding: 12,
          }}
        >
          <div
            style={{
              position: "relative",
              width: "min(380px, 96vw)",
              background: "#111216",
              borderRadius: 12,
              padding: "26px 22px",
              display: "flex",
              flexDirection: "column",
              gap: 14,
              border: "1px solid rgba(255,255,255,0.12)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              onClick={() => {
                setShowLogin(false);
                setLoginError("");
                setLoginEmail("");
                setLoginPassword("");
              }}
              style={{
                position: "absolute",
                top: 6,
                right: 12,
                fontSize: 22,
                opacity: 0.55,
                cursor: "pointer",
              }}
            >
              ×
            </div>

            {!userLoggedIn ? (
              <>
                <div style={{ fontSize: 20, fontWeight: 600 }}>Log in</div>

                <input
                  placeholder="Email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  style={{
                    height: 38,
                    borderRadius: 8,
                    padding: "0 10px",
                    border: "1px solid rgba(255,255,255,0.2)",
                    background: "#0c0d11",
                    color: "#fff",
                  }}
                />

                <input
                  type="password"
                  placeholder="Password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                  style={{
                    height: 38,
                    borderRadius: 8,
                    padding: "0 10px",
                    border: "1px solid rgba(255,255,255,0.2)",
                    background: "#0c0d11",
                    color: "#fff",
                  }}
                />

                <button
                  onClick={handleLogin}
                  style={{
                    height: 40,
                    borderRadius: 8,
                    border: "none",
                    background: "#e63946",
                    color: "#fff",
                    fontSize: 15,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Log in
                </button>
                {loginError && (
                  <div
                    style={{
                      color: "#ff6565",
                      fontSize: 13,
                      textAlign: "center",
                      paddingTop: 4,
                    }}
                  >
                    {loginError}
                  </div>
                )}
                <div
                  onClick={() => alert("Forgot password functionality coming soon")}
                  style={{
                    marginTop: 4,
                    fontSize: 13,
                    opacity: 0.6,
                    cursor: "pointer",
                    textAlign: "center",
                    transition: "opacity 150ms",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.opacity = "1")}
                  onMouseLeave={(e) => (e.currentTarget.style.opacity = "0.6")}
                >
                  Forgot password?
                </div>
                <div
                  onClick={() => {
                    setShowLogin(false);
                    setShowSignup(true);
                    setSignupError("");
                    setSignupSuccess(false);
                  }}
                  style={{
                    marginTop: 4,
                    fontSize: 13,
                    opacity: 0.6,
                    cursor: "pointer",
                    textAlign: "center",
                    transition: "opacity 150ms",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.opacity = "1")}
                  onMouseLeave={(e) => (e.currentTarget.style.opacity = "0.6")}
                >
                  Don&apos;t have an account? Sign up
                </div>
              </>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 260,
                  gap: 14,
                }}
              >
                <div
                  style={{
                    fontSize: 22,
                    color: "lightgreen",
                    fontWeight: 700,
                  }}
                >
                  Welcome, {loggedUserName}!
                </div>

                <button
                  onClick={() => {
                    setShowLogin(false);
                  }}
                  style={{
                    marginTop: 15,
                    width: 160,
                    height: 40,
                    borderRadius: 8,
                    border: "none",
                    background: "#2c2f36",
                    color: "#fff",
                    fontSize: 15,
                    cursor: "pointer",
                  }}
                >
                  Continue
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
