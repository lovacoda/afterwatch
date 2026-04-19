// app/title/[type]/[id]/page.tsx
"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "../../../AuthContext";
import { CommentCard } from "./CommentCard";
import { CommentInput } from "./CommentInput";
import { showRateLimitToast } from "../../../RateLimitToast";

type TitleData = {
  title: string;
  release_date: string;
  rating: number;
  poster: string | null;
  backdrop: string | null;
  genres: string[];
  overview: string;
};


type SeasonInfo = {
  season_number: number;
  name: string;
  episode_count: number;
  poster: string | null;
};

type EpisodeInfo = {
  episode_number: number;
  name: string;
  still: string | null;
  overview: string;
};

type CommentUser = {
  username: string;
  avatarUrl?: string;
};

type Comment = {
  id: number;
  text: string;
  createdAt: string;
  likes?: number;
  user: CommentUser;
  parentId?: number | null;
  replies?: Comment[];
};

type CurrentUser = {
  username: string;
  avatarUrl?: string;
};

const COMMENT_AVATAR_SIZE = 42;
const REPLY_AVATAR_SIZE = 38;

const EPISODE_STILL_HEIGHT = 180; 
const EPISODE_OVERVIEW_MAX_HEIGHT = 260;

export default function TitlePage() {
  const replyInputRef = useRef<HTMLInputElement | null>(null);

  const params = useParams();
  const router = useRouter();

  const typeParam = (params as any).type;
  const idParam = (params as any).id;

  const type = Array.isArray(typeParam) ? typeParam[0] : typeParam;
  const id = Array.isArray(idParam) ? idParam[0] : idParam;

  const [data, setData] = useState<TitleData | null | undefined>(undefined);

  const [seasons, setSeasons] = useState<SeasonInfo[]>([]);
  const [episodes, setEpisodes] = useState<EpisodeInfo[]>([]);
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null);
  const [selectedEpisode, setSelectedEpisode] = useState<number | null>(null);
  const [backdropOverride, setBackdropOverride] = useState<string | null>(null);

  const [comments, setComments] = useState<Comment[]>([]);
  const [likedMap, setLikedMap] = useState<{ [id: number]: boolean }>({});
  const [replyingToId, setReplyingToId] = useState<number | null>(null);
  const [replyAnchorId, setReplyAnchorId] = useState<number | null>(null); // which reply the input appears after (null = root level)
  const [replyText, setReplyText] = useState("");

  const [menuFor, setMenuFor] = useState<{ type: "root" | "reply"; id: number } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ type: "root" | "reply"; id: number } | null>(null);
  const [editText, setEditText] = useState("");

  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [sortMode, setSortMode] = useState<"recent" | "liked">("recent");


  const sortRef = useRef<HTMLDivElement | null>(null);
  const { user } = useAuth();
  const [isMobile, setIsMobile] = useState(false);
  const [showEpisodeSheet, setShowEpisodeSheet] = useState(false);
  const [hiddenComments, setHiddenComments] = useState<Set<number>>(new Set());
  const [reportedComments, setReportedComments] = useState<Set<number>>(new Set());
  const [visibleCount, setVisibleCount] = useState(25);
  const [reportSubMenu, setReportSubMenu] = useState<number | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    function check() { setIsMobile(window.innerWidth <= 900); }
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  const me: CurrentUser | null = user
    ? { username: user.username, avatarUrl: user.avatarUrl }
    : null;

  const renderAvatar = (
    _username?: string,
    avatarUrl?: string,
    size: number = COMMENT_AVATAR_SIZE
  ) => {
    const src = avatarUrl || "/default_pp.svg";
    return (
      <div style={{ width: size, height: size, borderRadius: "50%", overflow: "hidden", flexShrink: 0, backgroundColor: "#272727" }}>
        <img src={src} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} alt="" />
      </div>
    );
  };

  async function fetchEpisodesForSeason(seasonNumber: number, initialEpisode?: number | null) {
    if (!id || type !== "tv") return;
    try {
      const res = await fetch(
        `https://api.themoviedb.org/3/tv/${id}/season/${seasonNumber}?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}`
      );
      if (!res.ok) {
        setEpisodes([]);
        return;
      }
      const seasonData = await res.json();
      const mappedEpisodes: EpisodeInfo[] = (seasonData.episodes || []).map((ep: any) => ({
        episode_number: ep.episode_number,
        name: ep.name,
        still: ep.still_path ? `https://image.tmdb.org/t/p/w1280${ep.still_path}` : null,
        overview: ep.overview || "",
      }));

      setEpisodes(mappedEpisodes);
      setSelectedSeason(seasonNumber);

      if (initialEpisode) {
        setSelectedEpisode(initialEpisode);
        const ep = mappedEpisodes.find((e) => e.episode_number === initialEpisode);
        if (ep && ep.still) {
          setBackdropOverride(ep.still);
        } else {
          setBackdropOverride(null);
        }
      } else {
        setSelectedEpisode(null);
        setBackdropOverride(null);
      }
    } catch (e) {
      console.error("TMDB EPISODES FETCH ERROR", e);
      setEpisodes([]);
    }
  }

  useEffect(() => {
    if (replyingToId && replyInputRef.current) {
      replyInputRef.current.focus();
      replyInputRef.current.setSelectionRange(replyText.length, replyText.length);
    }
  }, [replyingToId, replyText]);

  useEffect(() => {
    async function loadData() {
      if (!id || !type) return;

      try {
        const res = await fetch(
          `https://api.themoviedb.org/3/${type}/${id}?api_key=${process.env.NEXT_PUBLIC_TMDB_API_KEY}`
        );

        if (!res.ok) {
          setData(null);
          return;
        }

        const tmdb = await res.json();

        if (!tmdb || tmdb.success === false) {
          setData(null);
          return;
        }
const mapped: TitleData = {
  title: tmdb.title || tmdb.name || "",
  release_date: tmdb.release_date || tmdb.first_air_date || "",
  rating: Math.round((tmdb.vote_average || 0) * 10) / 10,
  poster: tmdb.poster_path
    ? `https://image.tmdb.org/t/p/w500${tmdb.poster_path}`
    : null,
  backdrop: tmdb.backdrop_path
    ? `https://image.tmdb.org/t/p/w1280${tmdb.backdrop_path}`
    : null,
  genres: tmdb.genres?.map((g: any) => g.name) || [],
  overview: tmdb.overview || "", // BURAYA EKLE
};

        setData(mapped);

        if (type === "tv" && Array.isArray(tmdb.seasons)) {
          const mappedSeasons: SeasonInfo[] = tmdb.seasons
            .filter((s: any) => s.season_number > 0)
            .map((s: any) => ({
              season_number: s.season_number,
              name: s.name || `Season ${s.season_number}`,
              episode_count: s.episode_count || 0,
              poster: s.poster_path
                ? `https://image.tmdb.org/t/p/w500${s.poster_path}`
                : null,
            }))
            .sort((a: SeasonInfo, b: SeasonInfo) => a.season_number - b.season_number);

          setSeasons(mappedSeasons);

          if (mappedSeasons.length > 0) {
            fetchEpisodesForSeason(mappedSeasons[0].season_number, 1);
          }
        } else {
          setSeasons([]);
          setEpisodes([]);
          setSelectedSeason(null);
          setSelectedEpisode(null);
          setBackdropOverride(null);
        }
      } catch (e) {
        console.error("TMDB FETCH ERROR", e);
        setData(null);
      }
    }

    loadData();
  }, [id, type]);

  useEffect(() => {
    async function loadComments() {
      if (!id || !type) return;

      let url = `/api/comments?type=${type}&id=${id}`;

      if (type === "tv") {
        if (!selectedSeason || !selectedEpisode) {
          setComments([]);
          return;
        }
        url += `&season=${selectedSeason}&episode=${selectedEpisode}`;
      }

      const res = await fetch(url, { credentials: "include" });
      const data = await res.json();

      if (!data.ok) {
        setComments([]);
        return;
      }

      const flat: Comment[] = data.comments || [];

      // Initialize likedMap and hiddenComments from server data
      const newLikedMap: { [id: number]: boolean } = {};
      const newHidden = new Set<number>();
      flat.forEach((c) => {
        if ((c as any).likedByMe) newLikedMap[c.id] = true;
        if ((c as any).hiddenByMe) newHidden.add(c.id);
      });
      setLikedMap(newLikedMap);
      setHiddenComments(newHidden);

      const byId = new Map<number, Comment>();
      const idSet = new Set<number>();

      flat.forEach((c) => {
        idSet.add(c.id);
        byId.set(c.id, { ...c, replies: [] });
      });

      const roots: Comment[] = [];

      flat.forEach((c) => {
        const parentId = c.parentId;
        const node = byId.get(c.id)!;

        if (parentId && idSet.has(parentId)) {
          const parent = byId.get(parentId)!;
          if (!parent.replies) parent.replies = [];
          parent.replies.push(node);
        } else if (!parentId) {
          roots.push(node);
        }
      });

      setComments(roots);
      setVisibleCount(25);
    }

    loadComments();
  }, [id, type, selectedSeason, selectedEpisode]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (!sortMenuOpen) return;
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [sortMenuOpen]);

  useEffect(() => {
    if (!menuFor) return;
    function handleMouseDown(e: MouseEvent) {
      if (e.target instanceof Element && e.target.closest('[data-menu-popup]')) return;
      setMenuFor(null); setReportSubMenu(null); setConfirmDelete(null);
    }
    function handleEsc(e: KeyboardEvent) { if (e.key === "Escape") { setMenuFor(null); setReportSubMenu(null); setConfirmDelete(null); } }
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [menuFor]);

  const handleEpisodeClick = (ep: EpisodeInfo) => {
    setSelectedEpisode(ep.episode_number);
    if (ep.still) {
      setBackdropOverride(ep.still);
    } else {
      setBackdropOverride(null);
    }

  };

  const deleteCommentLocally = (targetId: number, list: Comment[]): Comment[] =>
    list
      .filter((c) => c.id !== targetId)
      .map((c) => ({
        ...c,
        replies: c.replies ? deleteCommentLocally(targetId, c.replies) : c.replies,
      }));

  async function deleteComment(commentId: number) {
    const res = await fetch(`/api/comments?id=${commentId}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok) return;
    setComments((prev) => deleteCommentLocally(commentId, prev));
  }

  const toggleLike = async (commentId: number) => {
    if (!me) {
      window.dispatchEvent(new Event("afterwatch_open_login"));
      return;
    }
    // Optimistic update
    setLikedMap((prev) => ({ ...prev, [commentId]: !prev[commentId] }));
    setComments((prev) => updateLikeCount(prev, commentId, !likedMap[commentId]));

    try {
      const res = await fetch("/api/likes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ commentId }),
      });
      if (res.status === 429) {
        showRateLimitToast("Too many likes. Slow down a bit.");
        setLikedMap((prev) => ({ ...prev, [commentId]: !prev[commentId] }));
        return;
      }
      const data = await res.json();
      if (data.ok) {
        // Sync actual count from server
        setComments((prev) => setLikeCount(prev, commentId, data.count));
        setLikedMap((prev) => ({ ...prev, [commentId]: data.liked }));
      } else {
        // Revert on error
        setLikedMap((prev) => ({ ...prev, [commentId]: !prev[commentId] }));
      }
    } catch {
      setLikedMap((prev) => ({ ...prev, [commentId]: !prev[commentId] }));
    }
  };

  const hideComment = async (commentId: number) => {
    // Optimistic update
    setHiddenComments((prev) => new Set(prev).add(commentId));
    try {
      await fetch("/api/hidden", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ commentId }),
      });
    } catch {
      // Revert on error
      setHiddenComments((prev) => { const s = new Set(prev); s.delete(commentId); return s; });
    }
  };

  const unhideComment = async (commentId: number) => {
    setHiddenComments((prev) => { const s = new Set(prev); s.delete(commentId); return s; });
    try {
      await fetch("/api/hidden", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ commentId }),
      });
    } catch {
      setHiddenComments((prev) => new Set(prev).add(commentId));
    }
  };

  function updateLikeCount(list: Comment[], targetId: number, isLiking: boolean): Comment[] {
    return list.map((c) => {
      if (c.id === targetId) return { ...c, likes: (c.likes ?? 0) + (isLiking ? 1 : -1) };
      if (c.replies?.length) return { ...c, replies: updateLikeCount(c.replies, targetId, isLiking) };
      return c;
    });
  }

  function setLikeCount(list: Comment[], targetId: number, count: number): Comment[] {
    return list.map((c) => {
      if (c.id === targetId) return { ...c, likes: count };
      if (c.replies?.length) return { ...c, replies: setLikeCount(c.replies, targetId, count) };
      return c;
    });
  }

  const handleSend = useCallback(async (text: string) => {
    if (!text) return;

    const payload: any = { type, id, text };

    if (type === "tv" && selectedSeason && selectedEpisode) {
      payload.season = selectedSeason;
      payload.episode = selectedEpisode;
    }

    const res = await fetch("/api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });

    if (res.status === 429) {
      showRateLimitToast("You're commenting too fast. Slow down a bit.");
      return;
    }

    const data = await res.json();

    if (data.ok && data.comment) {
      setComments((prev) => [data.comment, ...prev]);
    }
  }, [type, id, selectedSeason, selectedEpisode]);

  const handleReplySend = async () => {
    if (!replyingToId || !replyText.trim()) return;

    let finalText = replyText.trim();
    if (replyAnchorId !== null) {
      const parentReply = comments.flatMap((c) => c.replies || []).find((r) => r.id === replyAnchorId);
      if (parentReply?.user?.username) {
        finalText = `@${parentReply.user.username} ${finalText}`;
      }
    } else {
      const rootComment = comments.find((c) => c.id === replyingToId);
      if (rootComment?.user?.username) {
        finalText = `@${rootComment.user.username} ${finalText}`;
      }
    }

    const payload: any = {
      type,
      id,
      text: finalText,
      parentId: replyingToId,
      notifyCommentId: replyAnchorId ?? replyingToId,
    };

    if (type === "tv" && selectedSeason && selectedEpisode) {
      payload.season = selectedSeason;
      payload.episode = selectedEpisode;
    }

    const res = await fetch("/api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });

    if (res.status === 429) {
      showRateLimitToast("You're commenting too fast. Slow down a bit.");
      return;
    }

    const data = await res.json();

    if (data.ok && data.comment) {
      setComments((prev) =>
        prev.map((c) =>
          c.id === replyingToId
            ? {
                ...c,
                replies: [...(c.replies || []), data.comment],
              }
            : c
        )
      );
      setReplyText("");
      setReplyingToId(null);
      setReplyAnchorId(null);
    }
  };

  const updateCommentTextInTree = (
    targetId: number,
    newText: string,
    list: Comment[]
  ): Comment[] =>
    list.map((c) => {
      if (c.id === targetId) {
        return { ...c, text: newText };
      }
      if (c.replies && c.replies.length > 0) {
        return {
          ...c,
          replies: updateCommentTextInTree(targetId, newText, c.replies),
        };
      }
      return c;
    });

  const handleEditSave = async () => {
    if (!editing || !editText.trim()) return;

    const payload = { id: editing.id, text: editText.trim() };

    const res = await fetch("/api/comments", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (data.ok && data.comment) {
      const updatedText = data.comment.text ?? payload.text;
      setComments((prev) => updateCommentTextInTree(editing.id, updatedText, prev));
      setEditing(null);
      setEditText("");
    }
  };

  const handleUserClick = useCallback((username?: string) => {
    if (!username) return;
    router.push(`/user/${encodeURIComponent(username)}`);
  }, [router]);

  const handleMenuOpen = useCallback((id: number, menuType: "root" | "reply") => {
    setMenuFor((prev) =>
      prev && prev.type === menuType && prev.id === id ? null : { type: menuType, id }
    );
    setReportSubMenu(null);
  }, []);

  const handleMenuClose = useCallback(() => {
    setMenuFor(null);
    setReportSubMenu(null);
    setConfirmDelete(null);
  }, []);

  const handleSetConfirmDelete = useCallback((id: number | null) => {
    setConfirmDelete(id);
  }, []);

  const handleHide = useCallback((commentId: number) => hideComment(commentId), []);
  const handleUnhide = useCallback((commentId: number) => unhideComment(commentId), []);

  const handleReport = useCallback((id: number, reason: string) => {
    setReportedComments((p) => new Set(p).add(id));
    fetch("/api/reports", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentId: id, reason }),
    }).then((res) => {
      if (res.status === 429) {
        showRateLimitToast("Too many reports. Please try again later.");
      }
    });
  }, []);

  const handleSetReportSubMenu = useCallback((id: number | null) => {
    setReportSubMenu(id);
  }, []);

  const handleStartReply = useCallback((commentId: number, anchorId: number | null) => {
    setReplyingToId(commentId);
    setReplyAnchorId(anchorId);
    setReplyText("");
  }, []);

  const handleCancelReply = useCallback(() => {
    setReplyingToId(null);
    setReplyAnchorId(null);
    setReplyText("");
  }, []);

  const handleReplyTextChange = useCallback((text: string) => {
    setReplyText(text);
  }, []);

  const handleStartEdit = useCallback((id: number, editType: "root" | "reply", text: string) => {
    setEditing({ type: editType, id });
    setEditText(text);
  }, []);

  const handleEditTextChange = useCallback((text: string) => {
    setEditText(text);
  }, []);

  const handleEditCancel = useCallback(() => {
    setEditing(null);
    setEditText("");
  }, []);

  if (data === undefined) {
    return (
      <div
        style={{
          background: "#07080A",
          minHeight: "100vh",
          color: "#fff",
          padding: isMobile ? 20 : 40,
          fontFamily: "Inter, sans-serif",
        }}
      >
        Loading...
      </div>
    );
  }

  if (data === null) {
    return (
      <div
        style={{
          background: "#07080A",
          minHeight: "100vh",
          color: "#fff",
          padding: isMobile ? 20 : 40,
          fontFamily: "Inter, sans-serif",
        }}
      >
        Not found
      </div>
    );
  }

  const backdropToUse = backdropOverride || data.backdrop;

  const selectedEpisodeData =
    type === "tv" && selectedEpisode
      ? episodes.find((e) => e.episode_number === selectedEpisode)
      : undefined;
  const selectedEpisodeName = selectedEpisodeData?.name;

const shouldShowEpisodePanel = type === "tv" && !!selectedEpisodeData;
const shouldShowGeneralPanel =
  (!!data?.overview && type !== "tv") ||
  (!!data?.overview && type === "tv" && (!selectedSeason || !selectedEpisode));

  const totalComments = comments.reduce(
    (sum, c) => sum + 1 + (c.replies ? c.replies.length : 0),
    0
  );

  const episodeSelectionRequired =
    type === "tv" && (!selectedSeason || !selectedEpisode);


  const sortedRootComments = (() => {
    const arr = [...comments];
    if (sortMode === "liked") {
      arr.sort((a, b) => {
        const likesA = (a.likes ?? 0) + (likedMap[a.id] ? 1 : 0);
        const likesB = (b.likes ?? 0) + (likedMap[b.id] ? 1 : 0);
        if (likesB !== likesA) return likesB - likesA;
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });
    } else {
      arr.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return arr;
  })();

  return (
    <div
      className="title-root"
      style={{
        minHeight: isMobile ? "calc(100vh - 56px)" : "calc(100vh - 70px)",
        width: "100%",
        maxWidth: "100vw",
        overflowX: "hidden",
        background: "#07080A",
        color: "#E5E7EB",
        fontFamily: "Inter, sans-serif",
        position: "relative",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <style>{`
        body {
          scrollbar-width: thin;
          scrollbar-color: rgba(125,132,145,0.9) transparent;
        }

        body::-webkit-scrollbar {
          width: 9px;
        }
        body::-webkit-scrollbar-track {
          background: rgba(20,22,28,0.95);
          border-radius: 999px;
        }
        body::-webkit-scrollbar-thumb {
          background: rgba(125,132,145,0.92);
          border-radius: 999px;
        }
        body::-webkit-scrollbar-thumb:hover {
          background: rgba(155,162,175,0.96);
        }

        .seasons-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(148,163,184,0.9) transparent;
        }

        .seasons-scroll::-webkit-scrollbar {
          width: 7px;
        }

        .seasons-scroll::-webkit-scrollbar-track {
          background: transparent;
        }

        .seasons-scroll::-webkit-scrollbar-thumb {
          background: rgba(148,163,184,0.85);
          border-radius: 999px;
        }

        .seasons-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(191,198,211,0.95);
        }

        @media (max-width: 1200px) {
          .title-layout {
            flex-direction: column;
            gap: 20px;
          }
          .title-poster {
            margin: 0 auto;
          }
          .title-main-row {
            flex-direction: column;
          }
        }
        @media (max-width: 900px) {
          .title-width-container {
            width: 95% !important;
            margin-left: auto !important;
            margin-right: auto !important;
          }
          .title-sidebar {
            width: 100% !important;
            min-width: 0 !important;
          }
        }
      `}</style>

      <div
        style={{
          position: "fixed",
          top: isMobile ? 56 : 70,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundImage: backdropToUse ? `url(${backdropToUse})` : "",
          backgroundSize: "cover",
          backgroundPosition: "center",
          opacity: 0.22,
          filter: "blur(12px)",
          pointerEvents: "none",
        }}
      />

      <div
        className="title-width-container"
        style={{
          position: "relative",
          width: isMobile ? "95%" : "72%",
          margin: "0 auto",
          paddingTop: isMobile ? 20 : 44,
          paddingBottom: 12,
        }}
      >
        <div
          style={{
            textAlign: "center",
            marginBottom: 10,
          }}
        >
          <div
            style={{
              fontSize: isMobile ? 24 : 38,
              fontWeight: 800,
              letterSpacing: 0.4,
              lineHeight: 1.2,
            }}
          >
            {data.title}
          </div>

          {!isMobile && (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: 10,
                opacity: 0.7,
                fontSize: 13,
                marginTop: 6,
                flexWrap: "wrap",
              }}
            >
              {data.genres.map((g, i) => (
                <span key={i}>{g}</span>
              ))}
            </div>
          )}

          <div
            style={{
              marginTop: 6,
              fontSize: 13,
              opacity: 0.8,
            }}
          >
            ⭐ {data.rating} / 10{" "}
            {data.release_date ? `· ${data.release_date.slice(0, 4)}` : ""}
          </div>

          {type === "tv" && !isMobile && (
            <div
              style={{
                marginTop: 4,
                fontSize: 12,
                opacity: selectedSeason && selectedEpisode ? 0.75 : 0,
                minHeight: 18,
              }}
            >
              {selectedSeason && selectedEpisode ? (
                <>
                  Season {selectedSeason} · Episode {selectedEpisode}
                  {selectedEpisodeName ? ` – ${selectedEpisodeName}` : ""}
                </>
              ) : (
                <>Season · Episode</>
              )}
            </div>
          )}
        </div>
      </div>

      <div
        className="title-layout title-width-container"
        style={{
          position: "relative",
          width: isMobile ? "95%" : "72%",
          marginLeft: "auto",
          marginRight: "auto",
          flex: 1,
          display: "flex",
          flexDirection: isMobile ? "column" : undefined,
          gap: isMobile ? 16 : 28,
          alignItems: "stretch",
          paddingBottom: 30,
          paddingTop: 0,
        }}
      >
{!isMobile && (data.poster || shouldShowEpisodePanel || shouldShowGeneralPanel) && (
  <div
    className="title-sidebar"
    style={{
      width: isMobile ? "100%" : 320,
      minWidth: isMobile ? 0 : 260,
      alignSelf: "flex-start",
      display: "flex",
      flexDirection: "column",
      gap: 8,
    }}
  >
    {data.poster && !isMobile && (
      <div
        className="title-poster"
        style={{
          width: "100%",
          borderRadius: 16,
          overflow: "hidden",
          boxShadow: "0 0 26px rgba(0,0,0,0.8)",
          border: "1px solid rgba(255,255,255,0.2)",
          background: "#050608",
        }}
      >
        <img
          src={data.poster}
          style={{
            width: "100%",
            display: "block",
            objectFit: "cover",
          }}
        />
      </div>
    )}

    {shouldShowEpisodePanel && selectedEpisodeData && (
      <div
        style={{
          width: "100%",
          borderRadius: 16,
          overflow: "hidden",
          boxShadow: "0 0 26px rgba(0,0,0,0.8)",
          border: "1px solid rgba(255,255,255,0.2)",
          background: "#050608",
        }}
      >
        <div
          style={{
            padding: "14px 14px 18px",
            background: "rgba(7,8,11,0.96)",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          {selectedEpisodeData.still && (
            <div
              style={{
                width: "100%",
                height: EPISODE_STILL_HEIGHT,
                borderRadius: 10,
                overflow: "hidden",
                border: "1px solid rgba(148,163,184,0.45)",
              }}
            >
              <img
                src={selectedEpisodeData.still}
                alt={selectedEpisodeData.name || "Episode still"}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            </div>
          )}

          {selectedEpisodeData.name && (
            <div
              style={{
                fontSize: 14,
                fontWeight: 700,
                letterSpacing: 0.2,
                marginTop: 4,
                marginBottom: 4,
                opacity: 0.95,
              }}
            >
              {selectedEpisodeData.name}
            </div>
          )}

          {selectedEpisodeData.overview && (
            <div
              style={{
                fontSize: 12,
                lineHeight: 1.45,
                opacity: 0.85,
                maxHeight: EPISODE_OVERVIEW_MAX_HEIGHT,
                overflowY: "auto",
              }}
            >
              {selectedEpisodeData.overview}
            </div>
          )}
        </div>
      </div>
    )}

{shouldShowGeneralPanel && data.overview && (
  <div
    style={{
      width: "100%",
      borderRadius: 16,
      overflow: "hidden",
      boxShadow: "0 0 26px rgba(0,0,0,0.8)",
      border: "1px solid rgba(255,255,255,0.2)",
      background: "#050608",
    }}
  >
    <div
      style={{
        padding: "14px 14px 18px",
        background: "rgba(7,8,11,0.96)",
      }}
    >
      {data.title && (
        <div
          style={{
            fontSize: 14,
            fontWeight: 700,
            letterSpacing: 0.2,
            marginBottom: 10,
            opacity: 0.95,
          }}
        >
          {data.title}
        </div>
      )}

      <div
        style={{
          fontSize: 12,
          lineHeight: 1.45,
          opacity: 0.9,
          maxHeight: EPISODE_OVERVIEW_MAX_HEIGHT,
          overflowY: "auto",
        }}
      >
        {data.overview}
      </div>
    </div>
  </div>
)}

  </div>
)}



        <div
          className="title-main-row"
          style={{
            flex: 1,
            display: "flex",
            gap: 22,
            alignItems: "stretch",
          }}
        >
          {isMobile && type === "tv" && seasons.length > 0 && (
            <button
              onClick={() => setShowEpisodeSheet(true)}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
                marginBottom: 10,
                padding: "10px 14px",
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 10,
                color: "#fff",
                cursor: "pointer",
                fontSize: 13,
              }}
            >
              <span style={{ opacity: 0.9 }}>
                {selectedSeason && selectedEpisode
                  ? `S${selectedSeason} · E${selectedEpisode}`
                  : "Select episode"}
              </span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.6 }}>
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
          )}

          <div
            style={{
              flex: 1,
              background: "rgba(15,15,15,0.96)",
              borderRadius: 12,
              padding: isMobile ? "12px 12px 14px" : "16px 18px 18px",
              border: "1px solid rgba(255,255,255,0.08)",
              boxShadow: "0 0 18px rgba(0,0,0,0.55)",
              display: "flex",
              flexDirection: "column",
              minWidth: 0,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 18,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 600,
                    letterSpacing: 0.2,
                  }}
                >
                  {totalComments} Comments
                </div>
              </div>

              <div ref={sortRef} style={{ position: "relative" }}>
                <button
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    border: "none",
                    background: "transparent",
                    color: "#E5E7EB",
                    fontSize: 13,
                    cursor: "pointer",
                    padding: "4px 6px",
                  }}
                  onClick={() => setSortMenuOpen((prev) => !prev)}
                >
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      gap: 2,
                    }}
                  >
                    <span
                      style={{
                        width: 16,
                        height: 2,
                        borderRadius: 999,
                        background: "rgba(229,231,235,0.9)",
                      }}
                    />
                    <span
                      style={{
                        width: 11,
                        height: 2,
                        borderRadius: 999,
                        background: "rgba(229,231,235,0.9)",
                      }}
                    />
                    <span
                      style={{
                        width: 7,
                        height: 2,
                        borderRadius: 999,
                        background: "rgba(229,231,235,0.9)",
                      }}
                    />
                  </div>
                  <span style={{ opacity: 0.9 }}>Sort by</span>
                </button>
                {sortMenuOpen && (
                  <div
                    style={{
                      position: "absolute",
                      right: 0,
                      marginTop: 4,
                      background: "#18181b",
                      borderRadius: 6,
                      border: "1px solid rgba(255,255,255,0.12)",
                      boxShadow: "0 8px 20px rgba(0,0,0,0.8)",
                      padding: "4px 0",
                      zIndex: 20,
                      minWidth: 140,
                    }}
                  >
                    <button
                      onClick={() => {
                        setSortMode("liked");
                        setSortMenuOpen(false);
                        setVisibleCount(25);
                      }}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "6px 12px",
                        border: "none",
                        background: "transparent",
                        fontSize: 13,
                        color: "#F9FAFB",
                        cursor: "pointer",
                        fontWeight: sortMode === "liked" ? 600 : 400,
                      }}
                    >
                      Most liked
                    </button>
                    <button
                      onClick={() => {
                        setSortMode("recent");
                        setSortMenuOpen(false);
                        setVisibleCount(25);
                      }}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "6px 12px",
                        border: "none",
                        background: "transparent",
                        fontSize: 13,
                        color: "#F9FAFB",
                        cursor: "pointer",
                        fontWeight: sortMode === "recent" ? 600 : 400,
                      }}
                    >
                      Most recent
                    </button>
                  </div>
                )}
              </div>
            </div>

            {!me ? (
              <div style={{ position: "relative", marginBottom: 10 }}>
                <div style={{ display: "flex", gap: 12, filter: "blur(1.2px)", pointerEvents: "none", userSelect: "none" }}>
                  {renderAvatar(undefined, undefined, COMMENT_AVATAR_SIZE)}
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                    <input
                      placeholder="Add a public comment…"
                      readOnly
                      style={{ border: "none", borderBottom: "1px solid rgba(255,255,255,0.3)", background: "transparent", padding: "6px 0", fontSize: 16, color: "#F9FAFB", outline: "none" }}
                    />
                  </div>
                </div>
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", paddingBottom: 28 }}>
                  <button
                    onClick={() => window.dispatchEvent(new Event("afterwatch_open_login"))}
                    style={{
                      border: "none",
                      background: "#6b7280",
                      color: "#fff",
                      fontSize: 13,
                      fontWeight: 600,
                      padding: "8px 22px",
                      borderRadius: 20,
                      cursor: "pointer",
                    }}
                  >
                    Login
                  </button>
                </div>
              </div>
            ) : (
              <CommentInput
                isTv={type === "tv"}
                episodeSelectionRequired={episodeSelectionRequired}
                avatarNode={renderAvatar(me?.username, me?.avatarUrl, COMMENT_AVATAR_SIZE)}
                onSend={handleSend}
              />
            )}

            <div
              style={{
                marginTop: 10,
              }}
            >
              {sortedRootComments.length === 0 && (
                <div
                  style={{
                    fontSize: 13,
                    opacity: 0.7,
                    paddingTop: 6,
                  }}
                >
                  No comments yet.
                </div>
              )}

              {sortedRootComments.slice(0, visibleCount).map((c) => {
                const isReplyOpen = replyingToId === c.id;
                const isEditingThis = editing?.type === 'root' && editing?.id === c.id;
                const isEditingReply = editing?.type === 'reply';
                return (
                  <CommentCard
                    key={c.id}
                    comment={c}
                    me={me}
                    isMobile={isMobile}
                    isLiked={likedMap[c.id] ?? false}
                    isHidden={hiddenComments.has(c.id)}
                    isMenuOpen={!!(menuFor?.type === 'root' && menuFor?.id === c.id)}
                    isEditingThis={isEditingThis}
                    isReplyOpen={isReplyOpen}
                    editText={isEditingThis ? editText : ''}
                    replyText={isReplyOpen ? replyText : ''}
                    replyAnchorId={isReplyOpen ? replyAnchorId : null}
                    replyInputRef={replyInputRef}
                    likedMap={likedMap}
                    hiddenComments={hiddenComments}
                    reportedComments={reportedComments}
                    reportSubMenuId={reportSubMenu}
                    replyMenuOpenId={menuFor?.type === 'reply' ? menuFor.id : null}
                    replyEditingId={editing?.type === 'reply' ? editing.id : null}
                    replyEditText={isEditingReply ? editText : ''}
                    onMenuOpen={handleMenuOpen}
                    onMenuClose={handleMenuClose}
                    onDelete={deleteComment}
                    onSetConfirmDelete={handleSetConfirmDelete}
                    onToggleLike={toggleLike}
                    onHide={handleHide}
                    onUnhide={handleUnhide}
                    onReport={handleReport}
                    onSetReportSubMenu={handleSetReportSubMenu}
                    onStartReply={handleStartReply}
                    onCancelReply={handleCancelReply}
                    onReplyTextChange={handleReplyTextChange}
                    onReplySend={handleReplySend}
                    onStartEdit={handleStartEdit}
                    onEditTextChange={handleEditTextChange}
                    onEditSave={handleEditSave}
                    onEditCancel={handleEditCancel}
                    onUserClick={handleUserClick}
                  />
                );
              })}

              {visibleCount < sortedRootComments.length && (
                <div style={{ display: "flex", justifyContent: "center", marginTop: 16, marginBottom: 8 }}>
                  <button
                    onClick={() => setVisibleCount((prev) => prev + 25)}
                    style={{
                      background: "rgba(255,255,255,0.06)",
                      border: "1px solid rgba(255,255,255,0.12)",
                      color: "#E5E7EB",
                      fontSize: 13,
                      fontWeight: 600,
                      padding: "10px 28px",
                      borderRadius: 20,
                      cursor: "pointer",
                    }}
                  >
                    Load more ({sortedRootComments.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </div>
          </div>

          {type === "tv" && seasons.length > 0 && !isMobile && (
            <div
              style={{
                width: isMobile ? "100%" : 320,
                background: "rgba(7,8,12,0.9)",
                borderRadius: 16,
                padding: "14px 16px",
                border: "1px solid rgba(255,255,255,0.10)",
                backdropFilter: "blur(10px)",
                boxShadow: "0 0 20px rgba(0,0,0,0.55)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
                minWidth: isMobile ? 0 : 260,
              }}
            >
              <div
                style={{
                  fontSize: 15,
                  letterSpacing: 0.3,
                  textTransform: "uppercase",
                  opacity: 0.85,
                }}
              >
                Episodes
              </div>
              <div
                style={{
                  fontSize: 12,
                  opacity: 0.6,
                  marginBottom: 4,
                }}
              >
                Select a season and episode to comment
              </div>

              <div
                style={{
                  fontSize: 12,
                  textTransform: "uppercase",
                  opacity: 0.7,
                  marginTop: 1,
                }}
              >
                Seasons
              </div>

              <div
                className="seasons-scroll"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  maxHeight: 120,
                  overflowY: "auto",
                  paddingRight: 6,
                }}
              >
                {seasons.map((s) => (
                  <button
                    key={s.season_number}
                    onClick={() => fetchEpisodesForSeason(s.season_number, 1)}
                    style={{
                      padding: "6px 10px",
                      borderRadius: 999,
                      border:
                        selectedSeason === s.season_number
                          ? "1px solid rgba(255,255,255,0.95)"
                          : "1px solid rgba(255,255,255,0.24)",
                      background:
                        selectedSeason === s.season_number
                          ? "linear-gradient(135deg, rgba(255,255,255,0.18), rgba(255,255,255,0.06))"
                          : "rgba(11,12,16,0.9)",
                      color: "#fff",
                      fontSize: 12,
                      cursor: "pointer",
                      transition: "all 0.15s ease-out",
                      whiteSpace: "nowrap",
                    }}
                  >
                    S{s.season_number}
                  </button>
                ))}
              </div>

              <div
                style={{
                  fontSize: 12,
                  textTransform: "uppercase",
                  opacity: 0.7,
                  marginTop: 8,
                }}
              >
                Episodes
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  flex: 1,
                  overflowY: "auto",
                  paddingRight: 4,
                }}
              >
                {episodes.map((ep) => (
                  <div
                    key={ep.episode_number}
                    onClick={() => handleEpisodeClick(ep)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "6px 14px",
                      borderRadius: 999,
                      border:
                        selectedEpisode === ep.episode_number
                          ? "1px solid rgba(255,255,255,0.95)"
                          : "1px solid rgba(255,255,255,0.14)",
                      background:
                        selectedEpisode === ep.episode_number
                          ? "linear-gradient(90deg, rgba(255,255,255,0.16), rgba(255,255,255,0.02))"
                          : "rgba(11,12,16,0.94)",
                      cursor: "pointer",
                      fontSize: 13,
                      transition: "all 0.15s ease-out",
                    }}
                  >
                    <span
                      style={{
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        opacity: 0.9,
                      }}
                    >
                      E{ep.episode_number} · {ep.name}
                    </span>
                  </div>
                ))}

                {episodes.length === 0 && (
                  <div
                    style={{
                      fontSize: 13,
                      opacity: 0.6,
                      padding: "4px 2px",
                    }}
                  >
                    No episodes to show for this season.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {showEpisodeSheet && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 200,
            background: "rgba(0,0,0,0.6)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            padding: "0 12px 20px",
          }}
          onMouseDown={() => setShowEpisodeSheet(false)}
        >
          <div
            style={{
              background: "#111318",
              borderRadius: 16,
              border: "1px solid rgba(255,255,255,0.12)",
              padding: "16px 16px 20px",
              maxHeight: "72vh",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ fontSize: 15, fontWeight: 700, opacity: 0.9 }}>Select Episode</span>
              <button
                onClick={() => setShowEpisodeSheet(false)}
                style={{ background: "none", border: "none", color: "#fff", opacity: 0.5, cursor: "pointer", fontSize: 22, lineHeight: 1 }}
              >×</button>
            </div>

            <div style={{ fontSize: 11, textTransform: "uppercase", opacity: 0.5, letterSpacing: 0.5 }}>Seasons</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {seasons.map((s) => (
                <button
                  key={s.season_number}
                  onClick={() => fetchEpisodesForSeason(s.season_number, 1)}
                  style={{
                    padding: "6px 14px",
                    borderRadius: 999,
                    border: selectedSeason === s.season_number ? "1px solid rgba(255,255,255,0.95)" : "1px solid rgba(255,255,255,0.24)",
                    background: selectedSeason === s.season_number ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.05)",
                    color: "#fff",
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  S{s.season_number}
                </button>
              ))}
            </div>

            <div style={{ fontSize: 11, textTransform: "uppercase", opacity: 0.5, letterSpacing: 0.5 }}>Episodes</div>
            <div style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
              {episodes.map((ep) => (
                <div
                  key={ep.episode_number}
                  onClick={() => { handleEpisodeClick(ep); setShowEpisodeSheet(false); }}
                  style={{
                    padding: "9px 14px",
                    borderRadius: 10,
                    border: selectedEpisode === ep.episode_number ? "1px solid rgba(255,255,255,0.9)" : "1px solid rgba(255,255,255,0.1)",
                    background: selectedEpisode === ep.episode_number ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.03)",
                    cursor: "pointer",
                    fontSize: 13,
                    opacity: 0.9,
                  }}
                >
                  E{ep.episode_number} · {ep.name}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {confirmDelete !== null && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(0,0,0,0.55)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
          }}
          onMouseDown={() => setConfirmDelete(null)}
        >
          <div
            style={{
              background: "#111318",
              borderRadius: 16,
              border: "1px solid rgba(255,255,255,0.1)",
              padding: isMobile ? "24px 20px 18px" : "28px 28px 22px",
              width: isMobile ? "min(320px, 90vw)" : 320,
              boxShadow: "0 32px 64px rgba(0,0,0,0.85)",
              display: "flex",
              flexDirection: "column",
              gap: 20,
            }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 16, fontWeight: 650, color: "#F9FAFB" }}>Delete comment?</span>
              <span style={{ fontSize: 13, color: "rgba(255,255,255,0.45)", lineHeight: 1.5 }}>
                This comment will be permanently deleted. This action cannot be undone.
              </span>
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button
                onClick={() => { const id = confirmDelete; setConfirmDelete(null); deleteComment(id); }}
                style={{
                  padding: "8px 20px",
                  borderRadius: 8,
                  border: "none",
                  background: "#ef4444",
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Delete
              </button>
              <button
                onClick={() => setConfirmDelete(null)}
                style={{
                  padding: "8px 20px",
                  borderRadius: 8,
                  border: "1px solid rgba(255,255,255,0.12)",
                  background: "transparent",
                  color: "rgba(255,255,255,0.65)",
                  fontSize: 13,
                  cursor: "pointer",
                  fontWeight: 500,
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
