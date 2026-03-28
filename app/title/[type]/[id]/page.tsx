// app/title/[type]/[id]/page.tsx
"use client";

import React, { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "../../../AuthContext";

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

type AvatarCrop = {
  scale: number;
  x: number;
  y: number;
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

const CROP_SIZE = 260;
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
  const [newComment, setNewComment] = useState("");
  const [likedMap, setLikedMap] = useState<{ [id: number]: boolean }>({});
  const [replyingToId, setReplyingToId] = useState<number | null>(null);
  const [replyAnchorId, setReplyAnchorId] = useState<number | null>(null); // which reply the input appears after (null = root level)
  const [replyText, setReplyText] = useState("");

  const [avatarCropMap, setAvatarCropMap] = useState<{ [username: string]: AvatarCrop }>({});
  const [menuFor, setMenuFor] = useState<{ type: "root" | "reply"; id: number } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ type: "root" | "reply"; id: number } | null>(null);
  const [editText, setEditText] = useState("");

  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [sortMode, setSortMode] = useState<"recent" | "liked">("recent");

  const [isCommentFocused, setIsCommentFocused] = useState(false);

  const sortRef = useRef<HTMLDivElement | null>(null);
  const { user } = useAuth();
  const [isMobile, setIsMobile] = useState(false);
  const [hiddenComments, setHiddenComments] = useState<Set<number>>(new Set());
  const [reportedComments, setReportedComments] = useState<Set<number>>(new Set());
  const [reportSubMenu, setReportSubMenu] = useState<number | null>(null);

  useEffect(() => {
    function check() { setIsMobile(window.innerWidth <= 900); }
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  const me: CurrentUser | null = user
    ? { username: user.username, avatarUrl: user.avatarUrl }
    : null;

  const getDefaultCrop = (): AvatarCrop => {
    const s = 1.2;
    const centerOffset = (CROP_SIZE - CROP_SIZE * s) / 2;
    return { scale: s, x: centerOffset, y: centerOffset };
  };

  const ensureAvatarCrop = (username: string) => {
    setAvatarCropMap((prev) => {
      if (!username || prev[username]) return prev;
      let crop = getDefaultCrop();
      try {
        const stored = window.localStorage.getItem("afterwatch_avatarCrop_" + username);
        if (stored) {
          const parsed = JSON.parse(stored);
          const scale = typeof parsed.scale === "number" ? parsed.scale : 1.2;
          const x =
            typeof parsed.x === "number" ? parsed.x : (CROP_SIZE - CROP_SIZE * scale) / 2;
          const y =
            typeof parsed.y === "number" ? parsed.y : (CROP_SIZE - CROP_SIZE * scale) / 2;
          crop = { scale, x, y };
        }
      } catch {
        crop = getDefaultCrop();
      }
      return { ...prev, [username]: crop };
    });
  };

  const renderAvatar = (
    username?: string,
    avatarUrl?: string,
    size: number = COMMENT_AVATAR_SIZE
  ) => {
    const src = avatarUrl || "/default_pp.svg";
    let crop = username ? avatarCropMap[username] : undefined;
    if (!crop) {
      crop = getDefaultCrop();
    }
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          background: "#272727",
          position: "relative",
          overflow: "hidden",
          flexShrink: 0,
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
            transform: `translate(-50%, -50%) scale(${size / CROP_SIZE})`,
            transformOrigin: "center center",
            backgroundImage: `url(${src})`,
            backgroundRepeat: "no-repeat",
            backgroundSize: `${crop.scale * 100}% auto`,
            backgroundPosition: `${crop.x}px ${crop.y}px`,
          }}
        />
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
            }));

          setSeasons(mappedSeasons);

          if (mappedSeasons.length > 0) {
            let initialSeason = mappedSeasons[0].season_number;
            let initialEpisode: number | null = null;

            try {
              const stored = window.localStorage.getItem(
                `afterwatch_selected_${type}_${id}`
              );
              if (stored) {
                const parsed = JSON.parse(stored);
                if (
                  typeof parsed.season === "number" &&
                  mappedSeasons.some((s) => s.season_number === parsed.season)
                ) {
                  initialSeason = parsed.season;
                  if (typeof parsed.episode === "number") {
                    initialEpisode = parsed.episode;
                  }
                }
              }
            } catch {
              // ignore
            }

            fetchEpisodesForSeason(initialSeason, initialEpisode);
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
    }

    loadComments();
  }, [id, type, selectedSeason, selectedEpisode]);

  useEffect(() => {
    if (me?.username) {
      ensureAvatarCrop(me.username);
    }
  }, [me?.username]);


  useEffect(() => {
    const unique = new Set<string>();
    comments.forEach((c) => {
      if (c.user?.username) unique.add(c.user.username);
      (c.replies || []).forEach((r) => {
        if (r.user?.username) unique.add(r.user.username);
      });
    });
    unique.forEach((u) => ensureAvatarCrop(u));
  }, [comments]);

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
    function handleClick() { setMenuFor(null); setReportSubMenu(null); setConfirmDelete(null); }
    function handleEsc(e: KeyboardEvent) { if (e.key === "Escape") { setMenuFor(null); setReportSubMenu(null); setConfirmDelete(null); } }
    document.addEventListener("click", handleClick);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("click", handleClick);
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

    if (type && id && selectedSeason) {
      try {
        window.localStorage.setItem(
          `afterwatch_selected_${type}_${id}`,
          JSON.stringify({
            season: selectedSeason,
            episode: ep.episode_number,
          })
        );
      } catch {
      }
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

  const handleSend = async () => {
    if (!newComment.trim()) return;

    const payload: any = {
      type,
      id,
      text: newComment.trim(),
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

    const data = await res.json();

    if (data.ok && data.comment) {
      setComments((prev) => [data.comment, ...prev]);
      setNewComment("");
      setIsCommentFocused(false);
    }
  };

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

  const handleUserClick = (username?: string) => {
    if (!username) return;
    router.push(`/user/${encodeURIComponent(username)}`);
  };

  if (data === undefined) {
    return (
      <div
        style={{
          background: "#07080A",
          minHeight: "100vh",
          color: "#fff",
          padding: 40,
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
          padding: 40,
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

  const canSendComment = !!newComment.trim() && !episodeSelectionRequired;

  const showCommentButtons = isCommentFocused || !!newComment.trim();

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
        minHeight: "calc(100vh - 70px)",
        width: "100%",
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
          }
          .title-sidebar {
            width: 100% !important;
            min-width: 0 !important;
          }
        }
      `}</style>

      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: backdropToUse ? `url(${backdropToUse})` : "",
          backgroundSize: "cover",
          backgroundPosition: "center",
          opacity: 0.22,
          filter: "blur(12px)",
        }}
      />

      <div
        className="title-width-container"
        style={{
          position: "relative",
          width: "72%",
          margin: "0 auto",
          paddingTop: isMobile ? 28 : 60,
          paddingBottom: 20,
        }}
      >
        <div
          style={{
            textAlign: "center",
            marginBottom: 16,
          }}
        >
          <div
            style={{
              fontSize: isMobile ? 28 : 46,
              fontWeight: 800,
              letterSpacing: 0.4,
              lineHeight: 1.2,
            }}
          >
            {data.title}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 10,
              opacity: 0.7,
              fontSize: 14,
              marginTop: 8,
              flexWrap: "wrap",
            }}
          >
            {data.genres.map((g, i) => (
              <span key={i}>{g}</span>
            ))}
          </div>

          <div
            style={{
              marginTop: 8,
              fontSize: 14,
              opacity: 0.8,
            }}
          >
            ⭐ {data.rating} / 10{" "}
            {data.release_date ? `· ${data.release_date.slice(0, 4)}` : ""}
          </div>

          {type === "tv" && (
            <div
              style={{
                marginTop: 6,
                fontSize: 13,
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
          width: "72%",
          marginLeft: "12%",
          marginRight: "auto",
          flex: 1,
          display: "flex",
          gap: 28,
          alignItems: "stretch",
          paddingBottom: 30,
        }}
      >
{(data.poster || shouldShowEpisodePanel || shouldShowGeneralPanel) && (
  <div
    className="title-sidebar"
    style={{
      width: 320,
      minWidth: 260,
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
          <div
            style={{
              flex: 1,
              background: "rgba(15,15,15,0.96)",
              borderRadius: 12,
              padding: "16px 18px 18px",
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

            <div
              style={{
                display: "flex",
                gap: 12,
                marginBottom: 10,
              }}
            >
              {renderAvatar(me?.username, me?.avatarUrl, COMMENT_AVATAR_SIZE)}

              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <input
                  placeholder={
                    type === "tv"
                      ? episodeSelectionRequired
                        ? "Select a season and episode to comment…"
                        : "Add a public comment…"
                      : "Add a public comment…"
                  }
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onFocus={() => setIsCommentFocused(true)}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                  disabled={episodeSelectionRequired}
                  style={{
                    border: "none",
                    borderBottom: "1px solid rgba(255,255,255,0.3)",
                    background: "transparent",
                    padding: "6px 0",
                    fontSize: 14,
                    color: episodeSelectionRequired ? "#6b7280" : "#F9FAFB",
                    outline: "none",
                  }}
                />

                {showCommentButtons && (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "flex-end",
                      gap: 8,
                      marginTop: 1,
                    }}
                  >
                    <button
                      onClick={() => {
                        setNewComment("");
                        setIsCommentFocused(false);
                      }}
                      style={{
                        border: "none",
                        background: "transparent",
                        fontSize: 13,
                        padding: "6px 10px",
                        borderRadius: 18,
                        cursor: "pointer",
                        color: "#E5E7EB",
                      }}
                    >
                      Cancel
                    </button>

                    <button
                      onClick={handleSend}
                      disabled={!canSendComment}
                      style={{
                        border: "none",
                        fontSize: 13,
                        padding: "6px 14px",
                        borderRadius: 18,
                        cursor: canSendComment ? "pointer" : "not-allowed",
                        background: canSendComment
                          ? "#3b82f6"
                          : "rgba(55,65,81,0.8)",
                        color: "#F9FAFB",
                        fontWeight: 500,
                      }}
                    >
                      Comment
                    </button>
                  </div>
                )}
              </div>
            </div>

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

              {sortedRootComments.map((c) => {
                const isLiked = likedMap[c.id] ?? false;
                const displayLikes = c.likes ?? 0;

                const created = new Date(c.createdAt);
                const dateStr = created.toLocaleDateString("tr-TR", {
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                });
                const timeStr = created.toLocaleTimeString("tr-TR", {
                  hour: "2-digit",
                  minute: "2-digit",
                });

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

                const isOwnComment =
                  !!me && !!c.user?.username && me.username === c.user.username;
                const isEditingThis =
                  !!editing && editing.type === "root" && editing.id === c.id;

                const avatarUrlForComment =
                  c.user?.avatarUrl ||
                  (me && c.user?.username === me.username ? me.avatarUrl : undefined);

                const isHidden = hiddenComments.has(c.id);

                return (
                  <div
                    key={c.id}
                    style={{
                      marginTop: 18,
                      paddingTop: 18,
                      borderTop: "1px solid rgba(255,255,255,0.06)",
                    }}
                  >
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
                    {renderAvatar(
                      c.user?.username,
                      avatarUrlForComment,
                      COMMENT_AVATAR_SIZE
                    )}

                    <div
                      style={{
                        flex: 1,
                        minWidth: 0,
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                        position: "relative",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "baseline",
                          gap: 8,
                        }}
                      >
                        <button
                          onClick={() => handleUserClick(c.user?.username)}
                          style={{
                            border: "none",
                            background: "transparent",
                            padding: 0,
                            margin: 0,
                            fontSize: 13,
                            fontWeight: 500,
                            color: "#F9FAFB",
                            cursor: "pointer",
                          }}
                        >
                          {c.user?.username || "Unknown"}
                        </button>
                        <span
                          style={{
                            fontSize: 12,
                            opacity: 0.6,
                          }}
                        >
                          {dateStr} · {timeStr}
                        </span>
                      </div>

                      {isEditingThis ? (
                        <>
                          <textarea
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            style={{
                              marginTop: 4,
                              width: "100%",
                              minHeight: 48,
                              resize: "vertical",
                              borderRadius: 6,
                              border: "1px solid rgba(255,255,255,0.25)",
                              background: "#111827",
                              color: "#F9FAFB",
                              padding: "6px 8px",
                              fontSize: 14,
                              outline: "none",
                            }}
                          />
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "flex-end",
                              gap: 8,
                              marginTop: 6,
                            }}
                          >
                            <button
                              onClick={() => {
                                setEditing(null);
                                setEditText("");
                              }}
                              style={{
                                border: "none",
                                background: "transparent",
                                fontSize: 13,
                                padding: "4px 10px",
                                borderRadius: 18,
                                cursor: "pointer",
                                color: "#E5E7EB",
                                opacity: 0.8,
                              }}
                            >
                              Cancel
                            </button>
                            <button
                              onClick={handleEditSave}
                              disabled={!editText.trim()}
                              style={{
                                border: "none",
                                fontSize: 13,
                                padding: "4px 14px",
                                borderRadius: 18,
                                cursor: editText.trim()
                                  ? "pointer"
                                  : "not-allowed",
                                background: editText.trim()
                                  ? "#3b82f6"
                                  : "rgba(55,65,81,0.8)",
                                color: "#F9FAFB",
                                fontWeight: 500,
                              }}
                            >
                              Save
                            </button>
                          </div>
                        </>
                      ) : (
                        <div
                          style={{
                            fontSize: 14,
                            marginTop: 1,
                            lineHeight: 1.4,
                            color: "#E5E7EB",
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                            overflowWrap: "anywhere",
                            paddingRight: 32,
                          }}
                        >
                          {c.text}
                        </div>
                      )}

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginTop: 6,
                          fontSize: 12,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 18,
                          }}
                        >
                          <button
                            onClick={() => toggleLike(c.id)}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              border: "none",
                              background: "transparent",
                              color: isLiked ? "#f97373" : "#E5E7EB",
                              cursor: "pointer",
                              padding: 0,
                            }}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill={isLiked ? "#f97373" : "none"} stroke={isLiked ? "#f97373" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                            </svg>
                            {displayLikes > 0 && (
                              <span style={{ fontSize: 12, fontWeight: 600, color: "#ffffff", marginTop: 2 }}>
                                {displayLikes}
                              </span>
                            )}
                          </button>

                          <button
                            onClick={() => {
                              setReplyingToId(c.id);
                              setReplyAnchorId(null);
                              setReplyText("");
                            }}
                            style={{
                              border: "none",
                              background: "transparent",
                              color: "#E5E7EB",
                              opacity: 0.8,
                              cursor: "pointer",
                              padding: 0,
                            }}
                          >
                            Reply
                          </button>
                        </div>

                        {(isOwnComment || !!me) && (
                          <div
                            style={{
                              position: "absolute",
                              top: -8,
                              right: 0,
                            }}
                          >
                            <button
                              onClick={() => {
                                setReportSubMenu(null);
                                setMenuFor((prev) =>
                                  prev && prev.type === "root" && prev.id === c.id
                                    ? null
                                    : { type: "root", id: c.id }
                                );
                              }}
                              style={{
                                border: "none",
                                background: "transparent",
                                padding: "6px 8px",
                                margin: 0,
                                cursor: "pointer",
                                color: "#E5E7EB",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                position: "relative",
                              }}
                            >
                              <span style={{ fontSize: 22, lineHeight: 1 }}>⋮</span>
                            </button>
                            {menuFor &&
                              menuFor.type === "root" &&
                              menuFor.id === c.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  style={{
                                    position: "absolute",
                                    top: 0,
                                    right: "100%",
                                    marginRight: 6,
                                    background: "#111318",
                                    borderRadius: 10,
                                    border: "1px solid rgba(255,255,255,0.1)",
                                    boxShadow: "0 8px 24px rgba(0,0,0,0.7)",
                                    padding: "5px",
                                    zIndex: 10,
                                    minWidth: 130,
                                  }}
                                >
                                  {isOwnComment ? (
                                    <>
                                      <button onClick={() => { setMenuFor(null); setEditing({ type: "root", id: c.id }); setEditText(c.text); }} style={menuBtnStyle} onMouseEnter={(e) => e.currentTarget.style.background="rgba(255,255,255,0.06)"} onMouseLeave={(e) => e.currentTarget.style.background="transparent"}>
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity:0.7,flexShrink:0 }}><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                        Edit
                                      </button>
                                      <div style={menuDividerStyle} />
                                      {confirmDelete === c.id ? (
                                        <div style={{ padding: "6px 10px", display: "flex", gap: 6 }}>
                                          <button onClick={() => { setConfirmDelete(null); setMenuFor(null); deleteComment(c.id); }} style={{ flex: 1, padding: "4px 0", borderRadius: 6, border: "none", background: "#ef4444", color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>Delete</button>
                                          <button onClick={() => setConfirmDelete(null)} style={{ flex: 1, padding: "4px 0", borderRadius: 6, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "rgba(255,255,255,0.6)", fontSize: 12, cursor: "pointer" }}>Cancel</button>
                                        </div>
                                      ) : (
                                        <button onClick={() => setConfirmDelete(c.id)} style={{ ...menuBtnStyle, color: "#f87171" }} onMouseEnter={(e) => e.currentTarget.style.background="rgba(248,113,113,0.08)"} onMouseLeave={(e) => e.currentTarget.style.background="transparent"}>
                                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink:0 }}><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                                          Delete
                                        </button>
                                      )}
                                    </>
                                  ) : reportedComments.has(c.id) ? (
                                    <div style={{ padding: "8px 12px", fontSize: 12, color: "rgba(255,255,255,0.4)", textAlign: "center" }}>Reported</div>
                                  ) : reportSubMenu === c.id ? (
                                    <>
                                      <div style={{ padding: "5px 10px 4px", fontSize: 11, color: "rgba(255,255,255,0.35)", letterSpacing: "0.05em" }}>Report reason</div>
                                      {(["Inappropriate", "Spoiler"] as const).map((reason) => (
                                        <button key={reason} onClick={() => { setMenuFor(null); setReportSubMenu(null); setReportedComments((p) => new Set(p).add(c.id)); fetch("/api/reports", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ commentId: c.id, reason }) }); }} style={{ ...menuBtnStyle, color: "#fbbf24" }} onMouseEnter={(e) => e.currentTarget.style.background="rgba(251,191,36,0.07)"} onMouseLeave={(e) => e.currentTarget.style.background="transparent"}>
                                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink:0 }}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                                          {reason}
                                        </button>
                                      ))}
                                    </>
                                  ) : (
                                    <>
                                      <button onClick={() => { setMenuFor(null); hideComment(c.id); }} style={menuBtnStyle} onMouseEnter={(e) => e.currentTarget.style.background="rgba(255,255,255,0.06)"} onMouseLeave={(e) => e.currentTarget.style.background="transparent"}>
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity:0.7,flexShrink:0 }}><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                                        Hide
                                      </button>
                                      <div style={menuDividerStyle} />
                                      <button onClick={() => setReportSubMenu(c.id)} style={{ ...menuBtnStyle, color: "#fbbf24" }} onMouseEnter={(e) => e.currentTarget.style.background="rgba(251,191,36,0.07)"} onMouseLeave={(e) => e.currentTarget.style.background="transparent"}>
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink:0 }}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                                        Report
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                          </div>
                        )}
                      </div>

                      {replyingToId === c.id && replyAnchorId === null && (
                        <div
                          style={{
                            display: "flex",
                            gap: 10,
                            marginTop: 10,
                          }}
                        >
                          {renderAvatar(
                            me?.username,
                            me?.avatarUrl,
                            REPLY_AVATAR_SIZE
                          )}
                          <div
                            style={{
                              flex: 1,
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            <input
                              ref={replyInputRef}
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              onKeyDown={(e) =>
                                e.key === "Enter" && handleReplySend()
                              }
                              placeholder="Add a public reply…"
                              style={{
                                border: "none",
                                borderBottom:
                                  "1px solid rgba(255,255,255,0.3)",
                                background: "transparent",
                                padding: "4px 0",
                                fontSize: 14,
                                color: "#F9FAFB",
                                outline: "none",
                              }}
                            />
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "flex-end",
                                gap: 8,
                              }}
                            >
                              <button
                                onClick={() => {
                                  setReplyingToId(null);
                                  setReplyAnchorId(null);
                                  setReplyText("");
                                }}
                                style={{
                                  border: "none",
                                  background: "transparent",
                                  fontSize: 13,
                                  padding: "4px 10px",
                                  borderRadius: 18,
                                  cursor: "pointer",
                                  color: "#E5E7EB",
                                  opacity: 0.8,
                                }}
                              >
                                Cancel
                              </button>
                              <button
                                onClick={handleReplySend}
                                disabled={!replyText.trim()}
                                style={{
                                  border: "none",
                                  fontSize: 13,
                                  padding: "4px 14px",
                                  borderRadius: 18,
                                  cursor: replyText.trim()
                                    ? "pointer"
                                    : "not-allowed",
                                  background: replyText.trim()
                                    ? "#3b82f6"
                                    : "rgba(55,65,81,0.8)",
                                  color: "#F9FAFB",
                                  fontWeight: 500,
                                }}
                              >
                                Reply
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                    </div>{/* close content div */}
                    </div>{/* close blur content div */}
                    {isHidden && (
                      <div style={{ position: "absolute", inset: 0, zIndex: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, pointerEvents: "none" }}>
                        <span style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", letterSpacing: "0.08em", textTransform: "uppercase" }}>Hidden</span>
                        <button onClick={() => unhideComment(c.id)} style={{ pointerEvents: "auto", background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 6, padding: "4px 14px", color: "rgba(255,255,255,0.7)", fontSize: 12, cursor: "pointer" }}>Click to show</button>
                      </div>
                    )}
                    </div>{/* close overflow:hidden wrapper */}
                    {c.replies && c.replies.length > 0 && (
                      <div
                        style={{
                          marginTop: 10,
                          marginLeft: 52,
                          display: "flex",
                          flexDirection: "column",
                          gap: 12,
                        }}
                      >
                          {c.replies.map((r) => {
                            const rCreated = new Date(r.createdAt);
                            const rDateStr = rCreated.toLocaleDateString(
                              "tr-TR",
                              {
                                year: "numeric",
                                month: "2-digit",
                                day: "2-digit",
                              }
                            );
                            const rTimeStr = rCreated.toLocaleTimeString(
                              "tr-TR",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            );

                            const isLikedReply =
                              likedMap[r.id] ?? false;
                            const displayLikesReply = r.likes ?? 0;

                            const isOwnReply =
                              !!me &&
                              !!r.user?.username &&
                              me.username === r.user.username;

                            const isHiddenReply = hiddenComments.has(r.id);

                            const isEditingReply =
                              !!editing &&
                              editing.type === "reply" &&
                              editing.id === r.id;

                            const avatarUrlForReply =
                              r.user?.avatarUrl ||
                              (me && r.user?.username === me.username
                                ? me.avatarUrl
                                : undefined);

                            return (
                              <React.Fragment key={r.id}>
                              <div
                                style={{
                                  paddingTop: 12,
                                  borderTop: "1px solid rgba(255,255,255,0.06)",
                                }}
                              >
                                <div style={{ position: "relative" }}>
                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "flex-start",
                                      gap: 10,
                                      filter: isHiddenReply ? "blur(5px)" : "none",
                                      opacity: isHiddenReply ? 0.22 : 1,
                                      pointerEvents: isHiddenReply ? "none" : "auto",
                                    }}
                                  >
                                {renderAvatar(
                                  r.user?.username,
                                  avatarUrlForReply,
                                  REPLY_AVATAR_SIZE
                                )}

                                <div
                                  style={{
                                    flex: 1,
                                    minWidth: 0,
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 3,
                                    position: "relative",
                                  }}
                                >
                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "baseline",
                                      gap: 8,
                                    }}
                                  >
                                    <button
                                      onClick={() =>
                                        handleUserClick(r.user?.username)
                                      }
                                      style={{
                                        border: "none",
                                        background: "transparent",
                                        padding: 0,
                                        margin: 0,
                                        fontSize: 13,
                                        fontWeight: 500,
                                        color: "#F9FAFB",
                                        cursor: "pointer",
                                      }}
                                    >
                                      {r.user?.username || "Unknown"}
                                    </button>
                                    <span
                                      style={{
                                        fontSize: 12,
                                        opacity: 0.6,
                                      }}
                                    >
                                      {rDateStr} · {rTimeStr}
                                    </span>
                                  </div>

                                  {isEditingReply ? (
                                    <>
                                      <textarea
                                        value={editText}
                                        onChange={(e) =>
                                          setEditText(e.target.value)
                                        }
                                        style={{
                                          marginTop: 4,
                                          width: "100%",
                                          minHeight: 40,
                                          resize: "vertical",
                                          borderRadius: 6,
                                          border:
                                            "1px solid rgba(255,255,255,0.25)",
                                          background: "#111827",
                                          color: "#F9FAFB",
                                          padding: "6px 8px",
                                          fontSize: 14,
                                          outline: "none",
                                        }}
                                      />
                                      <div
                                        style={{
                                          display: "flex",
                                          justifyContent: "flex-end",
                                          gap: 8,
                                          marginTop: 6,
                                        }}
                                      >
                                        <button
                                          onClick={() => {
                                            setEditing(null);
                                            setEditText("");
                                          }}
                                          style={{
                                            border: "none",
                                            background: "transparent",
                                            fontSize: 13,
                                            padding: "4px 10px",
                                            borderRadius: 18,
                                            cursor: "pointer",
                                            color: "#E5E7EB",
                                            opacity: 0.8,
                                          }}
                                        >
                                          Cancel
                                        </button>
                                        <button
                                          onClick={handleEditSave}
                                          disabled={!editText.trim()}
                                          style={{
                                            border: "none",
                                            fontSize: 13,
                                            padding: "4px 14px",
                                            borderRadius: 18,
                                            cursor: editText.trim()
                                              ? "pointer"
                                              : "not-allowed",
                                            background: editText.trim()
                                              ? "#3b82f6"
                                              : "rgba(55,65,81,0.8)",
                                            color: "#F9FAFB",
                                            fontWeight: 500,
                                          }}
                                        >
                                          Save
                                        </button>
                                      </div>
                                    </>
                                  ) : (
                                    <div
                                      style={{
                                        fontSize: 14,
                                        lineHeight: 1.4,
                                        color: "#E5E7EB",
                                        whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                            overflowWrap: "anywhere",
                            paddingRight: 32,
                                      }}
                                    >
                                      {r.text}
                                    </div>
                                  )}

                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      marginTop: 6,
                                      fontSize: 12,
                                    }}
                                  >
                                    <div
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 18,
                                      }}
                                    >
                                      <button
                                        onClick={() =>
                                          toggleLike(r.id)
                                        }
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: 6,
                                          border: "none",
                                          background: "transparent",
                                          color: isLikedReply
                                            ? "#f97373"
                                            : "#E5E7EB",
                                          cursor: "pointer",
                                          padding: 0,
                                        }}
                                      >
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill={isLikedReply ? "#f97373" : "none"} stroke={isLikedReply ? "#f97373" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                                        </svg>
                                        {displayLikesReply > 0 && (
                                          <span
                                            style={{
                                              fontSize: 12,
                                              fontWeight: 600,
                                              color: "#ffffff",
                                              marginTop: 1,
                                            }}
                                          >
                                            {displayLikesReply}
                                          </span>
                                        )}
                                      </button>

                                      <button
                                        onClick={() => {
                                          setReplyingToId(c.id);
                                          setReplyAnchorId(r.id);
                                          setReplyText("");
                                        }}
                                        style={{
                                          border: "none",
                                          background: "transparent",
                                          color: "#E5E7EB",
                                          opacity: 0.8,
                                          cursor: "pointer",
                                          padding: 0,
                                        }}
                                      >
                                        Reply
                                      </button>
                                    </div>

                                    {(isOwnReply || !!me) && (
                                      <div
                                        style={{
                                          position: "absolute",
                                          top: 0,
                                          right: 0,
                                        }}
                                      >
                                        <button
                                          onClick={() =>
                                            setMenuFor((prev) =>
                                              prev &&
                                              prev.type === "reply" &&
                                              prev.id === r.id
                                                ? null
                                                : {
                                                    type: "reply",
                                                    id: r.id,
                                                  }
                                            )
                                          }
                                          style={{
                                            border: "none",
                                            background: "transparent",
                                            padding: "6px 8px",
                                            margin: 0,
                                            cursor: "pointer",
                                            color: "#E5E7EB",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            position: "relative",
                                          }}
                                        >
                                          <span
                                            style={{
                                              fontSize: 22,
                                              lineHeight: 1,
                                            }}
                                          >
                                            ⋮
                                          </span>
                                        </button>
                                        {menuFor &&
                                          menuFor.type === "reply" &&
                                          menuFor.id === r.id && (
                                            <div
                                              onClick={(e) => e.stopPropagation()}
                                              style={{
                                                position: "absolute",
                                                top: 0,
                                                right: "100%",
                                                marginRight: 6,
                                                background: "#111318",
                                                borderRadius: 10,
                                                border: "1px solid rgba(255,255,255,0.1)",
                                                boxShadow: "0 8px 24px rgba(0,0,0,0.7)",
                                                padding: "5px",
                                                zIndex: 10,
                                                minWidth: 130,
                                              }}
                                            >
                                              {isOwnReply ? (
                                                <>
                                                  <button onClick={() => { setMenuFor(null); setEditing({ type: "reply", id: r.id }); setEditText(r.text); }} style={menuBtnStyle} onMouseEnter={(e) => e.currentTarget.style.background="rgba(255,255,255,0.06)"} onMouseLeave={(e) => e.currentTarget.style.background="transparent"}>
                                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity:0.7,flexShrink:0 }}><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                                    Edit
                                                  </button>
                                                  <div style={menuDividerStyle} />
                                                  {confirmDelete === r.id ? (
                                                    <div style={{ padding: "6px 10px", display: "flex", gap: 6 }}>
                                                      <button onClick={() => { setConfirmDelete(null); setMenuFor(null); deleteComment(r.id); }} style={{ flex: 1, padding: "4px 0", borderRadius: 6, border: "none", background: "#ef4444", color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>Delete</button>
                                                      <button onClick={() => setConfirmDelete(null)} style={{ flex: 1, padding: "4px 0", borderRadius: 6, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "rgba(255,255,255,0.6)", fontSize: 12, cursor: "pointer" }}>Cancel</button>
                                                    </div>
                                                  ) : (
                                                    <button onClick={() => setConfirmDelete(r.id)} style={{ ...menuBtnStyle, color: "#f87171" }} onMouseEnter={(e) => e.currentTarget.style.background="rgba(248,113,113,0.08)"} onMouseLeave={(e) => e.currentTarget.style.background="transparent"}>
                                                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink:0 }}><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                                                      Delete
                                                    </button>
                                                  )}
                                                </>
                                              ) : reportedComments.has(r.id) ? (
                                                <div style={{ padding: "8px 12px", fontSize: 12, color: "rgba(255,255,255,0.4)", textAlign: "center" }}>Reported</div>
                                              ) : reportSubMenu === r.id ? (
                                                <>
                                                  <div style={{ padding: "5px 10px 4px", fontSize: 11, color: "rgba(255,255,255,0.35)", letterSpacing: "0.05em" }}>Report reason</div>
                                                  {(["Inappropriate", "Spoiler"] as const).map((reason) => (
                                                    <button key={reason} onClick={() => { setMenuFor(null); setReportSubMenu(null); setReportedComments((p) => new Set(p).add(r.id)); fetch("/api/reports", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ commentId: r.id, reason }) }); }} style={{ ...menuBtnStyle, color: "#fbbf24" }} onMouseEnter={(e) => e.currentTarget.style.background="rgba(251,191,36,0.07)"} onMouseLeave={(e) => e.currentTarget.style.background="transparent"}>
                                                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink:0 }}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                                                      {reason}
                                                    </button>
                                                  ))}
                                                </>
                                              ) : (
                                                <>
                                                  <button onClick={() => { setMenuFor(null); hideComment(r.id); }} style={menuBtnStyle} onMouseEnter={(e) => e.currentTarget.style.background="rgba(255,255,255,0.06)"} onMouseLeave={(e) => e.currentTarget.style.background="transparent"}>
                                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity:0.7,flexShrink:0 }}><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                                                    Hide
                                                  </button>
                                                  <div style={menuDividerStyle} />
                                                  <button onClick={() => setReportSubMenu(r.id)} style={{ ...menuBtnStyle, color: "#fbbf24" }} onMouseEnter={(e) => e.currentTarget.style.background="rgba(251,191,36,0.07)"} onMouseLeave={(e) => e.currentTarget.style.background="transparent"}>
                                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink:0 }}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                                                    Report
                                                  </button>
                                                </>
                                              )}
                                            </div>
                                          )}
                                      </div>
                                    )}
                                  </div>{/* close actions outer */}
                                  </div>{/* close reply content div */}
                                  </div>{/* close reply blur div */}
                                  {isHiddenReply && (
                                    <div style={{ position: "absolute", inset: 0, zIndex: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, pointerEvents: "none" }}>
                                      <span style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", letterSpacing: "0.08em", textTransform: "uppercase" }}>Hidden</span>
                                      <button onClick={() => unhideComment(r.id)} style={{ pointerEvents: "auto", background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 6, padding: "4px 14px", color: "rgba(255,255,255,0.7)", fontSize: 12, cursor: "pointer" }}>Click to show</button>
                                    </div>
                                  )}
                                </div>{/* close overflow:hidden wrapper */}
                              </div>
                              {replyingToId === c.id && replyAnchorId === r.id && (
                                <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                                  {renderAvatar(me?.username, me?.avatarUrl, REPLY_AVATAR_SIZE)}
                                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                                    <input
                                      ref={replyInputRef}
                                      value={replyText}
                                      onChange={(e) => setReplyText(e.target.value)}
                                      onKeyDown={(e) => e.key === "Enter" && handleReplySend()}
                                      placeholder="Add a public reply…"
                                      style={{ border: "none", borderBottom: "1px solid rgba(255,255,255,0.3)", background: "transparent", padding: "4px 0", fontSize: 14, color: "#F9FAFB", outline: "none" }}
                                    />
                                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                                      <button onClick={() => { setReplyingToId(null); setReplyAnchorId(null); setReplyText(""); }} style={{ border: "none", background: "transparent", fontSize: 13, padding: "4px 10px", borderRadius: 18, cursor: "pointer", color: "#E5E7EB", opacity: 0.8 }}>Cancel</button>
                                      <button onClick={handleReplySend} disabled={!replyText.trim()} style={{ border: "none", fontSize: 13, padding: "4px 14px", borderRadius: 18, cursor: replyText.trim() ? "pointer" : "not-allowed", background: replyText.trim() ? "#3b82f6" : "rgba(55,65,81,0.8)", color: "#F9FAFB", fontWeight: 500 }}>Reply</button>
                                    </div>
                                  </div>
                                </div>
                              )}
                              </React.Fragment>
                            );
                          })}
                        </div>
                      )}
                  </div>
                );
              })}
            </div>
          </div>

          {type === "tv" && seasons.length > 0 && (
            <div
              style={{
                width: 320,
                background: "rgba(7,8,12,0.9)",
                borderRadius: 16,
                padding: "14px 16px",
                border: "1px solid rgba(255,255,255,0.10)",
                backdropFilter: "blur(10px)",
                boxShadow: "0 0 20px rgba(0,0,0,0.55)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
                minWidth: 260,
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
    </div>
  );
}
