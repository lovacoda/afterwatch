"use client";

import React from "react";

const CROP_SIZE = 260;
const COMMENT_AVATAR_SIZE = 42;
const REPLY_AVATAR_SIZE = 38;

type AvatarCrop = { scale: number; x: number; y: number };

type CommentUser = { username: string; avatarUrl?: string };

type Comment = {
  id: number;
  text: string;
  createdAt: string;
  likes?: number;
  user: CommentUser;
  parentId?: number | null;
  replies?: Comment[];
};

type CurrentUser = { username: string; avatarUrl?: string };

export type CommentCardProps = {
  comment: Comment;
  me: CurrentUser | null;
  avatarCropMap: { [username: string]: AvatarCrop };

  // Pre-computed per-card booleans — cheap to compare, prevent unnecessary re-renders
  isLiked: boolean;
  isHidden: boolean;
  isMenuOpen: boolean;
  isEditingThis: boolean;
  isConfirmingDelete: boolean;
  isReplyOpen: boolean;

  // Only passed with real value when relevant to THIS card
  editText: string;
  replyText: string;
  replyAnchorId: number | null;
  replyInputRef: React.RefObject<HTMLInputElement | null>;

  // Reply-level state (full maps — only change on user action, not menu open)
  likedMap: { [id: number]: boolean };
  hiddenComments: Set<number>;
  reportedComments: Set<number>;
  reportSubMenuId: number | null;
  replyMenuOpenId: number | null;
  replyEditingId: number | null;
  replyEditText: string;
  confirmDelete: number | null;

  // Handlers (wrapped with useCallback in parent — stable references)
  onMenuOpen: (id: number, menuType: "root" | "reply") => void;
  onMenuClose: () => void;
  onDelete: (id: number) => void;
  onSetConfirmDelete: (id: number | null) => void;
  onToggleLike: (id: number) => void;
  onHide: (id: number) => void;
  onUnhide: (id: number) => void;
  onReport: (id: number, reason: string) => void;
  onSetReportSubMenu: (id: number | null) => void;
  onStartReply: (commentId: number, anchorId: number | null) => void;
  onCancelReply: () => void;
  onReplyTextChange: (text: string) => void;
  onReplySend: () => void;
  onStartEdit: (id: number, editType: "root" | "reply", text: string) => void;
  onEditTextChange: (text: string) => void;
  onEditSave: () => void;
  onEditCancel: () => void;
  onUserClick: (username?: string) => void;
};

const menuBtnStyle: React.CSSProperties = {
  width: "100%",
  textAlign: "left",
  padding: "7px 10px",
  border: "none",
  background: "transparent",
  fontSize: 13,
  color: "#e5e7eb",
  cursor: "pointer",
  borderRadius: 6,
  display: "flex",
  alignItems: "center",
  gap: 8,
};

const menuDividerStyle: React.CSSProperties = {
  height: 1,
  background: "rgba(255,255,255,0.06)",
  margin: "3px 0",
};

function formatDate(iso: string) {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString("tr-TR", { year: "numeric", month: "2-digit", day: "2-digit" }),
    time: d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
  };
}

function renderAvatar(
  avatarCropMap: { [username: string]: AvatarCrop },
  username?: string,
  avatarUrl?: string,
  size: number = COMMENT_AVATAR_SIZE
) {
  const src = avatarUrl || "/default_pp.svg";
  const defaultCrop: AvatarCrop = { scale: 1.2, x: (CROP_SIZE - CROP_SIZE * 1.2) / 2, y: (CROP_SIZE - CROP_SIZE * 1.2) / 2 };
  const crop = (username ? avatarCropMap[username] : undefined) ?? defaultCrop;
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: "#272727", position: "relative", overflow: "hidden", flexShrink: 0 }}>
      <div style={{
        position: "absolute", top: "50%", left: "50%",
        width: CROP_SIZE, height: CROP_SIZE, borderRadius: "50%", overflow: "hidden",
        transform: `translate(-50%, -50%) scale(${size / CROP_SIZE})`,
        transformOrigin: "center center",
        backgroundImage: `url(${src})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${crop.scale * 100}% auto`,
        backgroundPosition: `${crop.x}px ${crop.y}px`,
      }} />
    </div>
  );
}

