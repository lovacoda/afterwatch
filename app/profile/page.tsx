// app/profile/page.tsx
"use client";

import React, { useEffect, useState, useRef } from "react";

type MeUser = {
  username: string;
  email?: string;
  fullName?: string;
  bio?: string;
  avatarUrl?: string;
  joinedAt?: string;
  website?: string;
  commentCount?: number;
  likeCount?: number;
  avatarCrop?: {
    scale: number;
    x: number;
    y: number;
  };
};

const AVATAR_SIZE = 110; // profilde görünen avatar
const CROP_SIZE = 260; // crop popup'taki yuvarlak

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
  const [dragActive, setDragActive] = useState(false);

  const [showCropModal, setShowCropModal] = useState(false);
  const [cropScale, setCropScale] = useState(1.2);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<{ x: number; y: number } | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    async function fetchMe() {
      try {
        const res = await fetch("/api/me", {
          method: "GET",
          credentials: "include",
        });
        const data = await res.json();

        if (data.ok && data.user) {
          const mappedUser: MeUser = {
            username: data.user.username,
            email: data.user.email,
            fullName: data.user.fullName,
            bio: data.user.bio,
            avatarUrl: data.user.avatarUrl,
            joinedAt: data.user.createdAt,
            website: data.user.website,
            commentCount: data.user.commentCount,
            likeCount: data.user.likeCount,
          };

          setUser(mappedUser);
          if (mappedUser.avatarUrl) {
            setAvatarPreview(mappedUser.avatarUrl);
          }

          try {
            const stored = window.localStorage.getItem(
              "afterwatch_avatarCrop_" + mappedUser.username
            );
            if (stored) {
              const c = JSON.parse(stored);
              setAvatarScale(c.scale ?? 1.2);
              setAvatarOffsetX(c.x ?? 0);
              setAvatarOffsetY(c.y ?? 0);
              setCropScale(c.scale ?? 1.2);
              setCropX(c.x ?? 0);
              setCropY(c.y ?? 0);
            } else {
              const initialScale = 1.2;
              const centerOffset =
                (CROP_SIZE - CROP_SIZE * initialScale) / 2;
              setAvatarScale(initialScale);
              setAvatarOffsetX(centerOffset);
              setAvatarOffsetY(centerOffset);
              setCropScale(initialScale);
              setCropX(centerOffset);
              setCropY(centerOffset);
            }
          } catch {
            const initialScale = 1.2;
            const centerOffset =
              (CROP_SIZE - CROP_SIZE * initialScale) / 2;
            setAvatarScale(initialScale);
            setAvatarOffsetX(centerOffset);
            setAvatarOffsetY(centerOffset);
            setCropScale(initialScale);
            setCropX(centerOffset);
            setCropY(centerOffset);
          }
        } else {
          setUser(null);
          setAvatarPreview(null);
        }
      } catch {
        setUser(null);
        setAvatarPreview(null);
      } finally {
        setLoading(false);
      }
    }

    fetchMe();
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevOverflowX = document.body.style.overflowX;
    const prevOverflowY = document.body.style.overflowY;

    document.body.style.overflow = "hidden";
    document.body.style.overflowX = "hidden";
    document.body.style.overflowY = "hidden";

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overflowX = prevOverflowX;
      document.body.style.overflowY = prevOverflowY;
    };
  }, []);

  const avatarSrc = avatarPreview || user?.avatarUrl || "/default_pp.png";
  const fullName = user?.fullName || user?.username || "Unknown user";
  const usernameHandle = user?.username ? `@${user.username}` : "";
  const emailText = user?.email || "No email on file";
  const bioText = user?.bio || "No bio added yet.";
  const joinedText = user?.joinedAt
    ? new Date(user.joinedAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "2-digit",
      })
    : "Unknown";
  const commentCount = user?.commentCount ?? 0;
  const likeCount = user?.likeCount ?? 0;

  const openAvatarModal = () => {
    setShowAvatarModal(true);
  };

  const closeAvatarModal = () => {
    setShowAvatarModal(false);
    setDragActive(false);
  };

  const handleNewAvatarSelected = (file: File | undefined | null) => {
    if (!file) return;

    const url = URL.createObjectURL(file);
    setAvatarFile(file);
    setAvatarPreview(url);

    const initialScale = 1.2;
    setCropScale(initialScale);
    const centerOffset = (CROP_SIZE - CROP_SIZE * initialScale) / 2;
    setCropX(centerOffset);
    setCropY(centerOffset);

    closeAvatarModal();
    setShowCropModal(true);
    setCropSaved(false);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    handleNewAvatarSelected(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    handleNewAvatarSelected(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragActive) setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragActive) setDragActive(false);
  };

  const handleEditProfile = () => {
    console.log("Edit profile clicked");
  };

  const handleChangePassword = () => {
    console.log("Change password clicked");
  };

  const closeCropModal = () => {
    setShowCropModal(false);
    setIsPanning(false);
    setPanStart(null);
    setCropSaved(false);
  };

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
    setPanStart({ x: e.clientX, y: e.clientY });
    setCropX((prev) => prev + dx);
    setCropY((prev) => prev + dy);
  };

  const handleCropMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsPanning(false);
    setPanStart(null);
  };

  async function handleCropSave() {
    if (!avatarFile) {
      setShowCropModal(false);
      return;
    }

    const cropPayload = {
      scale: cropScale,
      x: cropX,
      y: cropY,
    };

    if (user?.username) {
      try {
        window.localStorage.setItem(
          "afterwatch_avatarCrop_" + user.username,
          JSON.stringify(cropPayload)
        );
      } catch {}
    }

    const formData = new FormData();
    formData.append("file", avatarFile);

    const res = await fetch("/api/profile/avatar", {
      method: "POST",
      body: formData,
    });

    const data = await res.json();

    if (data.ok && data.avatarUrl) {
      setAvatarPreview(data.avatarUrl);
      setUser((prev) =>
        prev
          ? {
              ...prev,
              avatarUrl: data.avatarUrl,
              avatarCrop: cropPayload,
            }
          : prev
      );
      setCropSaved(true);

      try {
        window.dispatchEvent(new Event("afterwatch_avatarCrop_changed"));
      } catch {}
    }
  }

  return (
    <div
      style={{
        height: "calc(100vh - 70px)",
        width: "100%",
        background:
          "radial-gradient(circle at top, #050816 0, #020309 45%, #010107 100%)",
        color: "#E5E7EB",
        fontFamily:
          "Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "40px 20px",
        boxSizing: "border-box",
        overflow: "hidden",
        position: "relative",
      }}
    >
      <style>{`
        .profile-card {
          backdrop-filter: blur(26px);
        }
        .profile-avatar:hover .profile-avatar-label {
          opacity: 1;
          transform: translate(-50%, 0);
        }
        .profile-avatar-label {
          transition: opacity 140ms ease-out, transform 140ms ease-out;
        }
        @media (max-width: 640px) {
          .profile-card {
            padding: 22px 16px 20px !important;
          }
        }
        .crop-grid::before, .crop-grid::after {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: 999px;
          pointer-events: none;
        }
        .crop-grid::before {
          background-image:
            linear-gradient(to right, rgba(248,250,252,0.25) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(248,250,252,0.25) 1px, transparent 1px);
          background-size: 33.33% 33.33%;
          opacity: 0.6;
        }
        .crop-grid::after {
          box-shadow: inset 0 0 0 1px rgba(249,250,251,0.85);
        }

        .crop-zoom-range {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 8px;
          border-radius: 999px;
          background: rgba(31,41,55,0.9);
          outline: none;
        }
        .crop-zoom-range::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: #60a5fa;
          border: 2px solid #0b1220;
          box-shadow: 0 0 0 3px rgba(37,99,235,0.4);
          cursor: pointer;
        }
        .crop-zoom-range::-moz-range-thumb {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: #60a5fa;
          border: 2px solid #0b1220;
          box-shadow: 0 0 0 3px rgba(37,99,235,0.4);
          cursor: pointer;
        }
        .crop-zoom-range::-moz-range-track {
          height: 8px;
          border-radius: 999px;
          background: rgba(31,41,55,0.9);
        }
      `}</style>

      <div
        className="profile-card"
        style={{
          width: "100%",
          maxWidth: 720,
          background: "rgba(8,10,18,0.96)",
          borderRadius: 24,
          padding: "26px 28px 24px",
          border: "1px solid rgba(30,64,175,0.65)",
          boxShadow:
            "0 28px 80px rgba(0,0,0,0.9), 0 0 0 1px rgba(15,23,42,0.95)",
          display: "flex",
          flexDirection: "column",
          gap: 22,
        }}
      >
        <div
          style={{
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: -0.03,
          }}
        >
          Profile
        </div>

        {loading && (
          <div style={{ fontSize: 14, opacity: 0.7 }}>Loading profile…</div>
        )}

        {!loading && !user && (
          <div style={{ fontSize: 14, opacity: 0.7 }}>
            You are not logged in.
          </div>
        )}

        {!loading && user && (
          <>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 14,
                paddingBottom: 18,
                borderBottom: "1px solid rgba(31,41,55,0.9)",
              }}
            >
              <div
                className="profile-avatar"
                onClick={openAvatarModal}
                style={{
                  width: AVATAR_SIZE,
                  height: AVATAR_SIZE,
                  borderRadius: "50%",
                  border: "2px solid rgba(248,250,252,0.96)",
                  boxShadow: "0 0 30px rgba(0,0,0,0.95)",
                  overflow: "hidden",
                  cursor: "pointer",
                  position: "relative",
                  background:
                    "radial-gradient(circle at top, #111827, #020617)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    borderRadius: "50%",
                    overflow: "hidden",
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
                      transform: `translate(-50%, -50%) scale(${
                        AVATAR_SIZE / CROP_SIZE
                      })`,
                      transformOrigin: "center center",
                      backgroundImage: `url(${avatarSrc})`,
                      backgroundRepeat: "no-repeat",
                      backgroundSize: `${cropScale * 100}% auto`,
                      backgroundPosition: `${cropX}px ${cropY}px`,
                    }}
                  />
                </div>
                <span
                  className="profile-avatar-label"
                  style={{
                    position: "absolute",
                    bottom: 10,
                    left: "50%",
                    transform: "translate(-50%, 4px)",
                    fontSize: 11,
                    textTransform: "uppercase",
                    letterSpacing: 0.08,
                    padding: "3px 10px",
                    borderRadius: 999,
                    background: "rgba(15,23,42,0.92)",
                    border: "1px solid rgba(148,163,184,0.9)",
                    color: "#E5E7EB",
                    opacity: 0,
                  }}
                >
                  Change
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleAvatarChange}
              />

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <div
                  style={{
                    fontSize: 20,
                    fontWeight: 600,
                    letterSpacing: -0.02,
                  }}
                >
                  {fullName}
                </div>
                {usernameHandle && (
                  <div
                    style={{
                      fontSize: 13,
                      opacity: 0.7,
                    }}
                  >
                    {usernameHandle}
                  </div>
                )}
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 10,
                  marginTop: 10,
                  flexWrap: "wrap",
                  justifyContent: "center",
                }}
              >
                <button
                  onClick={handleEditProfile}
                  style={{
                    padding: "7px 16px",
                    borderRadius: 999,
                    border: "1px solid rgba(191,219,254,0.95)",
                    background:
                      "linear-gradient(135deg, rgba(59,130,246,0.65), rgba(15,23,42,0.98))",
                    color: "#E5E7EB",
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  Edit profile
                </button>
                <button
                  onClick={handleChangePassword}
                  style={{
                    padding: "7px 16px",
                    borderRadius: 999,
                    border: "1px solid rgba(55,65,81,0.9)",
                    background: "rgba(15,23,42,1)",
                    color: "#D1D5DB",
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  Change password
                </button>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 18,
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  paddingBottom: 8,
                  borderBottom: "1px solid rgba(31,41,55,0.85)",
                }}
              >
                <div
                  style={{
                    fontSize: 13,
                    textTransform: "uppercase",
                    letterSpacing: 0.13,
                    opacity: 0.75,
                  }}
                >
                  Account information
                </div>

                <div
                  style={{
                    background: "rgba(15,23,42,0.98)",
                    borderRadius: 14,
                    border: "1px solid rgba(31,41,55,0.95)",
                    padding: "12px 14px 10px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    fontSize: 14,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 14,
                    }}
                  >
                    <span style={{ opacity: 0.6 }}>Email</span>
                    <span style={{ opacity: 0.96 }}>{emailText}</span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 14,
                    }}
                  >
                    <span style={{ opacity: 0.6 }}>Member since</span>
                    <span style={{ opacity: 0.96 }}>{joinedText}</span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  paddingBottom: 8,
                  borderBottom: "1px solid rgba(31,41,55,0.85)",
                }}
              >
                <div
                  style={{
                    fontSize: 13,
                    textTransform: "uppercase",
                    letterSpacing: 0.13,
                    opacity: 0.75,
                  }}
                >
                  Bio
                </div>
                <div
                  style={{
                    fontSize: 14,
                    lineHeight: 1.5,
                    opacity: 0.95,
                    background: "rgba(15,23,42,0.98)",
                    borderRadius: 14,
                    padding: "10px 12px",
                    border: "1px solid rgba(31,41,55,0.95)",
                    minHeight: 70,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {bioText}
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div
                  style={{
                    fontSize: 13,
                    textTransform: "uppercase",
                    letterSpacing: 0.13,
                    opacity: 0.75,
                  }}
                >
                  Activity
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div
                    style={{
                      flex: "0 0 auto",
                      minWidth: 150,
                      padding: "10px 12px",
                      borderRadius: 14,
                      background:
                        "radial-gradient(circle at top, rgba(248,250,252,0.05), rgba(15,23,42,0.98))",
                      border: "1px solid rgba(55,65,81,0.95)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        opacity: 0.72,
                      }}
                    >
                      Total comments
                    </span>
                    <span
                      style={{
                        fontSize: 18,
                        fontWeight: 600,
                      }}
                    >
                      {commentCount}
                    </span>
                  </div>

                  <div
                    style={{
                      flex: "0 0 auto",
                      minWidth: 150,
                      padding: "10px 12px",
                      borderRadius: 14,
                      background:
                        "radial-gradient(circle at top, rgba(248,250,252,0.05), rgba(15,23,42,0.98))",
                      border: "1px solid rgba(55,65,81,0.95)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        opacity: 0.72,
                      }}
                    >
                      Total likes received
                    </span>
                    <span
                      style={{
                        fontSize: 18,
                        fontWeight: 600,
                      }}
                    >
                      {likeCount}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {showAvatarModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.75)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "90%",
              maxWidth: 760,
              minHeight: 380,
              background: "rgba(10,12,20,0.98)",
              borderRadius: 24,
              padding: "28px 26px 22px",
              border: "1px solid rgba(30,64,175,0.9)",
              boxShadow: "0 28px 80px rgba(0,0,0,0.9)",
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            <div
              style={{
                fontSize: 16,
                fontWeight: 600,
              }}
            >
              Change profile photo
            </div>

            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              style={{
                marginTop: 4,
                padding: "220px 16px",
                borderRadius: 14,
                border: dragActive
                  ? "1px solid rgba(59,130,246,0.95)"
                  : "1px dashed rgba(75,85,99,0.9)",
                background: dragActive
                  ? "rgba(15,23,42,0.96)"
                  : "rgba(15,23,42,0.9)",
                textAlign: "center",
                cursor: "pointer",
              }}
            >
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 500,
                  marginBottom: 6,
                }}
              >
                Drag and drop an image here
              </div>
              <div
                style={{
                  fontSize: 12,
                  opacity: 0.7,
                }}
              >
                JPG, PNG, or WEBP. Recommended at least 400×400 px.
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: 6,
              }}
            >
              <button
                onClick={() => {
                  if (fileInputRef.current) {
                    fileInputRef.current.value = "";
                    fileInputRef.current.click();
                  }
                }}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#60a5fa",
                  fontSize: 13,
                  textDecoration: "underline",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                Choose from device
              </button>

              <button
                onClick={closeAvatarModal}
                style={{
                  padding: "6px 14px",
                  borderRadius: 999,
                  border: "1px solid rgba(75,85,99,0.9)",
                  background: "rgba(15,23,42,1)",
                  color: "#E5E7EB",
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}


      {showCropModal && avatarSrc && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.8)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 60,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              width: "100%",
              maxWidth: 620,
              background: "rgba(7,9,18,0.98)",
              borderRadius: 22,
              padding: "22px 22px 18px",
              border: "1px solid rgba(30,64,175,0.95)",
              boxShadow: "0 28px 80px rgba(0,0,0,0.95)",
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            <div
              style={{
                fontSize: 16,
                fontWeight: 600,
                marginBottom: 4,
              }}
            >
              Adjust profile photo
            </div>

            <button
              onClick={closeCropModal}
              style={{
                position: "absolute",
                top: 10,
                right: 12,
                width: 28,
                height: 28,
                borderRadius: "50%",
                border: "1px solid rgba(148,163,184,0.7)",
                background: "rgba(15,23,42,0.95)",
                color: "#E5E7EB",
                fontSize: 16,
                lineHeight: "1",
                cursor: "pointer",
              }}
            >
              ×
            </button>

            <div
              style={{
                display: "flex",
                gap: 20,
                alignItems: "center",
                justifyContent: "center",
                flexWrap: "wrap",
              }}
            >
              <div
                onMouseDown={handleCropMouseDown}
                onMouseMove={handleCropMouseMove}
                onMouseUp={handleCropMouseUp}
                onMouseLeave={handleCropMouseUp}
                style={{
                  width: CROP_SIZE,
                  height: CROP_SIZE,
                  borderRadius: "50%",
                  overflow: "hidden",
                  position: "relative",
                  background: "#020617",
                  cursor: "grab",
                }}
              >
                <div
                  className="crop-grid"
                  style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 2,
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    backgroundImage: `url(${avatarSrc})`,
                    backgroundRepeat: "no-repeat",
                    backgroundSize: `${cropScale * 100}% auto`,
                    backgroundPosition: `${cropX}px ${cropY}px`,
                    zIndex: 1,
                  }}
                />
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  minWidth: 180,
                  maxWidth: 260,
                }}
              >
                <div
                  style={{
                    fontSize: 13,
                    opacity: 0.8,
                  }}
                >
                  Zoom
                </div>

                <input
                  className="crop-zoom-range"
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={cropScale}
                  onChange={(e) => {
                    const newScale = parseFloat(e.target.value);
                    const C = CROP_SIZE / 2;
                    const scaleRatio = newScale / cropScale;

                    setCropX((prevX) => C - (C - prevX) * scaleRatio);
                    setCropY((prevY) => C - (C - prevY) * scaleRatio);
                    setCropScale(newScale);
                  }}
                />

                <div
                  style={{
                    fontSize: 12,
                    opacity: 0.65,
                    marginTop: 2,
                  }}
                >
                  Drag the photo to position it inside the circle and adjust the
                  zoom.
                </div>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 6,
                marginTop: 4,
              }}
            >
              <button
                onClick={handleCropSave}
                style={{
                  padding: "10px 34px",
                  borderRadius: 999,
                  border: "1px solid rgba(129,140,248,0.95)",
                  background:
                    "linear-gradient(135deg, rgba(79,70,229,0.9), rgba(59,130,246,0.9))",
                  color: "#F9FAFB",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                  minWidth: 140,
                }}
              >
                Save
              </button>
              {cropSaved && (
                <div
                  style={{
                    fontSize: 12,
                    opacity: 0.75,
                    marginTop: 2,
                    fontWeight: 400,
                  }}
                >
                  Saved!
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
