"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/app/AuthContext";

const AVATAR_SIZE = 96;
const CROP_SIZE = 260; // used only in crop modal preview

type ProfileUser = {
  username: string;
  avatarUrl?: string | null;
  bio?: string | null;
  createdAt: string;
  commentCount: number;
  likeCount: number;
};

type FavoriteTitle = {
  id: number;
  tmdbId: number;
  mediaType: string;
  title: string;
  posterPath: string | null;
};

type TmdbSearchResult = {
  id: number;
  media_type: string;
  title?: string;
  name?: string;
  poster_path?: string | null;
};

function clampCrop(x: number, y: number, scale: number, aspectRatio: number = 1) {
  const minX = CROP_SIZE * (1 - scale);
  const minY = CROP_SIZE * (1 - scale * aspectRatio);
  return {
    x: Math.min(0, Math.max(minX, x)),
    y: Math.min(0, Math.max(minY, y)),
  };
}

export default function UserProfilePage() {
  const params = useParams();
  const router = useRouter();
  const { user: authUser, loading: authLoading } = useAuth();
  const username = decodeURIComponent((params.username as string) || "");

  const isOwn = !authLoading && authUser?.username?.toLowerCase() === username.toLowerCase();

  // Profile data
  const [user, setUser] = useState<ProfileUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [avatarHovered, setAvatarHovered] = useState(false);

  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  // Lightbox (others' profiles)
  const [avatarOpen, setAvatarOpen] = useState(false);

  // Avatar editing (own profile)
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [showPhotoOptions, setShowPhotoOptions] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [showCropModal, setShowCropModal] = useState(false);
  const [cropScale, setCropScale] = useState(1.2);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [isPanning, setIsPanning] = useState(false);
  const [cropSaved, setCropSaved] = useState(false);
  const [cropSaving, setCropSaving] = useState(false);
  const [cropSaveError, setCropSaveError] = useState<string | null>(null);
  const [imageAspectRatio, setImageAspectRatio] = useState(1);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Refs so handleCropSave always reads latest values after async await
  const cropXRef = useRef(0);
  const cropYRef = useRef(0);
  const cropScaleRef = useRef(1.2);
  const imageAspectRatioRef = useRef(1);
  const panStartRef = useRef<{ x: number; y: number } | null>(null);
  // Stores the loaded Image element from handleNewAvatarSelected — reused in handleCropSave
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  // Ref for avatarPreview so the fallback load always has the current blob URL
  const avatarPreviewRef = useRef<string | null>(null);

  // User search
  const [userQuery, setUserQuery] = useState("");
  const [userResults, setUserResults] = useState<{ username: string; avatarUrl: string | null }[]>([]);
  const [userSearching, setUserSearching] = useState(false);
  const userSearchRef = useRef<HTMLDivElement | null>(null);
  const [showMobileUserSearch, setShowMobileUserSearch] = useState(false);
  const mobileUserSearchInputRef = useRef<HTMLInputElement | null>(null);

  // Bio
  const [bioEditing, setBioEditing] = useState(false);
  const [bioValue, setBioValue] = useState("");
  const [bioSaving, setBioSaving] = useState(false);
  const bioInputRef = useRef<HTMLTextAreaElement | null>(null);

  // Favorites
  const [favorites, setFavorites] = useState<FavoriteTitle[]>([]);
  const [showFavSearch, setShowFavSearch] = useState(false);
  const [favQuery, setFavQuery] = useState("");
  const [favResults, setFavResults] = useState<TmdbSearchResult[]>([]);
  const [favSearching, setFavSearching] = useState(false);
  const favSearchRef = useRef<HTMLDivElement | null>(null);
  const favInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    function check() { setIsMobile(window.innerWidth <= 900); }
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    if (!username) return;

    const c = (CROP_SIZE - CROP_SIZE * 1.2) / 2;
    setCropX(c);
    setCropY(c);

    fetch(`/api/user/${encodeURIComponent(username)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.ok) {
          setUser(data.user);
          setBioValue(data.user.bio ?? "");
        } else setNotFound(true);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));

    fetch(`/api/user/${encodeURIComponent(username)}/favorites`)
      .then((r) => r.json())
      .then((data) => { if (data.ok) setFavorites(data.favorites); })
      .catch(() => {});
  }, [username]);

  // Sync avatarPreview with user.avatarUrl
  useEffect(() => {
    if (user?.avatarUrl) setAvatarPreview(user.avatarUrl);
  }, [user?.avatarUrl]);

  // Keep refs in sync with state
  cropXRef.current = cropX;
  cropYRef.current = cropY;
  cropScaleRef.current = cropScale;
  imageAspectRatioRef.current = imageAspectRatio;
  avatarPreviewRef.current = avatarPreview;

  // Close fav search on outside click
  useEffect(() => {
    if (!showFavSearch) return;
    function handleClick(e: MouseEvent) {
      if (favSearchRef.current && !favSearchRef.current.contains(e.target as Node)) {
        setShowFavSearch(false);
        setFavQuery("");
        setFavResults([]);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showFavSearch]);

  // TMDB search debounce
  useEffect(() => {
    if (!favQuery.trim()) { setFavResults([]); return; }
    const key = process.env.NEXT_PUBLIC_TMDB_API_KEY;
    const timer = setTimeout(() => {
      setFavSearching(true);
      fetch(`https://api.themoviedb.org/3/search/multi?api_key=${key}&query=${encodeURIComponent(favQuery)}&page=1`)
        .then((r) => r.json())
        .then((d) => {
          const filtered = (d.results || []).filter(
            (r: TmdbSearchResult) => (r.media_type === "movie" || r.media_type === "tv") && (r.title || r.name)
          ).slice(0, 6);
          setFavResults(filtered);
        })
        .catch(() => {})
        .finally(() => setFavSearching(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [favQuery]);

  // User search debounce
  useEffect(() => {
    if (!userQuery.trim()) { setUserResults([]); return; }
    const timer = setTimeout(() => {
      setUserSearching(true);
      fetch(`/api/search-users?q=${encodeURIComponent(userQuery.trim())}`)
        .then((r) => r.json())
        .then((d) => { if (d.ok) setUserResults(d.users); })
        .catch(() => {})
        .finally(() => setUserSearching(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [userQuery]);

  // Close user search on outside click
  useEffect(() => {
    if (!userQuery) return;
    function handleClick(e: MouseEvent) {
      if (userSearchRef.current && !userSearchRef.current.contains(e.target as Node)) {
        setUserQuery("");
        setUserResults([]);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [userQuery]);

  const avatarSrc = avatarPreview || user?.avatarUrl || "/default_pp.svg";
  const memberSince = user
    ? new Date(user.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" })
    : "";

  // Avatar edit handlers
  const openAvatarAction = () => {
    if (!isOwn) { setAvatarOpen(true); return; }
    if (avatarPreview || user?.avatarUrl) setShowPhotoOptions(true);
    else setShowAvatarModal(true);
  };

  async function handleRemovePhoto() {
    setShowPhotoOptions(false);
    await fetch("/api/profile/avatar", { method: "DELETE", credentials: "include" });
    setAvatarPreview(null);
    setUser((p) => p ? { ...p, avatarUrl: null } : p);
    window.dispatchEvent(new CustomEvent("afterwatch_avatar_changed", { detail: { avatarUrl: null } }));
  }

  const handleNewAvatarSelected = async (file: File | undefined | null) => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    // Önce image'i yükle, aspect ratio'yu öğren — sonra modalı aç
    const img = new window.Image();
    await new Promise<void>((resolve) => { img.onload = () => resolve(); img.src = objectUrl; });
    cropImgRef.current = img; // store for reuse in handleCropSave — avoid reloading
    const ar = img.naturalHeight / img.naturalWidth;
    const initScale = Math.max(1.2, 1 / ar);
    setAvatarFile(file);
    setAvatarPreview(objectUrl);
    setImageAspectRatio(ar);
    setCropScale(initScale);
    setCropX((CROP_SIZE - CROP_SIZE * initScale) / 2);
    setCropY((CROP_SIZE - CROP_SIZE * initScale * ar) / 2);
    setShowAvatarModal(false);
    setShowCropModal(true);
    setCropSaved(false);
    setCropSaveError(null);
  };

  const handleCropMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    panStartRef.current = { x: e.clientX, y: e.clientY };
    setIsPanning(true);

    const onMove = (ev: MouseEvent) => {
      if (!panStartRef.current) return;
      ev.preventDefault();
      const dx = ev.clientX - panStartRef.current.x;
      const dy = ev.clientY - panStartRef.current.y;
      setCropX((p) => clampCrop(p + dx, cropYRef.current, cropScaleRef.current, imageAspectRatioRef.current).x);
      setCropY((p) => clampCrop(cropXRef.current, p + dy, cropScaleRef.current, imageAspectRatioRef.current).y);
      panStartRef.current = { x: ev.clientX, y: ev.clientY };
    };
    const onUp = () => {
      panStartRef.current = null;
      setIsPanning(false);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  };

  async function handleCropSave() {
    if (!avatarFile) return;
    setCropSaving(true);
    setCropSaveError(null);

    try {
      // Use already-loaded image from ref; fall back to reloading from blob URL
      let img = cropImgRef.current;
      if (!img || !img.complete || !img.naturalWidth) {
        const src = avatarPreviewRef.current;
        if (!src) throw new Error("No image source available");
        img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const i = new window.Image();
          i.onload = () => resolve(i);
          i.onerror = () => reject(new Error("Image failed to load"));
          i.src = src;
        });
      }

      if (!img.naturalWidth || !img.naturalHeight) {
        throw new Error(`Image has no dimensions: ${img.naturalWidth}x${img.naturalHeight}`);
      }

      const OUTPUT = 400;
      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT;
      canvas.height = OUTPUT;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      ctx.fillStyle = "#111827";
      ctx.fillRect(0, 0, OUTPUT, OUTPUT);

      const cx = cropXRef.current;
      const cy = cropYRef.current;
      const cs = cropScaleRef.current;
      const displayedWidth = CROP_SIZE * cs;
      const displayScale = displayedWidth / img.naturalWidth;
      const srcX = Math.max(0, (-cx) / displayScale);
      const srcY = Math.max(0, (-cy) / displayScale);
      const srcW = Math.min(CROP_SIZE / displayScale, img.naturalWidth - srcX);
      const srcH = Math.min(CROP_SIZE / displayScale, img.naturalHeight - srcY);

      if (!isFinite(srcW) || !isFinite(srcH) || srcW <= 0 || srcH <= 0) {
        throw new Error(`Invalid crop region: ${srcW}x${srcH} @ (${srcX},${srcY})`);
      }

      ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, OUTPUT, OUTPUT);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92)
      );
      if (!blob) throw new Error("Failed to create image");

      const formData = new FormData();
      formData.append("file", blob, "avatar.jpg");
      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const data = await res.json();
      if (data.ok && data.avatarUrl) {
        setAvatarPreview(data.avatarUrl);
        setUser((p) => p ? { ...p, avatarUrl: data.avatarUrl } : p);
        setShowCropModal(false);
        setAvatarFile(null);
        cropImgRef.current = null;
        window.dispatchEvent(new CustomEvent("afterwatch_avatar_changed", { detail: { avatarUrl: data.avatarUrl } }));
      } else {
        throw new Error(data.error || "Upload failed");
      }
    } catch (err) {
      setCropSaveError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setCropSaving(false);
      setCropSaved(false);
    }
  }

  // Bio handlers
  async function handleBioSave() {
    setBioSaving(true);
    const res = await fetch("/api/profile/bio", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ bio: bioValue }),
    });
    const data = await res.json();
    if (data.ok) {
      setUser((p) => p ? { ...p, bio: data.bio } : p);
      setBioEditing(false);
    }
    setBioSaving(false);
  }

  // Favorites handlers
  const addFavorite = useCallback(async (item: TmdbSearchResult) => {
    const title = item.title || item.name || "";
    const res = await fetch("/api/profile/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ tmdbId: item.id, mediaType: item.media_type, title, posterPath: item.poster_path ?? null }),
    });
    const data = await res.json();
    if (data.ok) {
      setFavorites((prev) => [...prev, data.favorite]);
      setShowFavSearch(false); setFavQuery(""); setFavResults([]);
    }
  }, []);

  const removeFavorite = useCallback(async (tmdbId: number, mediaType: string) => {
    await fetch("/api/profile/favorites", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ tmdbId, mediaType }),
    });
    setFavorites((prev) => prev.filter((f) => !(f.tmdbId === tmdbId && f.mediaType === mediaType)));
  }, []);

  return (
    <div
      style={{
        minHeight: `calc(100vh - ${isMobile ? 56 : 70}px)`,
        background: "radial-gradient(circle at top, #050816 0, #020309 45%, #010107 100%)",
        color: "#E5E7EB",
        fontFamily: "Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        display: "flex",
        justifyContent: "center",
        padding: isMobile ? "24px 16px 40px" : "48px 20px 60px",
        boxSizing: "border-box",
        overflowX: "hidden",
      }}
    >
      <style>{`
        .profile-avatar-wrap:hover .avatar-change-hint { opacity: 1; }
        .avatar-change-hint { transition: opacity 140ms ease-out; }
        .crop-zoom-range { -webkit-appearance: none; appearance: none; width: 100%; height: 6px; border-radius: 999px; background: rgba(31,41,55,0.9); outline: none; }
        .crop-zoom-range::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; border-radius: 50%; background: #60a5fa; border: 2px solid #0b1220; cursor: pointer; }
        .crop-grid::before, .crop-grid::after { content: ""; position: absolute; inset: 0; border-radius: 999px; pointer-events: none; }
        .crop-grid::before { background-image: linear-gradient(to right, rgba(248,250,252,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(248,250,252,0.2) 1px, transparent 1px); background-size: 33.33% 33.33%; }
        .crop-grid::after { box-shadow: inset 0 0 0 1px rgba(249,250,251,0.8); }
      `}</style>

      <div style={{ width: "100%", maxWidth: 640 }}>

        {/* User search */}
        {isMobile ? (
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 14 }}>
            {showMobileUserSearch ? (
              <div ref={userSearchRef} style={{ position: "relative", width: 200 }}>
                <svg
                  width="14" height="14" viewBox="0 0 24 24" fill="none"
                  stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                  style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}
                >
                  <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  ref={mobileUserSearchInputRef}
                  type="text"
                  placeholder="Search profiles…"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  onBlur={() => {
                    if (!userQuery) { setShowMobileUserSearch(false); setUserResults([]); }
                  }}
                  style={{
                    width: "100%", boxSizing: "border-box",
                    height: 32, background: "#101114",
                    border: "1px solid rgba(255,255,255,0.15)",
                    borderRadius: 10, padding: "0 12px 0 32px",
                    color: "#f3f4f6", fontSize: 13, outline: "none",
                  }}
                />
                {userSearching && (
                  <div style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", opacity: 0.4, fontSize: 12 }}>…</div>
                )}
                {userResults.length > 0 && (
                  <div style={{
                    position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0,
                    background: "rgba(10,12,18,0.97)", border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 10, overflow: "hidden", zIndex: 200,
                  }}>
                    {userResults.map((u) => (
                      <Link
                        key={u.username}
                        href={`/user/${u.username}`}
                        onMouseDown={() => { setUserQuery(""); setUserResults([]); setShowMobileUserSearch(false); }}
                        style={{
                          display: "flex", alignItems: "center", gap: 10,
                          padding: "9px 12px", cursor: "pointer",
                          borderBottom: "1px solid rgba(255,255,255,0.05)",
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.06)")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      >
                        <div style={{
                          width: 28, height: 28, borderRadius: "50%", flexShrink: 0,
                          background: "rgba(255,255,255,0.1)",
                          backgroundImage: u.avatarUrl ? `url(${u.avatarUrl})` : undefined,
                          backgroundSize: "cover", backgroundPosition: "center",
                        }} />
                        <span style={{ fontSize: 13, fontWeight: 500 }}>{u.username}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={() => { setShowMobileUserSearch(true); setTimeout(() => mobileUserSearchInputRef.current?.focus(), 50); }}
                style={{
                  background: "none", border: "none", cursor: "pointer",
                  padding: 6, color: "rgba(255,255,255,0.5)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
            )}
          </div>
        ) : (
          <div ref={userSearchRef} style={{ position: "fixed", top: 84, right: 928, width: 154, zIndex: 100 }}>
            <div style={{ position: "relative" }}>
              <svg
                width="15" height="15" viewBox="0 0 24 24" fill="none"
                stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}
              >
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                placeholder="Search users…"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                style={{
                  width: "100%", boxSizing: "border-box",
                  height: 36, background: "#101114",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 10, padding: "0 12px 0 34px",
                  color: "#f3f4f6", fontSize: 13, outline: "none",
                }}
              />
              {userSearching && (
                <div style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", opacity: 0.4, fontSize: 12 }}>…</div>
              )}
            </div>
            {userResults.length > 0 && (
              <div style={{
                position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0,
                background: "rgba(10,12,18,0.97)", border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 10, overflow: "hidden",
              }}>
                {userResults.map((u) => (
                  <Link
                    key={u.username}
                    href={`/user/${u.username}`}
                    onClick={() => { setUserQuery(""); setUserResults([]); }}
                    style={{
                      display: "flex", alignItems: "center", gap: 10,
                      padding: "9px 12px", cursor: "pointer",
                      borderBottom: "1px solid rgba(255,255,255,0.05)",
                      textDecoration: "none", color: "inherit",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.06)")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    <div style={{
                      width: 28, height: 28, borderRadius: "50%", flexShrink: 0,
                      background: "rgba(255,255,255,0.1)",
                      backgroundImage: u.avatarUrl ? `url(${u.avatarUrl})` : undefined,
                      backgroundSize: "cover", backgroundPosition: "center",
                    }} />
                    <span style={{ fontSize: 13, fontWeight: 500 }}>{u.username}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Back button */}
        {!isOwn && (
          <button
            onClick={() => router.back()}
            style={{
              background: "none", border: "none", color: "rgba(255,255,255,0.4)",
              fontSize: 13, cursor: "pointer", padding: "0 0 28px 0",
              display: "flex", alignItems: "center", gap: 6,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back
          </button>
        )}

        {loading && <div style={{ opacity: 0.5, fontSize: 14 }}>Loading…</div>}
        {notFound && !loading && <div style={{ opacity: 0.5, fontSize: 14 }}>User not found.</div>}

        {user && !loading && (
          <>
            {/* Header */}
            <div
              style={{
                display: "flex", alignItems: "center",
                gap: isMobile ? 16 : 24, paddingBottom: 28,
                flexDirection: isMobile ? "column" : "row",
                textAlign: isMobile ? "center" : "left",
                borderBottom: "1px solid rgba(255,255,255,0.07)",
                marginBottom: 28,
              }}
            >
              {/* Avatar */}
              <div
                onClick={openAvatarAction}
                onMouseEnter={() => isOwn && setAvatarHovered(true)}
                onMouseLeave={() => setAvatarHovered(false)}
                style={{ position: "relative", flexShrink: 0, cursor: "pointer" }}
              >
                <div
                  style={{
                    width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: "50%",
                    overflow: "hidden", border: "2px solid rgba(255,255,255,0.15)",
                    backgroundColor: "#111827",
                  }}
                >
                  <img src={avatarSrc} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} alt="" />
                </div>
                {isOwn && (
                  <div
                    style={{
                      position: "absolute", inset: 0, borderRadius: "50%",
                      background: "rgba(0,0,0,0.45)", display: "flex",
                      alignItems: "center", justifyContent: "center",
                      opacity: avatarHovered ? 1 : 0,
                      transition: "opacity 140ms ease-out",
                      color: "#fff", pointerEvents: "none",
                      ...(avatarPreview || user?.avatarUrl
                        ? { fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase" as const }
                        : { fontSize: 32, fontWeight: 300, lineHeight: 1 }),
                    }}
                  >
                    {avatarPreview || user?.avatarUrl ? "Change" : "+"}
                  </div>
                )}
              </div>

              {/* Info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", marginBottom: 4 }}>
                  {user.username}
                </div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.4)" }}>
                  Member since {memberSince}
                </div>
              </div>
            </div>

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 28 }}>
              {[
                { label: "Comments", value: user.commentCount },
                { label: "Likes received", value: user.likeCount },
              ].map((s) => (
                <div
                  key={s.label}
                  style={{
                    padding: isMobile ? "12px 14px" : "16px 20px", borderRadius: 14,
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.07)",
                    display: "flex", flexDirection: "column", gap: 6,
                  }}
                >
                  <span style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    {s.label}
                  </span>
                  <span style={{ fontSize: isMobile ? 22 : 28, fontWeight: 700, letterSpacing: "-0.03em" }}>
                    {s.value}
                  </span>
                </div>
              ))}
            </div>

            {/* Bio */}
            {(isOwn || user.bio) && (
              <div style={{ marginBottom: 28 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <span style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Bio</span>
                  {isOwn && !bioEditing && (
                    <button
                      onClick={() => { setBioEditing(true); setTimeout(() => bioInputRef.current?.focus(), 50); }}
                      style={{ background: "none", border: "none", cursor: "pointer", padding: 0, color: "rgba(255,255,255,0.3)", display: "flex", alignItems: "center" }}
                      title="Edit bio"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                  )}
                </div>

                {bioEditing ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <textarea
                      ref={bioInputRef}
                      value={bioValue}
                      onChange={(e) => setBioValue(e.target.value.slice(0, 160))}
                      placeholder="Write something about yourself…"
                      rows={3}
                      style={{
                        width: "100%", boxSizing: "border-box",
                        padding: "10px 12px", borderRadius: 10,
                        border: "1px solid rgba(255,255,255,0.15)",
                        background: "rgba(255,255,255,0.04)",
                        color: "#E5E7EB", fontSize: 14, outline: "none",
                        resize: "none", lineHeight: 1.55,
                        fontFamily: "inherit",
                      }}
                    />
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <button
                        onClick={handleBioSave}
                        disabled={bioSaving}
                        style={{
                          padding: "6px 18px", borderRadius: 999,
                          border: "1px solid rgba(129,140,248,0.7)",
                          background: "linear-gradient(135deg, rgba(79,70,229,0.85), rgba(59,130,246,0.85))",
                          color: "#F9FAFB", fontSize: 13, fontWeight: 600, cursor: bioSaving ? "default" : "pointer",
                          opacity: bioSaving ? 0.6 : 1,
                        }}
                      >
                        {bioSaving ? "Saving…" : "Save"}
                      </button>
                      <button
                        onClick={() => { setBioEditing(false); setBioValue(user.bio ?? ""); }}
                        style={{ padding: "6px 14px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "rgba(255,255,255,0.5)", fontSize: 13, cursor: "pointer" }}
                      >
                        Cancel
                      </button>
                      <span style={{ marginLeft: "auto", fontSize: 12, color: bioValue.length > 140 ? (bioValue.length === 160 ? "#f87171" : "#fbbf24") : "rgba(255,255,255,0.3)" }}>
                        {bioValue.length}/160
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={isOwn ? () => { setBioEditing(true); setTimeout(() => bioInputRef.current?.focus(), 50); } : undefined}
                    style={{
                      fontSize: 14, color: user.bio ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.25)",
                      lineHeight: 1.6, cursor: isOwn ? "text" : "default",
                      minHeight: isOwn ? 24 : undefined,
                    }}
                  >
                    {user.bio || (isOwn ? "Add a bio…" : "")}
                  </div>
                )}
              </div>
            )}

            {/* Favorites */}
            {(isOwn || favorites.length > 0) && (
              <div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 12 }}>
                  Favorite Titles
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: showFavSearch ? 12 : 0 }}>
                  {favorites.map((fav) => (
                    <div
                      key={`${fav.tmdbId}-${fav.mediaType}`}
                      style={{
                        position: "relative",
                        display: "flex", alignItems: "center", height: 36,
                        borderRadius: 999, overflow: "hidden",
                        border: "1px solid rgba(255,255,255,0.12)",
                        flexShrink: 0,
                      }}
                    >
                      {fav.posterPath && (
                        <div style={{
                          position: "absolute", inset: -6,
                          backgroundImage: `url(https://image.tmdb.org/t/p/w185${fav.posterPath})`,
                          backgroundSize: "cover", backgroundPosition: "center top",
                          filter: "blur(10px)",
                          zIndex: 0,
                        }} />
                      )}
                      <div style={{ position: "absolute", inset: 0, background: fav.posterPath ? "rgba(0,0,0,0.52)" : "rgba(255,255,255,0.05)", zIndex: 1 }} />
                      <span style={{ position: "relative", zIndex: 2, padding: "0 10px 0 12px", fontSize: 13, fontWeight: 500, maxWidth: 180, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {fav.title}
                      </span>
                      {isOwn && (
                        <button
                          onClick={() => removeFavorite(fav.tmdbId, fav.mediaType)}
                          style={{ position: "relative", zIndex: 2, background: "none", border: "none", color: "rgba(255,255,255,0.5)", cursor: "pointer", padding: "0 10px 0 0", fontSize: 15, lineHeight: 1, flexShrink: 0 }}
                        >×</button>
                      )}
                    </div>
                  ))}
                  {isOwn && favorites.length < 8 && !showFavSearch && (
                    <button
                      onClick={() => { setShowFavSearch(true); setTimeout(() => favInputRef.current?.focus(), 50); }}
                      style={{
                        height: 36, padding: "0 14px", borderRadius: 999,
                        border: "1px dashed rgba(255,255,255,0.18)",
                        background: "transparent", color: "rgba(255,255,255,0.4)",
                        fontSize: 13, fontWeight: 500, cursor: "pointer",
                        display: "flex", alignItems: "center", gap: 6,
                      }}
                    >
                      <span style={{ fontSize: 16, lineHeight: 1 }}>+</span> Add
                    </button>
                  )}
                </div>

                {isOwn && showFavSearch && (
                  <div ref={favSearchRef} style={{ position: "relative", maxWidth: 320 }}>
                    <input
                      ref={favInputRef}
                      value={favQuery}
                      onChange={(e) => setFavQuery(e.target.value)}
                      placeholder="Search movie or series…"
                      style={{
                        width: "100%", boxSizing: "border-box",
                        padding: "8px 12px", borderRadius: 10,
                        border: "1px solid rgba(255,255,255,0.15)",
                        background: "rgba(255,255,255,0.05)",
                        color: "#E5E7EB", fontSize: 13, outline: "none",
                      }}
                    />
                    {(favResults.length > 0 || favSearching) && (
                      <div style={{
                        position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0,
                        background: "rgba(10,12,22,0.98)",
                        border: "1px solid rgba(255,255,255,0.1)",
                        borderRadius: 12, overflow: "hidden", zIndex: 20,
                        boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
                      }}>
                        {favSearching && (
                          <div style={{ padding: "10px 14px", fontSize: 13, color: "rgba(255,255,255,0.35)" }}>Searching…</div>
                        )}
                        {favResults.map((r) => {
                          const alreadyAdded = favorites.some((f) => f.tmdbId === r.id && f.mediaType === r.media_type);
                          return (
                            <button
                              key={`${r.id}-${r.media_type}`}
                              disabled={alreadyAdded}
                              onClick={() => addFavorite(r)}
                              style={{
                                display: "flex", alignItems: "center", gap: 10,
                                width: "100%", padding: "8px 12px",
                                background: "transparent", border: "none",
                                color: alreadyAdded ? "rgba(255,255,255,0.3)" : "#E5E7EB",
                                fontSize: 13, cursor: alreadyAdded ? "default" : "pointer",
                                textAlign: "left",
                              }}
                            >
                              {r.poster_path ? (
                                <img src={`https://image.tmdb.org/t/p/w92${r.poster_path}`} alt="" style={{ width: 22, height: 30, objectFit: "cover", borderRadius: 3, flexShrink: 0 }} />
                              ) : (
                                <div style={{ width: 22, height: 30, background: "rgba(255,255,255,0.08)", borderRadius: 3, flexShrink: 0 }} />
                              )}
                              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {r.title || r.name}
                              </span>
                              <span style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", marginLeft: "auto", flexShrink: 0 }}>
                                {r.media_type === "movie" ? "Movie" : "TV"}
                              </span>
                              {alreadyAdded && <span style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", flexShrink: 0 }}>Added</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* File input (own profile) */}
      <input
        ref={fileInputRef} type="file" accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => { handleNewAvatarSelected(e.target.files?.[0]); e.target.value = ""; }}
      />

      {/* Avatar lightbox (others' profiles) */}
      {!isOwn && avatarOpen && (
        <div
          onClick={() => setAvatarOpen(false)}
          style={{
            position: "fixed", inset: 0,
            background: "rgba(0,0,0,0.02)",
            backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)",
            display: "flex", alignItems: "center", justifyContent: "center",
            zIndex: 1000, cursor: "zoom-out",
          }}
        >
          <div style={{
            width: 280, height: 280, borderRadius: "50%", overflow: "hidden",
            border: "3px solid rgba(255,255,255,0.18)",
            backgroundColor: "#111827",
          }}>
            <img src={avatarSrc} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} alt="" />
          </div>
        </div>
      )}

      {/* Photo options modal (own profile) */}
      {isOwn && showPhotoOptions && (
        <div
          onMouseDown={() => setShowPhotoOptions(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}
        >
          <div
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              width: "90%", maxWidth: 360,
              background: "rgba(10,12,20,0.98)", borderRadius: 20, padding: "24px",
              border: "1px solid rgba(255,255,255,0.08)",
              boxShadow: "0 28px 80px rgba(0,0,0,0.9)",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 20,
            }}
          >
            <div style={{
              width: 200, height: 200, borderRadius: "50%", overflow: "hidden",
              border: "2px solid rgba(255,255,255,0.15)",
              backgroundColor: "#111827",
            }}>
              <img src={avatarSrc} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} alt="" />
            </div>
            <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 8 }}>
              {[
                { label: "Upload new photo", icon: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12", onClick: () => { setShowPhotoOptions(false); fileInputRef.current?.click(); }, color: "#E5E7EB" },
                { label: "Remove photo", icon: "M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2", onClick: handleRemovePhoto, color: "#f87171" },
              ].map((opt) => (
                <button key={opt.label} onClick={opt.onClick} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.03)", color: opt.color, fontSize: 14, fontWeight: 500, cursor: "pointer", textAlign: "left" }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={opt.icon} /></svg>
                  {opt.label}
                </button>
              ))}
            </div>
            <button onClick={() => setShowPhotoOptions(false)} style={{ fontSize: 13, color: "rgba(255,255,255,0.35)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Cancel</button>
          </div>
        </div>
      )}

      {/* Avatar upload modal (own profile) */}
      {isOwn && showAvatarModal && (
        <div
          onMouseDown={() => { setShowAvatarModal(false); setDragActive(false); }}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}
        >
          <div
            onMouseDown={(e) => e.stopPropagation()}
            style={{ width: "90%", maxWidth: 480, background: "rgba(10,12,20,0.98)", borderRadius: 20, padding: "24px", border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 28px 80px rgba(0,0,0,0.9)", display: "flex", flexDirection: "column", gap: 16 }}
          >
            <div style={{ fontSize: 16, fontWeight: 600 }}>Change profile photo</div>
            <div
              onDrop={(e) => { e.preventDefault(); setDragActive(false); handleNewAvatarSelected(e.dataTransfer.files?.[0]); }}
              onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
              onClick={() => fileInputRef.current?.click()}
              style={{ padding: "48px 16px", borderRadius: 12, border: dragActive ? "1px solid rgba(59,130,246,0.9)" : "1px dashed rgba(255,255,255,0.12)", background: dragActive ? "rgba(59,130,246,0.05)" : "rgba(255,255,255,0.02)", textAlign: "center", cursor: "pointer" }}
            >
              <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 6 }}>Drag & drop or click to upload</div>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>JPG, PNG or WEBP — min 400×400px recommended</div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button onClick={() => { setShowAvatarModal(false); setDragActive(false); }} style={{ padding: "6px 16px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "#E5E7EB", fontSize: 13, cursor: "pointer" }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Crop modal (own profile) */}
      {isOwn && showCropModal && (
        <div onMouseDown={() => { setShowCropModal(false); setIsPanning(false); panStartRef.current = null; setCropSaved(false); }} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60 }}>
          <div
            onMouseDown={(e) => e.stopPropagation()}
            style={{ width: "92%", maxWidth: 580, background: "rgba(7,9,18,0.98)", borderRadius: 20, padding: isMobile ? "16px" : "22px", border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 28px 80px rgba(0,0,0,0.95)", display: "flex", flexDirection: "column", gap: 16, position: "relative" }}
          >
            <div style={{ fontSize: 16, fontWeight: 600 }}>Adjust profile photo</div>
            <button onClick={() => { setShowCropModal(false); setIsPanning(false); panStartRef.current = null; setCropSaved(false); }} style={{ position: "absolute", top: 12, right: 14, width: 28, height: 28, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.12)", background: "rgba(15,23,42,0.95)", color: "#E5E7EB", fontSize: 16, cursor: "pointer" }}>×</button>
            <div style={{ display: "flex", flexDirection: isMobile ? "column" : "row", gap: isMobile ? 16 : 20, alignItems: "center", justifyContent: "center", flexWrap: "wrap" }}>
              <div
                onMouseDown={handleCropMouseDown}
                style={{ width: CROP_SIZE, height: CROP_SIZE, borderRadius: "50%", overflow: "hidden", position: "relative", background: "#020617", cursor: "grab" }}
              >
                <div className="crop-grid" style={{ position: "absolute", inset: 0, zIndex: 2 }} />
                <div style={{ position: "absolute", inset: 0, zIndex: 1, backgroundImage: `url(${avatarSrc})`, backgroundRepeat: "no-repeat", backgroundSize: `${cropScale * 100}% auto`, backgroundPosition: `${cropX}px ${cropY}px` }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 160, maxWidth: 220 }}>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.6)" }}>Zoom</div>
                <input
                  className="crop-zoom-range"
                  type="range" min={1} max={3} step={0.01} value={cropScale}
                  onChange={(e) => {
                    const ns = parseFloat(e.target.value);
                    const C = CROP_SIZE / 2;
                    const r = ns / cropScale;
                    const newX = C - (C - cropX) * r;
                    const newY = C - (C - cropY) * r;
                    const clamped = clampCrop(newX, newY, ns, imageAspectRatio);
                    setCropX(clamped.x); setCropY(clamped.y); setCropScale(ns);
                  }}
                />
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.35)", lineHeight: 1.5 }}>Drag to reposition, scroll to zoom.</div>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, marginTop: 4 }}>
              <button
                onClick={handleCropSave}
                disabled={cropSaving}
                style={{ padding: "10px 36px", borderRadius: 999, border: "1px solid rgba(129,140,248,0.8)", background: "linear-gradient(135deg, rgba(79,70,229,0.9), rgba(59,130,246,0.9))", color: "#F9FAFB", fontSize: 14, fontWeight: 600, cursor: cropSaving ? "default" : "pointer", opacity: cropSaving ? 0.6 : 1 }}
              >{cropSaving ? "Saving…" : "Save"}</button>
              {cropSaveError && (
                <div style={{ color: "#f87171", fontSize: 12, textAlign: "center", maxWidth: 260 }}>{cropSaveError}</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