function CommentCardInner(props: CommentCardProps) {
  const {
    comment: c,
    me,
    avatarCropMap,
    isLiked, isHidden, isMenuOpen, isEditingThis, isConfirmingDelete, isReplyOpen,
    editText, replyText, replyAnchorId, replyInputRef,
    likedMap, hiddenComments, reportedComments,
    reportSubMenuId, replyMenuOpenId, replyEditingId, replyEditText,
    confirmDelete,
    onMenuOpen, onMenuClose, onDelete, onSetConfirmDelete,
    onToggleLike, onHide, onUnhide, onReport, onSetReportSubMenu,
    onStartReply, onCancelReply, onReplyTextChange, onReplySend,
    onStartEdit, onEditTextChange, onEditSave, onEditCancel,
    onUserClick,
  } = props;

  const { date: dateStr, time: timeStr } = formatDate(c.createdAt);
  const displayLikes = c.likes ?? 0;
  const isOwnComment = !!me && !!c.user?.username && me.username === c.user.username;
  const avatarUrlForComment = c.user?.avatarUrl || (me && c.user?.username === me.username ? me.avatarUrl : undefined);

  const EditSvg = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.7, flexShrink: 0 }}>
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );

  const TrashSvg = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );

  const WarnSvg = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );

  const EyeOffSvg = () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.7, flexShrink: 0 }}>
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );

  const HeartSvg = ({ filled }: { filled: boolean }) => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill={filled ? "#f97373" : "none"} stroke={filled ? "#f97373" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );

  function ConfirmDeleteButtons({ id }: { id: number }) {
    return (
      <div style={{ padding: "6px 10px", display: "flex", gap: 6 }}>
        <button
          onClick={() => { onSetConfirmDelete(null); onMenuClose(); onDelete(id); }}
          style={{ flex: 1, padding: "4px 0", borderRadius: 6, border: "none", background: "#ef4444", color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
        >Delete</button>
        <button
          onClick={() => onSetConfirmDelete(null)}
          style={{ flex: 1, padding: "4px 0", borderRadius: 6, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "rgba(255,255,255,0.6)", fontSize: 12, cursor: "pointer" }}
        >Cancel</button>
      </div>
    );
  }

  return (
    <div
      style={{
        marginTop: 18,
        paddingTop: 18,
        borderTop: "1px solid rgba(255,255,255,0.06)",
      }}
    >
      {/* Root comment */}
      <div style={{ position: "relative" }}>
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 12,
            filter: isHidden ? "blur(5px)" : "none",
            opacity: isHidden ? 0.22 : 1,
            pointerEvents: isHidden ? "none" : "auto",
          }}
        >
          {renderAvatar(avatarCropMap, c.user?.username, avatarUrlForComment, COMMENT_AVATAR_SIZE)}

          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4, position: "relative" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
              <button
                onClick={() => onUserClick(c.user?.username)}
                style={{ border: "none", background: "transparent", padding: 0, margin: 0, fontSize: 13, fontWeight: 500, color: "#F9FAFB", cursor: "pointer" }}
              >
                {c.user?.username || "Unknown"}
              </button>
              <span style={{ fontSize: 12, opacity: 0.6 }}>{dateStr} · {timeStr}</span>
            </div>

            {isEditingThis ? (
              <>
                <textarea
                  value={editText}
                  onChange={(e) => onEditTextChange(e.target.value)}
                  style={{ marginTop: 4, width: "100%", minHeight: 48, resize: "vertical", borderRadius: 6, border: "1px solid rgba(255,255,255,0.25)", background: "#111827", color: "#F9FAFB", padding: "6px 8px", fontSize: 16, outline: "none" }}
                />
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                  <button onClick={onEditCancel} style={{ border: "none", background: "transparent", fontSize: 13, padding: "4px 10px", borderRadius: 18, cursor: "pointer", color: "#E5E7EB", opacity: 0.8 }}>Cancel</button>
                  <button onClick={onEditSave} disabled={!editText.trim()} style={{ border: "none", fontSize: 13, padding: "4px 14px", borderRadius: 18, cursor: editText.trim() ? "pointer" : "not-allowed", background: editText.trim() ? "#3b82f6" : "rgba(55,65,81,0.8)", color: "#F9FAFB", fontWeight: 500 }}>Save</button>
                </div>
              </>
            ) : (
              <div style={{ fontSize: 14, marginTop: 1, lineHeight: 1.4, color: "#E5E7EB", whiteSpace: "pre-wrap", wordBreak: "break-word", overflowWrap: "anywhere", paddingRight: 32 }}>
                {c.text}
              </div>
            )}

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 6, fontSize: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                <button onClick={() => onToggleLike(c.id)} style={{ display: "flex", alignItems: "center", gap: 6, border: "none", background: "transparent", color: isLiked ? "#f97373" : "#E5E7EB", cursor: "pointer", padding: 0 }}>
                  <HeartSvg filled={isLiked} />
                  {displayLikes > 0 && <span style={{ fontSize: 12, fontWeight: 600, color: "#ffffff", marginTop: 2 }}>{displayLikes}</span>}
                </button>
                <button onClick={() => { onStartReply(c.id, null); }} style={{ border: "none", background: "transparent", color: "#E5E7EB", opacity: 0.8, cursor: "pointer", padding: 0 }}>Reply</button>
              </div>

              {(isOwnComment || !!me) && (
                <div style={{ position: "absolute", top: -8, right: 0 }}>
                  <button
                    onClick={() => { onSetReportSubMenu(null); onMenuOpen(c.id, "root"); }}
                    style={{ border: "none", background: "transparent", padding: "6px 8px", margin: 0, cursor: "pointer", color: "#E5E7EB", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}
                  >
                    <span style={{ fontSize: 22, lineHeight: 1 }}>⋮</span>
                  </button>

                  {isMenuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{ position: "absolute", top: 0, right: "100%", marginRight: 6, background: "#111318", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 8px 24px rgba(0,0,0,0.7)", padding: "5px", zIndex: 10, minWidth: 130 }}
                    >
                      {isOwnComment ? (
                        <>
                          <button onClick={() => { onMenuClose(); onStartEdit(c.id, "root", c.text); }} style={menuBtnStyle} onMouseEnter={(e) => e.currentTarget.style.background = "rgba(255,255,255,0.06)"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                            <EditSvg /> Edit
                          </button>
                          <div style={menuDividerStyle} />
                          {isConfirmingDelete ? (
                            <ConfirmDeleteButtons id={c.id} />
                          ) : (
                            <button onClick={() => onSetConfirmDelete(c.id)} style={{ ...menuBtnStyle, color: "#f87171" }} onMouseEnter={(e) => e.currentTarget.style.background = "rgba(248,113,113,0.08)"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                              <TrashSvg /> Delete
                            </button>
                          )}
                        </>
                      ) : reportedComments.has(c.id) ? (
                        <div style={{ padding: "8px 12px", fontSize: 12, color: "rgba(255,255,255,0.4)", textAlign: "center" }}>Reported</div>
                      ) : reportSubMenuId === c.id ? (
                        <>
                          <div style={{ padding: "5px 10px 4px", fontSize: 11, color: "rgba(255,255,255,0.35)", letterSpacing: "0.05em" }}>Report reason</div>
                          {(["Inappropriate", "Spoiler"] as const).map((reason) => (
                            <button key={reason} onClick={() => { onMenuClose(); onSetReportSubMenu(null); onReport(c.id, reason); }} style={{ ...menuBtnStyle, color: "#fbbf24" }} onMouseEnter={(e) => e.currentTarget.style.background = "rgba(251,191,36,0.07)"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                              <WarnSvg /> {reason}
                            </button>
                          ))}
                        </>
                      ) : (
                        <>
                          <button onClick={() => { onMenuClose(); onHide(c.id); }} style={menuBtnStyle} onMouseEnter={(e) => e.currentTarget.style.background = "rgba(255,255,255,0.06)"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                            <EyeOffSvg /> Hide
                          </button>
                          <button onClick={() => onSetReportSubMenu(c.id)} style={{ ...menuBtnStyle, color: "#fbbf24" }} onMouseEnter={(e) => e.currentTarget.style.background = "rgba(251,191,36,0.07)"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                            <WarnSvg /> Report
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Root reply input */}
            {isReplyOpen && replyAnchorId === null && (
              <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                {renderAvatar(avatarCropMap, me?.username, me?.avatarUrl, REPLY_AVATAR_SIZE)}
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                  <input
                    ref={replyInputRef}
                    value={replyText}
                    onChange={(e) => onReplyTextChange(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && onReplySend()}
                    placeholder="Add a public reply…"
                    style={{ border: "none", borderBottom: "1px solid rgba(255,255,255,0.3)", background: "transparent", padding: "4px 0", fontSize: 16, color: "#F9FAFB", outline: "none" }}
                  />
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                    <button onClick={onCancelReply} style={{ border: "none", background: "transparent", fontSize: 13, padding: "4px 10px", borderRadius: 18, cursor: "pointer", color: "#E5E7EB", opacity: 0.8 }}>Cancel</button>
                    <button onClick={onReplySend} disabled={!replyText.trim()} style={{ border: "none", fontSize: 13, padding: "4px 14px", borderRadius: 18, cursor: replyText.trim() ? "pointer" : "not-allowed", background: replyText.trim() ? "#3b82f6" : "rgba(55,65,81,0.8)", color: "#F9FAFB", fontWeight: 500 }}>Reply</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {isHidden && (
          <div style={{ position: "absolute", inset: 0, zIndex: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, pointerEvents: "none" }}>
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", letterSpacing: "0.08em", textTransform: "uppercase" }}>Hidden</span>
            <button onClick={() => onUnhide(c.id)} style={{ pointerEvents: "auto", background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 6, padding: "4px 14px", color: "rgba(255,255,255,0.7)", fontSize: 12, cursor: "pointer" }}>Click to show</button>
          </div>
        )}
      </div>

      {/* Replies */}
      {c.replies && c.replies.length > 0 && (
        <div style={{ marginTop: 10, marginLeft: 52, display: "flex", flexDirection: "column", gap: 12 }}>
          {c.replies.map((r) => {
            const { date: rDateStr, time: rTimeStr } = formatDate(r.createdAt);
            const isLikedReply = likedMap[r.id] ?? false;
            const displayLikesReply = r.likes ?? 0;
            const isOwnReply = !!me && !!r.user?.username && me.username === r.user.username;
            const isHiddenReply = hiddenComments.has(r.id);
            const isEditingReply = replyEditingId === r.id;
            const isReplyMenuOpen = replyMenuOpenId === r.id;
            const isReplyConfirmingDelete = confirmDelete === r.id;
            const avatarUrlForReply = r.user?.avatarUrl || (me && r.user?.username === me.username ? me.avatarUrl : undefined);

            return (
              <React.Fragment key={r.id}>
                <div style={{ paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 10, filter: isHiddenReply ? "blur(5px)" : "none", opacity: isHiddenReply ? 0.22 : 1, pointerEvents: isHiddenReply ? "none" : "auto" }}>
                      {renderAvatar(avatarCropMap, r.user?.username, avatarUrlForReply, REPLY_AVATAR_SIZE)}

                      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3, position: "relative" }}>
                        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                          <button onClick={() => onUserClick(r.user?.username)} style={{ border: "none", background: "transparent", padding: 0, margin: 0, fontSize: 13, fontWeight: 500, color: "#F9FAFB", cursor: "pointer" }}>
                            {r.user?.username || "Unknown"}
                          </button>
                          <span style={{ fontSize: 12, opacity: 0.6 }}>{rDateStr} · {rTimeStr}</span>
                        </div>

                        {isEditingReply ? (
                          <>
                            <textarea
                              value={replyEditText}
                              onChange={(e) => onEditTextChange(e.target.value)}
                              style={{ marginTop: 4, width: "100%", minHeight: 40, resize: "vertical", borderRadius: 6, border: "1px solid rgba(255,255,255,0.25)", background: "#111827", color: "#F9FAFB", padding: "6px 8px", fontSize: 16, outline: "none" }}
                            />
                            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                              <button onClick={onEditCancel} style={{ border: "none", background: "transparent", fontSize: 13, padding: "4px 10px", borderRadius: 18, cursor: "pointer", color: "#E5E7EB", opacity: 0.8 }}>Cancel</button>
                              <button onClick={onEditSave} disabled={!replyEditText.trim()} style={{ border: "none", fontSize: 13, padding: "4px 14px", borderRadius: 18, cursor: replyEditText.trim() ? "pointer" : "not-allowed", background: replyEditText.trim() ? "#3b82f6" : "rgba(55,65,81,0.8)", color: "#F9FAFB", fontWeight: 500 }}>Save</button>
                            </div>
                          </>
                        ) : (
                          <div style={{ fontSize: 13, marginTop: 1, lineHeight: 1.4, color: "#E5E7EB", whiteSpace: "pre-wrap", wordBreak: "break-word", overflowWrap: "anywhere", paddingRight: 32 }}>
                            {r.text}
                          </div>
                        )}

                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 4, fontSize: 12 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                            <button onClick={() => onToggleLike(r.id)} style={{ display: "flex", alignItems: "center", gap: 6, border: "none", background: "transparent", color: isLikedReply ? "#f97373" : "#E5E7EB", cursor: "pointer", padding: 0 }}>
                              <HeartSvg filled={isLikedReply} />
                              {displayLikesReply > 0 && <span style={{ fontSize: 12, fontWeight: 600, color: "#ffffff", marginTop: 1 }}>{displayLikesReply}</span>}
                            </button>
                            <button onClick={() => { onStartReply(c.id, r.id); }} style={{ border: "none", background: "transparent", color: "#E5E7EB", opacity: 0.8, cursor: "pointer", padding: 0 }}>Reply</button>
                          </div>

                          {(isOwnReply || !!me) && (
                            <div style={{ position: "absolute", top: 0, right: 0 }}>
                              <button
                                onClick={() => onMenuOpen(r.id, "reply")}
                                style={{ border: "none", background: "transparent", padding: "6px 8px", margin: 0, cursor: "pointer", color: "#E5E7EB", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}
                              >
                                <span style={{ fontSize: 20, lineHeight: 1 }}>⋮</span>
                              </button>

                              {isReplyMenuOpen && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  style={{ position: "absolute", top: 0, right: "100%", marginRight: 6, background: "#111318", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 8px 24px rgba(0,0,0,0.7)", padding: "5px", zIndex: 10, minWidth: 130 }}
                                >
                                  {isOwnReply ? (
                                    <>
                                      <button onClick={() => { onMenuClose(); onStartEdit(r.id, "reply", r.text); }} style={menuBtnStyle} onMouseEnter={(e) => e.currentTarget.style.background = "rgba(255,255,255,0.06)"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                                        <EditSvg /> Edit
                                      </button>
                                      <div style={menuDividerStyle} />
                                      {isReplyConfirmingDelete ? (
                                        <ConfirmDeleteButtons id={r.id} />
                                      ) : (
                                        <button onClick={() => onSetConfirmDelete(r.id)} style={{ ...menuBtnStyle, color: "#f87171" }} onMouseEnter={(e) => e.currentTarget.style.background = "rgba(248,113,113,0.08)"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                                          <TrashSvg /> Delete
                                        </button>
                                      )}
                                    </>
                                  ) : reportedComments.has(r.id) ? (
                                    <div style={{ padding: "8px 12px", fontSize: 12, color: "rgba(255,255,255,0.4)", textAlign: "center" }}>Reported</div>
                                  ) : reportSubMenuId === r.id ? (
                                    <>
                                      <div style={{ padding: "5px 10px 4px", fontSize: 11, color: "rgba(255,255,255,0.35)", letterSpacing: "0.05em" }}>Report reason</div>
                                      {(["Inappropriate", "Spoiler"] as const).map((reason) => (
                                        <button key={reason} onClick={() => { onMenuClose(); onSetReportSubMenu(null); onReport(r.id, reason); }} style={{ ...menuBtnStyle, color: "#fbbf24" }} onMouseEnter={(e) => e.currentTarget.style.background = "rgba(251,191,36,0.07)"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                                          <WarnSvg /> {reason}
                                        </button>
                                      ))}
                                    </>
                                  ) : (
                                    <>
                                      <button onClick={() => { onMenuClose(); onHide(r.id); }} style={menuBtnStyle} onMouseEnter={(e) => e.currentTarget.style.background = "rgba(255,255,255,0.06)"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                                        <EyeOffSvg /> Hide
                                      </button>
                                      <button onClick={() => onSetReportSubMenu(r.id)} style={{ ...menuBtnStyle, color: "#fbbf24" }} onMouseEnter={(e) => e.currentTarget.style.background = "rgba(251,191,36,0.07)"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                                        <WarnSvg /> Report
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Reply-to-reply input */}
                        {isReplyOpen && replyAnchorId === r.id && (
                          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                            {renderAvatar(avatarCropMap, me?.username, me?.avatarUrl, REPLY_AVATAR_SIZE)}
                            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                              <input
                                ref={replyInputRef}
                                value={replyText}
                                onChange={(e) => onReplyTextChange(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && onReplySend()}
                                placeholder="Add a public reply…"
                                style={{ border: "none", borderBottom: "1px solid rgba(255,255,255,0.3)", background: "transparent", padding: "4px 0", fontSize: 16, color: "#F9FAFB", outline: "none" }}
                              />
                              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                                <button onClick={onCancelReply} style={{ border: "none", background: "transparent", fontSize: 13, padding: "4px 10px", borderRadius: 18, cursor: "pointer", color: "#E5E7EB", opacity: 0.8 }}>Cancel</button>
                                <button onClick={onReplySend} disabled={!replyText.trim()} style={{ border: "none", fontSize: 13, padding: "4px 14px", borderRadius: 18, cursor: replyText.trim() ? "pointer" : "not-allowed", background: replyText.trim() ? "#3b82f6" : "rgba(55,65,81,0.8)", color: "#F9FAFB", fontWeight: 500 }}>Reply</button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {isHiddenReply && (
                      <div style={{ position: "absolute", inset: 0, zIndex: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, pointerEvents: "none" }}>
                        <span style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", letterSpacing: "0.08em", textTransform: "uppercase" }}>Hidden</span>
                        <button onClick={() => onUnhide(r.id)} style={{ pointerEvents: "auto", background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 6, padding: "4px 14px", color: "rgba(255,255,255,0.7)", fontSize: 12, cursor: "pointer" }}>Click to show</button>
                      </div>
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const CommentCard = React.memo(CommentCardInner);
