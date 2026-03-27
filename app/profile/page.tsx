// app/profile/page.tsx
"use client";

import React, { useEffect, useState, useRef } from "react";

type MeUser = {
  username: string;
  email?: string;
  avatarUrl?: string;
  joinedAt?: string;
  commentCount?: number;
  likeCount?: number;
};

const AVATAR_SIZE = 96;
const CROP_SIZE = 260;

export default function ProfilePage() {
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [user, setUser] = useState<MeUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [cropSaved, setCropSaved] = useState(false);

  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarScale, setAvatarScale] = useState(1.2);
  const [avatarOffsetX, setAvatarOffsetX] = useState(0);
  const [avatarOffsetY, setAvatarOffsetY] = useState(0);

  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [showPhotoOptions, setShowPhotoOptions] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [showCropModal, setShowCropModal] = useState(false);
  const [cropScale, setCropScale] = useState(1.2);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<{ x: number; y: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    async function fetchMe() {
      try {
        const res = await fetch("/api/me", { method: "GET", credentials: "include" });
        const data = await res.json();
        if (data.ok && data.user) {
          const u: MeUser = {
            username: data.user.username,
            email: data.user.email,
            avatarUrl: data.user.avatarUrl,
            joinedAt: data.user.createdAt,
            commentCount: data.user.commentCount,
            likeCount: data.user.likeCount,
          };
          setUser(u);
          if (u.avatarUrl) setAvatarPreview(u.avatarUrl);
          try {
            const stored = window.localStorage.getItem("afterwatch_avatarCrop_" + u.username);
            if (stored) {
              const c = JSON.parse(stored);
              setAvatarScale(c.scale ?? 1.2);
              setAvatarOffsetX(c.x ?? 0);
              setAvatarOffsetY(c.y ?? 0);
              setCropScale(c.scale ?? 1.2);
              setCropX(c.x ?? 0);
              setCropY(c.y ?? 0);
            } else {
              const centerOffset = (CROP_SIZE - CROP_SIZE * 1.2) / 2;
              setAvatarOffsetX(centerOffset);
              setAvatarOffsetY(centerOffset);
              setCropX(centerOffset);
              setCropY(centerOffset);
            }
          } catch {}
        } else {
          setUser(null);
        }
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    fetchMe();
  }, []);

  const avatarSrc = avatarPreview || user?.avatarUrl || "/default_pp.png";

  const joinedText = user?.joinedAt
    ? new Date(user.joinedAt).toLocaleDateString("en-US", { year: "numeric", month: "short" })
    : "—";

  const openAvatarModal = () => {
    if (user?.avatarUrl || avatarPreview) {
      setShowPhotoOptions(true);
    } else {
      setShowAvatarModal(true);
    }
  };
  const closeAvatarModal = () => { setShowAvatarModal(false); setDragActive(false); };

  async function handleRemovePhoto() {
    setShowPhotoOptions(false);
    await fetch("/api/profile/avatar", { method: "DELETE", credentials: "include" });
    setAvatarPreview(null);
    setUser((p) => p ? { ...p, avatarUrl: undefined } : p);
    if (user?.username) {
      try { window.localStorage.removeItem("afterwatch_avatarCrop_" + user.username); } catch {}
    }
    try { window.dispatchEvent(new Event("afterwatch_avatarCrop_changed")); } catch {}
  }

  const handleNewAvatarSelected = (file: File | undefined | null) => {
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    const centerOffset = (CROP_SIZE - CROP_SIZE * 1.2) / 2;
    setCropScale(1.2);
    setCropX(centerOffset);
    setCropY(centerOffset);
    closeAvatarModal();
    setShowCropModal(true);
    setCropSaved(false);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleNewAvatarSelected(e.target.files?.[0]);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    handleNewAvatarSelected(e.dataTransfer.files?.[0]);
  };

  const closeCropModal = () => { setShowCropModal(false); setIsPanning(false); setPanStart(null); setCropSaved(false); };

  function clampCrop(x: number, y: number, scale: number) {
    const min = CROP_SIZE * (1 - scale);
    return {
      x: Math.min(0, Math.max(min, x)),
      y: Math.min(0, Math.max(min, y)),
    };
  }

  const handleCropMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsPanning(true);
    setPanStart({ x: e.clientX, y: e.clientY });
  };

  const handleCropMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isPanning || !panStart) return;
    e.preventDefault();
    const dx = e.clientX - panStart.x;
    const dy = e.clientY - panStart.y;
    setCropX((p) => clampCrop(p + dx, cropY, cropScale).x);
    setCropY((p) => clampCrop(cropX, p + dy, cropScale).y);
    setPanStart({ x: e.clientX, y: e.clientY });
  };

  const handleCropMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsPanning(false);
    setPanStart(null);
  };

  async function handleCropSave() {
    const payload = { scale: cropScale, x: cropX, y: cropY };
    if (user?.username) {
      try { window.localStorage.setItem("afterwatch_avatarCrop_" + user.username, JSON.stringify(payload)); } catch {}
    }

    if (!avatarFile) {
      // Sadece crop ayarı değişti, yeni dosya yok
      setAvatarScale(cropScale);
      setAvatarOffsetX(cropX);
      setAvatarOffsetY(cropY);
      setCropSaved(true);
      try { window.dispatchEvent(new Event("afterwatch_avatarCrop_changed")); } catch {}
      return;
    }

    const formData = new FormData();
    formData.append("file", avatarFile);
    const res = await fetch("/api/profile/avatar", { method: "POST", body: formData });
    const data = await res.json();
    if (data.ok && data.avatarUrl) {
      setAvatarPreview(data.avatarUrl);
      setAvatarScale(cropScale);
      setAvatarOffsetX(cropX);
      setAvatarOffsetY(cropY);
      setUser((p) => p ? { ...p, avatarUrl: data.avatarUrl } : p);
      setCropSaved(true);
      try { window.dispatchEvent(new Event("afterwatch_avatarCrop_changed")); } catch {}
    }
  }

  return (
    <div
      style={{
        minHeight: "calc(100vh - 70px)",
        background: "radial-gradient(circle at top, #050816 0, #020309 45%, #010107 100%)",
        color: "#E5E7EB",
        fontFamily: "Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        display: "flex",
        justifyContent: "center",
        padding: "48px 20px 60px",
        boxSizing: "border-box",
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

        {loading && <div style={{ opacity: 0.5, fontSize: 14 }}>Loading…</div>}
        {!loading && !user && <div style={{ opacity: 0.5, fontSize: 14 }}>You are not logged in.</div>}

        {!loading && user && (
          <>
            {/* Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 24,
                paddingBottom: 28,
                borderBottom: "1px solid rgba(255,255,255,0.07)",
                marginBottom: 28,
              }}
            >
              {/* Avatar */}
              <div
                className="profile-avatar-wrap"
                onClick={openAvatarModal}
                style={{ position: "relative", flexShrink: 0, cursor: "pointer" }}
              >
                <div
                  style={{
                    width: AVATAR_SIZE,
                    height: AVATAR_SIZE,
                    borderRadius: "50%",
                    overflow: "hidden",
                    border: "2px solid rgba(255,255,255,0.15)",
                    background: "radial-gradient(circle at top, #111827, #020617)",
                    position: "relative",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      top: "50%",
                      left: "50%",
                      width: CROP_SIZE,
                      height: CROP_SIZE,
                      borderRadius: "50%",
                      overflow: "hidden",
                      transform: `translate(-50%, -50%) scale(${AVATAR_SIZE / CROP_SIZE})`,
                      transformOrigin: "center center",
                      backgroundImage: `url(${avatarSrc})`,
                      backgroundRepeat: "no-repeat",
                      backgroundSize: `${avatarScale * 100}% auto`,
                      backgroundPosition: `${avatarOffsetX}px ${avatarOffsetY}px`,
                    }}
                  />
                </div>
                <div
                  className="avatar-change-hint"
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: "50%",
                    background: "rgba(0,0,0,0.5)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: 0,
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: "0.05em",
                    textTransform: "uppercase",
                    color: "#fff",
                  }}
                >
                  Change
                </div>
              </div>

              {/* Name + handle + joined */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", marginBottom: 4 }}>
                  {user.username}
                </div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.4)", marginBottom: 12 }}>
                  Member since {joinedText}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    onClick={() => console.log("Edit profile")}
                    style={{
                      padding: "6px 16px",
                      borderRadius: 999,
                      border: "1px solid rgba(255,255,255,0.15)",
                      background: "rgba(255,255,255,0.06)",
                      color: "#E5E7EB",
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    Edit profile
                  </button>
                  <button
                    onClick={() => console.log("Change password")}
                    style={{
                      padding: "6px 16px",
                      borderRadius: 999,
                      border: "1px solid rgba(255,255,255,0.15)",
                      background: "rgba(255,255,255,0.06)",
                      color: "#E5E7EB",
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    Change password
                  </button>
                </div>
              </div>
            </div>

            {/* Stats */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
                marginBottom: 28,
              }}
            >
              {[
                { label: "Comments", value: user.commentCount ?? 0 },
                { label: "Likes received", value: user.likeCount ?? 0 },
              ].map((s) => (
                <div
                  key={s.label}
                  style={{
                    padding: "16px 20px",
                    borderRadius: 14,
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.07)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <span style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    {s.label}
                  </span>
                  <span style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.03em" }}>
                    {s.value}
                  </span>
                </div>
              ))}
            </div>

            {/* Account info */}
            <div
              style={{
                padding: "16px 20px",
                borderRadius: 14,
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.07)",
                display: "flex",
                flexDirection: "column",
                gap: 12,
                fontSize: 14,
              }}
            >
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>
                Account
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <span style={{ color: "rgba(255,255,255,0.45)" }}>Email</span>
                <span>{user.email || "—"}</span>
              </div>
            </div>
          </>
        )}
      </div>

      <input ref={fileInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleAvatarChange} />

      {/* Photo options modal */}
      {showPhotoOptions && (
        <div
          onClick={() => setShowPhotoOptions(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "90%", maxWidth: 360,
              background: "rgba(10,12,20,0.98)",
              borderRadius: 20,
              padding: "24px",
              border: "1px solid rgba(255,255,255,0.08)",
              boxShadow: "0 28px 80px rgba(0,0,0,0.9)",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 20,
            }}
          >
            {/* Big avatar preview */}
            <div
              style={{
                width: 240, height: 240, borderRadius: "50%",
                overflow: "hidden",
                border: "2px solid rgba(255,255,255,0.15)",
                background: "radial-gradient(circle at top, #111827, #020617)",
                position: "relative",
              }}
            >
              <div
                style={{
                  position: "absolute", top: "50%", left: "50%",
                  width: CROP_SIZE, height: CROP_SIZE, borderRadius: "50%", overflow: "hidden",
                  transform: `translate(-50%, -50%) scale(${240 / CROP_SIZE})`,
                  transformOrigin: "center center",
                  backgroundImage: `url(${avatarSrc})`,
                  backgroundRepeat: "no-repeat",
                  backgroundSize: `${avatarScale * 100}% auto`,
                  backgroundPosition: `${avatarOffsetX}px ${avatarOffsetY}px`,
                }}
              />
            </div>

            {/* Options */}
            <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 8 }}>
              {[
                {
                  label: "Adjust photo",
                  icon: "M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z",
                  onClick: () => { setShowPhotoOptions(false); setShowCropModal(true); },
                  color: "#E5E7EB",
                },
                {
                  label: "Upload new photo",
                  icon: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12",
                  onClick: () => { setShowPhotoOptions(false); fileInputRef.current?.click(); },
                  color: "#E5E7EB",
                },
                {
                  label: "Remove photo",
                  icon: "M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2",
                  onClick: handleRemovePhoto,
                  color: "#f87171",
                },
              ].map((opt) => (
                <button
                  key={opt.label}
                  onClick={opt.onClick}
                  style={{
                    display: "flex", alignItems: "center", gap: 12,
                    width: "100%", padding: "12px 14px",
                    borderRadius: 12,
                    border: "1px solid rgba(255,255,255,0.07)",
                    background: "rgba(255,255,255,0.03)",
                    color: opt.color, fontSize: 14, fontWeight: 500,
                    cursor: "pointer", textAlign: "left",
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d={opt.icon} />
                  </svg>
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowPhotoOptions(false)}
              style={{ fontSize: 13, color: "rgba(255,255,255,0.35)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Avatar upload modal */}
      {showAvatarModal && (
        <div
          onClick={closeAvatarModal}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "90%", maxWidth: 480,
              background: "rgba(10,12,20,0.98)",
              borderRadius: 20,
              padding: "24px",
              border: "1px solid rgba(255,255,255,0.08)",
              boxShadow: "0 28px 80px rgba(0,0,0,0.9)",
              display: "flex", flexDirection: "column", gap: 16,
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 600 }}>Change profile photo</div>
            <div
              onDrop={handleDrop}
              onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
              style={{
                padding: "48px 16px",
                borderRadius: 12,
                border: dragActive ? "1px solid rgba(59,130,246,0.9)" : "1px dashed rgba(255,255,255,0.12)",
                background: dragActive ? "rgba(59,130,246,0.05)" : "rgba(255,255,255,0.02)",
                textAlign: "center",
                cursor: "pointer",
              }}
              onClick={() => fileInputRef.current?.click()}
            >
              <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 6 }}>Drag & drop or click to upload</div>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>JPG, PNG or WEBP — min 400×400px recommended</div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                onClick={closeAvatarModal}
                style={{ padding: "6px 16px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "#E5E7EB", fontSize: 13, cursor: "pointer" }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Crop modal */}
      {showCropModal && avatarSrc && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%", maxWidth: 580,
              background: "rgba(7,9,18,0.98)",
              borderRadius: 20,
              padding: "22px",
              border: "1px solid rgba(255,255,255,0.08)",
              boxShadow: "0 28px 80px rgba(0,0,0,0.95)",
              display: "flex", flexDirection: "column", gap: 16,
              position: "relative",
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 600 }}>Adjust profile photo</div>
            <button
              onClick={closeCropModal}
              style={{ position: "absolute", top: 12, right: 14, width: 28, height: 28, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.12)", background: "rgba(15,23,42,0.95)", color: "#E5E7EB", fontSize: 16, cursor: "pointer" }}
            >×</button>

            <div style={{ display: "flex", gap: 20, alignItems: "center", justifyContent: "center", flexWrap: "wrap" }}>
              <div
                onMouseDown={handleCropMouseDown}
                onMouseMove={handleCropMouseMove}
                onMouseUp={handleCropMouseUp}
                onMouseLeave={handleCropMouseUp}
                style={{ width: CROP_SIZE, height: CROP_SIZE, borderRadius: "50%", overflow: "hidden", position: "relative", background: "#020617", cursor: "grab" }}
              >
                <div className="crop-grid" style={{ position: "absolute", inset: 0, zIndex: 2 }} />
                <div
                  style={{
                    position: "absolute", inset: 0, zIndex: 1,
                    backgroundImage: `url(${avatarSrc})`,
                    backgroundRepeat: "no-repeat",
                    backgroundSize: `${cropScale * 100}% auto`,
                    backgroundPosition: `${cropX}px ${cropY}px`,
                  }}
                />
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
                    const clamped = clampCrop(newX, newY, ns);
                    setCropX(clamped.x);
                    setCropY(clamped.y);
                    setCropScale(ns);
                  }}
                />
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.35)", lineHeight: 1.5 }}>
                  Drag to reposition, scroll to zoom.
                </div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, marginTop: 4 }}>
              <button
                onClick={handleCropSave}
                style={{
                  padding: "10px 36px", borderRadius: 999,
                  border: "1px solid rgba(129,140,248,0.8)",
                  background: "linear-gradient(135deg, rgba(79,70,229,0.9), rgba(59,130,246,0.9))",
                  color: "#F9FAFB", fontSize: 14, fontWeight: 600, cursor: "pointer",
                }}
              >
                Save
              </button>
              {cropSaved && <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>Saved!</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
