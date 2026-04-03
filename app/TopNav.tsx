"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";
import { useAuth } from "./AuthContext";
import { showRateLimitToast } from "./RateLimitToast";

type SearchItem = {
  id: number;
  title: string;
  img: string;
  type: string;
};

export default function TopNav() {
  const router = useRouter();
  const [avatarCrop, setAvatarCrop] = useState<{ scale: number; x: number; y: number } | null>(null);
  const { user, setUser, loading } = useAuth();

  const userLoggedIn = !!user;
  const loggedUserName = user?.username || "";
  const profilePic = user?.avatarUrl || "/default_pp.svg";

  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<SearchItem[]>([]);
  const [highlightIndex, setHighlightIndex] = useState<number>(-1);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const lastNotifIdRef = useRef<number | null>(null);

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
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [signupStep, setSignupStep] = useState<"form" | "verify">("form");
  const [signupCode, setSignupCode] = useState("");
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupConfirmPassword, setSignupConfirmPassword] = useState("");
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showSignupConfirmPassword, setShowSignupConfirmPassword] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const [usernameMessage, setUsernameMessage] = useState("");
  const usernameTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotStatus, setForgotStatus] = useState<"idle" | "loading" | "sent">("idle");
  const [forgotError, setForgotError] = useState("");

  const [isMobile, setIsMobile] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [mobileSearchText, setMobileSearchText] = useState("");
  const [mobileSearchResults, setMobileSearchResults] = useState<SearchItem[]>([]);
  const mobileSearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function checkWidth() {
      if (typeof window === "undefined") return;
      setIsMobile(window.innerWidth <= 900);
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
      setShowNotifications(false);
    }
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, []);

  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (showSignup) {
        setShowSignup(false);
        setSignupError("");
        setSignupUsername("");
        setSignupEmail("");
        setSignupPassword("");
        setSignupSuccess(false);
      }
      if (showLogin) {
        setShowLogin(false);
        setLoginError("");
        setLoginEmail("");
        setLoginPassword("");
      }
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [showSignup, showLogin]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      lastNotifIdRef.current = null;
      return;
    }

    let cancelled = false;
    let initial = true;

    async function poll() {
      if (cancelled) return;
      try {
        const res = await fetch("/api/notifications", { credentials: "include" });
        const data = await res.json();
        if (data.ok && !cancelled) {
          setNotifications(data.notifications);
          setUnreadCount(data.notifications.filter((n: any) => !n.read).length);
          const latestId: number | null = data.notifications[0]?.id ?? null;
          if (!initial && latestId !== null && lastNotifIdRef.current !== null && latestId !== lastNotifIdRef.current) {
            try {
              const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.type = "sine";
              osc.frequency.setValueAtTime(880, ctx.currentTime);
              osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.15);
              gain.gain.setValueAtTime(0.25, ctx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
              osc.start(ctx.currentTime);
              osc.stop(ctx.currentTime + 0.3);
            } catch {}
          }
          lastNotifIdRef.current = latestId;
          initial = false;
        }
      } catch {}
    }

    poll();
    const interval = setInterval(poll, 15000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [user?.username]); // primitive string — stable

  async function handleOpenNotifications(e: React.MouseEvent) {
    e.stopPropagation();
    const opening = !showNotifications;
    setShowNotifications(opening);
    setShowProfileMenu(false);
    setSearchResults([]);
    if (opening) {
      const res = await fetch("/api/notifications", { credentials: "include" });
      const data = await res.json();
      if (data.ok) {
        setNotifications(data.notifications);
        setUnreadCount(data.notifications.filter((n: any) => !n.read).length);
      }
      if (data.ok && data.notifications.some((n: any) => !n.read)) {
        await fetch("/api/notifications", { method: "PATCH", credentials: "include" });
        setUnreadCount(0);
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      }
    }
  }

  function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString();
  }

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
    setShowNotifications(false);
    setShowProfileMenu(false);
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
    setShowNotifications(false);
    setNotifications([]);
    setUnreadCount(0);
    setSignupSuccess(false);
    setAvatarCrop(null);
    window.location.reload();
  }

  function checkUsernameDebounced(value: string) {
    if (usernameTimerRef.current) clearTimeout(usernameTimerRef.current);
    const trimmed = value.trim().toLowerCase();
    if (!trimmed) { setUsernameStatus("idle"); setUsernameMessage(""); return; }
    setUsernameStatus("checking");
    usernameTimerRef.current = setTimeout(async () => {
      const res = await fetch(`/api/check-username?username=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (data.ok) {
        setUsernameStatus(data.status);
        setUsernameMessage(data.message || "");
      }
    }, 400);
  }

  async function handleSendCode() {
    setSignupError("");
    if (usernameStatus === "taken" || usernameStatus === "invalid") {
      setSignupError(usernameMessage || "Invalid username");
      return;
    }
    if (signupPassword !== signupConfirmPassword) {
      setSignupError("Passwords do not match");
      return;
    }
    if (!/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(signupEmail.trim())) {
      setSignupError("Invalid email address");
      return;
    }
    setSignupLoading(true);
    const res = await fetch("/api/signup/send-code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: signupUsername, email: signupEmail, password: signupPassword }),
    });
    if (res.status === 429) {
      showRateLimitToast("Too many signup attempts. Please try again later.");
      setSignupLoading(false);
      return;
    }
    const data = await res.json();
    setSignupLoading(false);
    if (data.ok) {
      setSignupStep("verify");
    } else {
      setSignupError(data.error || "Failed to send code");
    }
  }

  async function handleSignup() {
    setSignupError("");
    setSignupLoading(true);
    const res = await fetch("/api/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ username: signupUsername, email: signupEmail, password: signupPassword, code: signupCode }),
    });
    const data = await res.json();
    setSignupLoading(false);
    if (data.ok && data.user) {
      setUser({ username: data.user.username, avatarUrl: data.user.avatarUrl || undefined });
      setSignupSuccess(true);
    } else {
      setSignupError(data.error || "Signup failed");
    }
  }

  async function handleForgot() {
    setForgotError("");
    setForgotStatus("loading");
    const res = await fetch("/api/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: forgotEmail }),
    });
    if (res.status === 429) {
      showRateLimitToast("Too many reset requests. Please try again later.");
      setForgotStatus("idle");
      return;
    }
    const data = await res.json();
    if (data.ok) {
      setForgotStatus("sent");
    } else {
      setForgotError(data.error || "Something went wrong.");
      setForgotStatus("idle");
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

    if (res.status === 429) {
      showRateLimitToast("Too many login attempts. Please wait a few minutes.");
      return;
    }

    const data = await res.json();

    if (data.ok && data.user) {
      setUser({
        username: data.user.username,
        avatarUrl: data.user.avatarUrl || undefined,
      });
      setLoginSuccess(true);
      setTimeout(() => window.location.reload(), 1500);
    } else {
      setLoginError(data.error || "Wrong email or password");
    }
  }

  useEffect(() => {
    if (highlightIndex < 0 || !dropdownRef.current) return;
    const item = dropdownRef.current.children[highlightIndex] as HTMLElement | undefined;
    item?.scrollIntoView({ block: "nearest" });
  }, [highlightIndex]);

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
    minHeight: isMobile ? 56 : 70,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: isMobile ? "8px 14px" : "0 22px",
    borderBottom: "1px solid rgba(255,255,255,0.08)",
    backdropFilter: "blur(18px)",
    background: "linear-gradient(to bottom, rgba(3,7,18,0.95), rgba(3,7,18,0.7), transparent)",
    columnGap: isMobile ? 8 : 32,
    rowGap: 0,
    flexWrap: "nowrap",
  };

  const leftStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: isMobile ? 10 : 32,
    flexShrink: 0,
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
    justifyContent: "flex-end",
    flex: 1,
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

          {isMobile ? (
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                title="My List"
                style={{ cursor: "pointer", opacity: 0.65, display: "flex", alignItems: "center" }}
                onClick={() => {
                  if (userLoggedIn) router.push("/my-list");
                  else { setShowLogin(true); setShowSignup(false); setLoginError(""); }
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <div
                title="Discover"
                style={{ cursor: "pointer", opacity: 0.65, display: "flex", alignItems: "center" }}
                onClick={() => router.push("/discover")}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
                </svg>
              </div>
            </div>
          ) : (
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
          )}
        </div>

        <div
          style={searchWrapperStyle}
          onClick={(e) => e.stopPropagation()}
        >
          {isMobile ? (
            <div
              onClick={() => { setShowMobileSearch(true); setTimeout(() => mobileSearchRef.current?.focus(), 80); }}
              style={{ cursor: "pointer", opacity: 0.6, display: "flex", alignItems: "center", padding: "4px" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>
          ) : (
            <div style={{ position: "relative", width: 240, display: "flex", alignItems: "center" }}>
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
                <div className="search-dropdown" style={searchDropdownStyle} ref={dropdownRef}>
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
                        <img src={r.img} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      </div>
                      <div style={{ fontSize: 13, opacity: 0.8, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {r.title}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {!loading && !userLoggedIn && (
          <div style={authButtonsWrapperStyle}>
            <button
              onClick={() => {
                setShowSignup(true);
                setShowLogin(false);
                setSignupError("");
                setSignupSuccess(false);
              }}
              style={{
                height: isMobile ? 30 : 34,
                padding: isMobile ? "0 10px" : "0 18px",
                borderRadius: 8,
                border: "none",
                background: "#e63946",
                color: "#fff",
                fontSize: isMobile ? 12 : 13,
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
                height: isMobile ? 30 : 34,
                padding: isMobile ? "0 10px" : "0 18px",
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,0.5)",
                background: "transparent",
                color: "#fff",
                fontSize: isMobile ? 12 : 13,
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
            <div
              style={{ position: "relative", cursor: "pointer", display: "flex", alignItems: "center" }}
              onClick={handleOpenNotifications}
            >
              <svg
                width="19" height="19" viewBox="0 0 24 24" fill="none"
                stroke={showNotifications ? "#f3f4f6" : "currentColor"}
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
                style={{ opacity: showNotifications ? 1 : 0.55 }}
              >
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {unreadCount > 0 && (
                <div style={{
                  position: "absolute",
                  top: -4,
                  right: -4,
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  background: "#e63946",
                  color: "#fff",
                  fontSize: 10,
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  lineHeight: 1,
                }}>
                  {unreadCount > 9 ? "9+" : unreadCount}
                </div>
              )}

              {showNotifications && (
                <div
                  style={{
                    position: "absolute",
                    top: 34,
                    right: isMobile ? -50 : -168,
                    width: isMobile ? "calc(100vw - 28px)" : 360,
                    maxWidth: 360,
                    maxHeight: 440,
                    background: "#111318",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 12,
                    boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
                    zIndex: 4000,
                    display: "flex",
                    flexDirection: "column",
                    overflow: "hidden",
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div style={{
                    padding: "12px 16px 10px",
                    borderBottom: "1px solid rgba(255,255,255,0.07)",
                    fontSize: 14,
                    fontWeight: 600,
                    color: "#f3f4f6",
                    flexShrink: 0,
                  }}>
                    Notifications
                  </div>

                  <div style={{ overflowY: "auto", flex: 1 }}>
                    {notifications.length === 0 ? (
                      <div style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "40px 20px",
                        gap: 10,
                        opacity: 0.4,
                      }}>
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                        <div style={{ fontSize: 13 }}>No notifications yet</div>
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            if (n.tmdbId && n.mediaType) {
                              router.push(`/title/${n.mediaType}/${n.tmdbId}`);
                              setShowNotifications(false);
                            }
                          }}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 10,
                            padding: "10px 14px",
                            borderBottom: "1px solid rgba(255,255,255,0.05)",
                            cursor: n.tmdbId ? "pointer" : "default",
                            background: n.read ? "transparent" : "rgba(230,57,70,0.05)",
                          }}
                          onMouseEnter={(e) => { if (n.tmdbId) e.currentTarget.style.background = "rgba(255,255,255,0.04)"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = n.read ? "transparent" : "rgba(230,57,70,0.05)"; }}
                        >
                          {/* Actor avatar */}
                          <div style={{
                            width: 34,
                            height: 34,
                            borderRadius: "50%",
                            overflow: "hidden",
                            flexShrink: 0,
                            background: "#1a1c22",
                            border: "1px solid rgba(255,255,255,0.1)",
                          }}>
                            <img
                              src={n.actor?.avatarUrl || "/default_pp.svg"}
                              style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            />
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 13, color: "#e5e7eb", lineHeight: 1.45 }}>
                              <span style={{ fontWeight: 600 }}>{n.actor?.username}</span>
                              {" "}replied to your comment
                            </div>
                            {n.comment?.text && (
                              <div style={{
                                fontSize: 12,
                                color: "rgba(255,255,255,0.45)",
                                marginTop: 3,
                                overflow: "hidden",
                                display: "-webkit-box",
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: "vertical",
                                lineHeight: 1.4,
                              }}>
                                {n.comment.text}
                              </div>
                            )}
                            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.25)", marginTop: 4 }}>
                              {timeAgo(n.createdAt)}
                            </div>
                          </div>

                          {!n.read && (
                            <div style={{
                              width: 7,
                              height: 7,
                              borderRadius: "50%",
                              background: "#e63946",
                              flexShrink: 0,
                              marginTop: 4,
                            }} />
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                cursor: "pointer",
                gap: 8,
                padding: "4px 8px 4px 4px",
                borderRadius: 10,
                border: showProfileMenu ? "1px solid rgba(255,255,255,0.15)" : "1px solid transparent",
                background: showProfileMenu ? "rgba(255,255,255,0.06)" : "transparent",
                transition: "background 150ms, border-color 150ms",
              }}
              onClick={(e) => {
                e.stopPropagation();
                setShowProfileMenu((prev) => !prev);
                setShowNotifications(false);
                setSearchResults([]);
              }}
              onMouseEnter={(e) => {
                if (!showProfileMenu) {
                  e.currentTarget.style.background = "rgba(255,255,255,0.05)";
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)";
                }
              }}
              onMouseLeave={(e) => {
                if (!showProfileMenu) {
                  e.currentTarget.style.background = "transparent";
                  e.currentTarget.style.borderColor = "transparent";
                }
              }}
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  border: "2px solid rgba(255,255,255,0.15)",
                  overflow: "hidden",
                  position: "relative",
                  background: "#05060a",
                  flexShrink: 0,
                }}
              >
                <div style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  width: 260,
                  height: 260,
                  borderRadius: "50%",
                  overflow: "hidden",
                  transform: `translate(-50%, -50%) scale(${32 / 260})`,
                  transformOrigin: "center center",
                  backgroundImage: `url(${profilePic})`,
                  backgroundRepeat: "no-repeat",
                  backgroundSize: avatarCrop ? `${avatarCrop.scale * 100}% auto` : "cover",
                  backgroundPosition: avatarCrop ? `${avatarCrop.x}px ${avatarCrop.y}px` : "center",
                }} />
              </div>
              {!isMobile && (
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#f3f4f6",
                    maxWidth: 110,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    lineHeight: 1.2,
                  }}
                >
                  {loggedUserName}
                </div>
              )}
              <svg
                width="12" height="12" viewBox="0 0 24 24" fill="none"
                stroke="rgba(255,255,255,0.4)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                style={{ flexShrink: 0, transform: showProfileMenu ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 200ms" }}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </div>

            {showProfileMenu && (
              <div
                style={{
                  position: "absolute",
                  top: 46,
                  right: 0,
                  background: "#111318",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 12,
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                  width: 200,
                  zIndex: 4000,
                  boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
                }}
              >
                {/* User info header */}
                <div
                  onClick={() => { router.push(`/user/${encodeURIComponent(loggedUserName)}`); setShowProfileMenu(false); }}
                  style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "12px 14px",
                  borderBottom: "1px solid rgba(255,255,255,0.07)",
                  background: "rgba(255,255,255,0.02)",
                  cursor: "pointer",
                  transition: "background 150ms",
                }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.06)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.02)"; }}
                >
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: "50%",
                      border: "2px solid rgba(255,255,255,0.12)",
                      overflow: "hidden",
                      flexShrink: 0,
                      position: "relative",
                      background: "#05060a",
                    }}
                  >
                    <div style={{
                      position: "absolute",
                      top: "50%",
                      left: "50%",
                      width: 260,
                      height: 260,
                      borderRadius: "50%",
                      overflow: "hidden",
                      transform: `translate(-50%, -50%) scale(${38 / 260})`,
                      transformOrigin: "center center",
                      backgroundImage: `url(${profilePic})`,
                      backgroundRepeat: "no-repeat",
                      backgroundSize: avatarCrop ? `${avatarCrop.scale * 100}% auto` : "cover",
                      backgroundPosition: avatarCrop ? `${avatarCrop.x}px ${avatarCrop.y}px` : "center",
                    }} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "#f3f4f6", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {loggedUserName}
                    </div>
                  </div>
                </div>

                {/* Menu items */}
                <div style={{ padding: "6px" }}>
                  <div
                    onClick={() => {
                      router.push(`/user/${encodeURIComponent(loggedUserName)}`);
                      setShowProfileMenu(false);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                      padding: "8px 10px",
                      cursor: "pointer",
                      fontSize: 13,
                      color: "#e5e7eb",
                      borderRadius: 7,
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.06)")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.6, flexShrink: 0 }}>
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    Profile
                  </div>

                  <div style={{ height: 1, background: "rgba(255,255,255,0.06)", margin: "4px 0" }} />

                  <div
                    onClick={handleLogout}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                      padding: "8px 10px",
                      cursor: "pointer",
                      fontSize: 13,
                      color: "#f87171",
                      borderRadius: 7,
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(248,113,113,0.08)")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    Log out
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {showSignup && (
        <div
          onMouseDown={() => {
            setShowSignup(false);
            setSignupError("");
            setSignupUsername("");
            setSignupEmail("");
            setSignupPassword("");
            setSignupConfirmPassword("");
            setSignupSuccess(false);
            setSignupStep("form");
            setSignupCode("");
            setUsernameStatus("idle");
            setUsernameMessage("");
            setShowSignupPassword(false);
            setShowSignupConfirmPassword(false);
          }}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            justifyContent: isMobile ? "flex-start" : "center",
            alignItems: "center",
            zIndex: 9999,
            padding: isMobile ? "12px 12px 12px 16px" : 12,
          }}
        >
          <div
            style={{
              position: "relative",
              width: isMobile ? "min(360px, 88vw)" : "min(380px, 96vw)",
              background: "#111216",
              borderRadius: 12,
              padding: isMobile ? "18px 16px" : "26px 22px",
              display: "flex",
              flexDirection: "column",
              gap: isMobile ? 10 : 14,
              border: "1px solid rgba(255,255,255,0.12)",
            }}
            onMouseDown={(e) => e.stopPropagation()}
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
                <div style={{ fontSize: isMobile ? 17 : 20, fontWeight: 600 }}>
                  {signupStep === "verify" ? "Verify your email" : "Create account"}
                </div>

                {signupStep === "verify" ? (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20, padding: "8px 0" }}>
                    <div style={{ width: 52, height: 52, borderRadius: "50%", background: "rgba(99,102,241,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#818cf8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 7l10 7 10-7"/>
                      </svg>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                      <span style={{ fontSize: 17, fontWeight: 600, color: "#F9FAFB" }}>Check your email</span>
                      <span style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", textAlign: "center", lineHeight: 1.6 }}>
                        We sent a code to<br />
                        <span style={{ color: "rgba(255,255,255,0.75)", fontWeight: 500, wordBreak: "break-all" }}>{signupEmail}</span>
                      </span>
                    </div>

                    {/* 6 OTP boxes — hidden input underneath */}
                    <div style={{ position: "relative", display: "flex", gap: 8 }}>
                      {[0,1,2,3,4,5].map((i) => (
                        <div key={i} style={{
                          width: 42, height: 50, borderRadius: 10,
                          border: signupCode.length === i ? "1.5px solid #818cf8" : signupCode[i] ? "1.5px solid rgba(255,255,255,0.3)" : "1.5px solid rgba(255,255,255,0.1)",
                          background: "#0c0d11",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: 20, fontWeight: 700, color: "#F9FAFB",
                          transition: "border-color 0.15s",
                        }}>
                          {signupCode[i] || ""}
                        </div>
                      ))}
                      <input
                        autoFocus
                        type="text"
                        inputMode="numeric"
                        value={signupCode}
                        onChange={(e) => setSignupCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        onKeyDown={(e) => { if (e.key === "Enter" && signupCode.length === 6) handleSignup(); }}
                        style={{ position: "absolute", inset: 0, opacity: 0, cursor: "text", fontSize: 16 }}
                      />
                    </div>

                    <button
                      onClick={handleSignup}
                      disabled={signupCode.length !== 6 || signupLoading}
                      style={{
                        width: "100%", height: 42, borderRadius: 8, border: "none",
                        background: signupCode.length === 6 && !signupLoading ? "#e63946" : "rgba(55,65,81,0.6)",
                        color: "#fff", fontSize: 14, fontWeight: 600,
                        cursor: signupCode.length === 6 && !signupLoading ? "pointer" : "not-allowed",
                        transition: "background 0.15s",
                      }}
                    >
                      {signupLoading ? "Verifying…" : "Confirm"}
                    </button>
                    <div
                      onClick={() => { setSignupStep("form"); setSignupCode(""); setSignupError(""); }}
                      style={{ fontSize: 13, color: "rgba(255,255,255,0.4)", cursor: "pointer", transition: "color 0.15s" }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.8)")}
                      onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.4)")}
                    >
                      ← Change email
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Username field */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <div style={{ position: "relative" }}>
                        <input
                          placeholder="Username"
                          value={signupUsername}
                          onChange={(e) => {
                            setSignupUsername(e.target.value);
                            checkUsernameDebounced(e.target.value);
                          }}
                          onKeyDown={(e) => e.key === "Enter" && handleSendCode()}
                          style={{
                            width: "100%", height: isMobile ? 34 : 38, borderRadius: 8, padding: "0 36px 0 10px",
                            border: usernameStatus === "available" ? "1px solid #22c55e" : usernameStatus === "taken" || usernameStatus === "invalid" ? "1px solid #ef4444" : "1px solid rgba(255,255,255,0.2)",
                            background: "#0c0d11", color: "#fff", fontSize: 16, boxSizing: "border-box",
                          }}
                        />
                        {usernameStatus === "checking" && (
                          <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", fontSize: 12, color: "rgba(255,255,255,0.4)" }}>…</span>
                        )}
                        {usernameStatus === "available" && (
                          <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: "#22c55e", fontSize: 16, fontWeight: 700 }}>✓</span>
                        )}
                        {(usernameStatus === "taken" || usernameStatus === "invalid") && (
                          <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: "#ef4444", fontSize: 16, fontWeight: 700 }}>✗</span>
                        )}
                      </div>
                      {usernameMessage && usernameStatus !== "idle" && usernameStatus !== "checking" && (
                        <span style={{ fontSize: 12, color: usernameStatus === "available" ? "#22c55e" : "#ef4444", paddingLeft: 2 }}>
                          {usernameMessage}
                        </span>
                      )}
                    </div>
                    {/* Email field */}
                    <input
                      placeholder="Email"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSendCode()}
                      style={{ height: isMobile ? 34 : 38, borderRadius: 8, padding: "0 10px", border: "1px solid rgba(255,255,255,0.2)", background: "#0c0d11", color: "#fff", fontSize: 16 }}
                    />
                    {/* Password field + strength */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <div style={{ position: "relative" }}>
                        <input
                          type={showSignupPassword ? "text" : "password"}
                          placeholder="Password"
                          value={signupPassword}
                          onChange={(e) => setSignupPassword(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleSendCode()}
                          style={{
                            width: "100%", height: isMobile ? 34 : 38, borderRadius: 8, padding: "0 38px 0 10px",
                            border: signupPassword.length > 0 && signupPassword.length < 6 ? "1px solid #ef4444" : "1px solid rgba(255,255,255,0.2)",
                            background: "#0c0d11", color: "#fff", fontSize: 16, boxSizing: "border-box",
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignupPassword(v => !v)}
                          style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", padding: 0, color: "rgba(255,255,255,0.35)", display: "flex", alignItems: "center" }}
                        >
                          {showSignupPassword ? (
                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                          ) : (
                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                          )}
                        </button>
                      </div>
                      {signupPassword.length > 0 && (() => {
                        const p = signupPassword;
                        const meetsMin = p.length >= 6;
                        const hasLower = /[a-z]/.test(p);
                        const hasUpper = /[A-Z]/.test(p);
                        const hasDigit = /[0-9]/.test(p);
                        const hasSpecial = /[^a-zA-Z0-9]/.test(p);
                        const variety = [hasLower, hasUpper, hasDigit, hasSpecial].filter(Boolean).length;
                        let strength: 1 | 2 | 3 = 1;
                        if (meetsMin && p.length >= 12 && variety >= 3) strength = 3;
                        else if (meetsMin && p.length >= 8 && variety >= 2) strength = 2;
                        const labels = ["", "Weak", "Medium", "Strong"];
                        const colors = ["", "#f97316", "#eab308", "#22c55e"];
                        const color = colors[strength];
                        return (
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingLeft: 2, paddingRight: 2 }}>
                            <span style={{ fontSize: 12, color: meetsMin ? "#22c55e" : "#ef4444" }}>
                              {meetsMin ? "✓" : "✗"} At least 6 characters
                            </span>
                            {meetsMin && (
                              <div style={{ display: "flex", gap: 3, alignItems: "center" }}>
                                <div style={{ display: "flex", gap: 3 }}>
                                  {[1, 2, 3].map((i) => (
                                    <div key={i} style={{
                                      width: 28, height: 3, borderRadius: 2,
                                      background: i <= strength ? color : "rgba(255,255,255,0.1)",
                                      transition: "background 0.2s",
                                    }} />
                                  ))}
                                </div>
                                <span style={{ fontSize: 12, color, width: 44, display: "inline-block", paddingLeft: 6 }}>{labels[strength]}</span>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                    {/* Confirm password field */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <div style={{ position: "relative" }}>
                        <input
                          type={showSignupConfirmPassword ? "text" : "password"}
                          placeholder="Confirm password"
                          value={signupConfirmPassword}
                          onChange={(e) => setSignupConfirmPassword(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleSendCode()}
                          style={{
                            width: "100%", height: isMobile ? 34 : 38, borderRadius: 8, padding: "0 38px 0 10px",
                            border: signupConfirmPassword.length > 0 ? (signupConfirmPassword === signupPassword ? "1px solid #22c55e" : "1px solid #ef4444") : "1px solid rgba(255,255,255,0.2)",
                            background: "#0c0d11", color: "#fff", fontSize: 16, boxSizing: "border-box",
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignupConfirmPassword(v => !v)}
                          style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", padding: 0, color: "rgba(255,255,255,0.35)", display: "flex", alignItems: "center" }}
                        >
                          {showSignupConfirmPassword ? (
                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                          ) : (
                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                          )}
                        </button>
                        {signupConfirmPassword.length > 0 && signupConfirmPassword !== signupPassword && (
                          <span style={{ position: "absolute", right: 36, top: "50%", transform: "translateY(-50%)", color: "#ef4444", fontSize: 16, fontWeight: 700 }}>✗</span>
                        )}
                      </div>
                      {signupConfirmPassword.length > 0 && signupConfirmPassword === signupPassword && (
                        <span style={{ fontSize: 12, color: "#22c55e", paddingLeft: 2 }}>✓ Passwords match</span>
                      )}
                      {signupConfirmPassword.length > 0 && signupConfirmPassword !== signupPassword && (
                        <span style={{ fontSize: 12, color: "#ef4444", paddingLeft: 2 }}>Passwords do not match</span>
                      )}
                    </div>
                    <button
                      onClick={handleSendCode}
                      disabled={signupLoading}
                      style={{
                        height: isMobile ? 36 : 40, borderRadius: 8, border: "none",
                        background: signupLoading ? "rgba(55,65,81,0.8)" : "#e63946",
                        color: "#fff", fontSize: isMobile ? 14 : 15, fontWeight: 600,
                        cursor: signupLoading ? "not-allowed" : "pointer",
                      }}
                    >
                      {signupLoading ? "Sending…" : "Sign Up"}
                    </button>
                  </>
                )}
                {signupError && (
                  <div style={{ color: "#ff6565", fontSize: 13, textAlign: "center", paddingTop: 4 }}>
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
                  minHeight: isMobile ? 180 : 260,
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

      {/* Mobile search overlay */}
      {showMobileSearch && (
        <div
          style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 5000, background: "#030712" }}
          onClick={(e) => { if (e.target === e.currentTarget) { setShowMobileSearch(false); setMobileSearchText(""); setMobileSearchResults([]); } }}
        >
          {/* Search bar row */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
            <div style={{ flex: 1, position: "relative" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}>
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                ref={mobileSearchRef}
                type="text"
                placeholder="Search a title…"
                value={mobileSearchText}
                onChange={async (e) => {
                  const val = e.target.value;
                  setMobileSearchText(val);
                  if (val.length < 2) { setMobileSearchResults([]); return; }
                  const res = await fetch(`https://api.themoviedb.org/3/search/multi?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}&query=${encodeURIComponent(val)}`);
                  const data = await res.json();
                  const arr: SearchItem[] = (data.results || [])
                    .filter((r: any) => r.poster_path)
                    .sort((a: any, b: any) => (b.popularity || 0) - (a.popularity || 0))
                    .slice(0, 20)
                    .map((r: any) => ({ id: r.id, title: r.title || r.name || "", img: "https://image.tmdb.org/t/p/w92" + r.poster_path, type: r.media_type }));
                  setMobileSearchResults(arr);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && mobileSearchText.trim()) {
                    setShowMobileSearch(false);
                    router.push(`/search?q=${encodeURIComponent(mobileSearchText.trim())}`);
                    setMobileSearchText(""); setMobileSearchResults([]);
                  }
                }}
                style={{ width: "100%", height: 40, borderRadius: 10, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.06)", color: "#F9FAFB", fontSize: 16, padding: "0 12px 0 36px", outline: "none", boxSizing: "border-box" }}
              />
            </div>
            <button
              onClick={() => { setShowMobileSearch(false); setMobileSearchText(""); setMobileSearchResults([]); }}
              style={{ background: "none", border: "none", color: "rgba(255,255,255,0.5)", fontSize: 14, cursor: "pointer", padding: "4px 2px", whiteSpace: "nowrap" }}
            >Cancel</button>
          </div>

          {/* Results list */}
          <div style={{ overflowY: "auto", height: "calc(100vh - 62px)" }}>
            {mobileSearchResults.length === 0 && mobileSearchText.length >= 2 && (
              <div style={{ padding: "20px 16px", opacity: 0.4, fontSize: 14 }}>No results</div>
            )}
            {mobileSearchResults.map((r) => (
              <div
                key={`${r.type}-${r.id}`}
                onClick={() => { setShowMobileSearch(false); setMobileSearchText(""); setMobileSearchResults([]); router.push(`/title/${r.type}/${r.id}`); }}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)", cursor: "pointer" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              >
                <div style={{ width: 36, height: 54, borderRadius: 6, overflow: "hidden", background: "#15171c", flexShrink: 0 }}>
                  <img src={r.img} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.title}</div>
                  <div style={{ fontSize: 11, opacity: 0.4, marginTop: 2 }}>{r.type === "movie" ? "Movie" : "TV Series"}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showLogin && (
        <div
          onMouseDown={() => {
            setShowLogin(false);
            setLoginError("");
            setLoginEmail("");
            setLoginPassword("");
            setShowLoginPassword(false);
            setLoginSuccess(false);
          }}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            justifyContent: isMobile ? "flex-start" : "center",
            alignItems: "center",
            zIndex: 9999,
            padding: isMobile ? "12px 12px 12px 16px" : 12,
          }}
        >
          <div
            style={{
              position: "relative",
              width: isMobile ? "min(360px, 88vw)" : "min(380px, 96vw)",
              background: "#111216",
              borderRadius: 12,
              padding: isMobile ? "18px 16px" : "26px 22px",
              display: "flex",
              flexDirection: "column",
              gap: isMobile ? 10 : 14,
              border: "1px solid rgba(255,255,255,0.12)",
            }}
            onMouseDown={(e) => e.stopPropagation()}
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

            {!loginSuccess ? (
              <>
                {showForgot ? (
                  <>
                    <div style={{ fontSize: isMobile ? 17 : 20, fontWeight: 600 }}>Forgot Password</div>
                    {forgotStatus === "sent" ? (
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: "12px 0" }}>
                        <div style={{ width: 44, height: 44, borderRadius: "50%", background: "rgba(74,222,128,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 600, color: "#F9FAFB" }}>Check your inbox</div>
                        <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", textAlign: "center", lineHeight: 1.6 }}>
                          If that email exists, a reset link has been sent.
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ fontSize: 13, opacity: 0.6 }}>Enter your email and we&apos;ll send you a reset link.</div>
                        <input
                          type="email"
                          placeholder="Email"
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleForgot()}
                          style={{
                            height: isMobile ? 34 : 38,
                            borderRadius: 8,
                            padding: "0 10px",
                            border: "1px solid rgba(255,255,255,0.2)",
                            background: "#0c0d11",
                            color: "#fff",
                            fontSize: 16,
                          }}
                        />
                        {forgotError && (
                          <div style={{ color: "#ff6565", fontSize: 13, textAlign: "center" }}>{forgotError}</div>
                        )}
                        <button
                          onClick={handleForgot}
                          disabled={forgotStatus === "loading"}
                          style={{
                            height: isMobile ? 36 : 40,
                            borderRadius: 8,
                            border: "none",
                            background: "#e63946",
                            color: "#fff",
                            fontSize: isMobile ? 14 : 15,
                            fontWeight: 600,
                            cursor: forgotStatus === "loading" ? "not-allowed" : "pointer",
                            opacity: forgotStatus === "loading" ? 0.7 : 1,
                          }}
                        >
                          {forgotStatus === "loading" ? "Sending..." : "Send Reset Link"}
                        </button>
                      </>
                    )}
                    <div
                      onClick={() => { setShowForgot(false); setForgotEmail(""); setForgotStatus("idle"); setForgotError(""); }}
                      style={{ marginTop: 4, fontSize: 13, opacity: 0.6, cursor: "pointer", textAlign: "center", transition: "opacity 150ms" }}
                      onMouseEnter={(e) => (e.currentTarget.style.opacity = "1")}
                      onMouseLeave={(e) => (e.currentTarget.style.opacity = "0.6")}
                    >
                      Back to login
                    </div>
                  </>
                ) : (
                <>
                <div style={{ fontSize: isMobile ? 17 : 20, fontWeight: 600 }}>Log in</div>

                <input
                  placeholder="Email or username"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                  style={{
                    height: isMobile ? 34 : 38,
                    borderRadius: 8,
                    padding: "0 10px",
                    border: "1px solid rgba(255,255,255,0.2)",
                    background: "#0c0d11",
                    color: "#fff",
                  }}
                />

                <div style={{ position: "relative" }}>
                  <input
                    type={showLoginPassword ? "text" : "password"}
                    placeholder="Password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                    style={{
                      width: "100%", height: isMobile ? 34 : 38,
                      borderRadius: 8,
                      padding: "0 38px 0 10px",
                      border: "1px solid rgba(255,255,255,0.2)",
                      background: "#0c0d11",
                      color: "#fff",
                      fontSize: 16,
                      boxSizing: "border-box",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(v => !v)}
                    style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", padding: 0, color: "rgba(255,255,255,0.35)", display: "flex", alignItems: "center" }}
                  >
                    {showLoginPassword ? (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                    ) : (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    )}
                  </button>
                </div>

                <button
                  onClick={handleLogin}
                  style={{
                    height: isMobile ? 36 : 40,
                    borderRadius: 8,
                    border: "none",
                    background: "#e63946",
                    color: "#fff",
                    fontSize: isMobile ? 14 : 15,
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
                  onClick={() => { setShowForgot(true); setForgotEmail(""); setForgotStatus("idle"); setForgotError(""); }}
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
                )}
              </>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: isMobile ? 180 : 260,
                  gap: 16,
                }}
              >
                <div style={{ width: 52, height: 52, borderRadius: "50%", background: "rgba(74,222,128,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                  <span style={{ fontSize: 18, fontWeight: 600, color: "#F9FAFB" }}>Welcome back, {loggedUserName}!</span>
                  <span style={{ fontSize: 13, color: "rgba(255,255,255,0.4)" }}>You're being redirected…</span>
                </div>
                <div style={{
                  width: 24,
                  height: 24,
                  borderRadius: "50%",
                  border: "2.5px solid rgba(255,255,255,0.1)",
                  borderTopColor: "#4ade80",
                  animation: "spin 0.8s linear infinite",
                }} />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
