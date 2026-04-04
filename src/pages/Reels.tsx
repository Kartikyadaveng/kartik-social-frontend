import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient, resolveAssetUrl } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import type { PaginatedPosts, Post, User } from "@/types";
import {
  Heart,
  Loader2,
  Maximize,
  MessageCircle,
  Minimize,
  Plus,
  UserPlus,
  Volume2,
  VolumeX,
} from "lucide-react";

const PAGE_SIZE = 4;

type FullscreenCapableElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type FullscreenCapableVideo = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
};

declare global {
  interface Document {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void> | void;
  }
}

const Reels: React.FC = () => {
  const { user: me } = useAuth();
  const [reels, setReels] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [activeReelId, setActiveReelId] = useState<string | null>(null);
  const [fullscreenReelId, setFullscreenReelId] = useState<string | null>(null);
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [mutedState, setMutedState] = useState<Record<string, boolean>>({});
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const reelRefs = useRef<Record<string, HTMLElement | null>>({});

  const mergeReels = useCallback((incoming: Post[]) => {
    setReels((prev) => {
      const byId = new Map(prev.map((reel) => [reel._id, reel]));
      incoming.forEach((reel) => byId.set(reel._id, reel));
      return Array.from(byId.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });
  }, []);

  const loadPage = useCallback(async (offset: number, replace = false) => {
    const response = await apiClient<PaginatedPosts>(`/reels?offset=${offset}&limit=${PAGE_SIZE}`);
    if (replace) {
      setReels(response.items);
    } else {
      mergeReels(response.items);
    }

    setNextOffset(response.nextOffset);
    setHasMore(response.hasMore);
  }, [mergeReels]);

  useEffect(() => {
    loadPage(0, true)
      .catch(() => {
        setReels([]);
        setHasMore(false);
      })
      .finally(() => setLoading(false));
  }, [loadPage]);

  useEffect(() => {
    if (!sentinelRef.current || !hasMore || loading || loadingMore) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) {
          return;
        }

        setLoadingMore(true);
        loadPage(nextOffset)
          .catch(() => undefined)
          .finally(() => setLoadingMore(false));
      },
      { rootMargin: "1000px 0px" }
    );

    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, loadPage, loading, loadingMore, nextOffset]);

  useEffect(() => {
    if (reels.length === 0) {
      setActiveReelId(null);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (visible?.target instanceof HTMLElement) {
          setActiveReelId(visible.target.dataset.reelId || null);
        }
      },
      { threshold: [0.55, 0.8] }
    );

    const sections = document.querySelectorAll<HTMLElement>("[data-reel-id]");
    sections.forEach((section) => observer.observe(section));

    return () => observer.disconnect();
  }, [reels]);

  useEffect(() => {
    reels.forEach((reel) => {
      const video = videoRefs.current[reel._id];
      if (!video) {
        return;
      }

      if (reel._id === activeReelId) {
        video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    });
  }, [activeReelId, reels]);

  useEffect(() => {
    const syncFullscreenState = () => {
      const fullscreenElement = document.fullscreenElement || document.webkitFullscreenElement;
      if (!(fullscreenElement instanceof HTMLElement)) {
        setFullscreenReelId(null);
        return;
      }

      setFullscreenReelId(fullscreenElement.dataset.reelId || null);
    };

    document.addEventListener("fullscreenchange", syncFullscreenState);
    document.addEventListener("webkitfullscreenchange", syncFullscreenState as EventListener);

    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreenState);
      document.removeEventListener("webkitfullscreenchange", syncFullscreenState as EventListener);
    };
  }, []);

  const patchReel = useCallback((updated: Post) => {
    setReels((prev) => prev.map((reel) => (reel._id === updated._id ? updated : reel)));
  }, []);

  const handleLike = async (reelId: string) => {
    try {
      const updated = await apiClient<Post>(`/posts/${reelId}/like`, { method: "POST" });
      patchReel(updated);
    } catch (error) {
      console.error(error);
    }
  };

  const handleComment = async (reelId: string) => {
    const text = commentDrafts[reelId]?.trim();
    if (!text) return;

    try {
      const updated = await apiClient<Post>(`/posts/${reelId}/comment`, {
        method: "POST",
        body: { text },
      });
      patchReel(updated);
      setCommentDrafts((prev) => ({ ...prev, [reelId]: "" }));
      setExpandedComments((prev) => ({ ...prev, [reelId]: true }));
    } catch (error) {
      console.error(error);
    }
  };

  const handleFollow = async (authorId: string) => {
    try {
      const updatedUser = await apiClient<User>(`/users/${authorId}/follow`, { method: "POST" });
      setReels((prev) =>
        prev.map((reel) =>
          reel.author._id === authorId ? { ...reel, author: updatedUser } : reel
        )
      );
    } catch (error) {
      console.error(error);
    }
  };

  const toggleMute = (reelId: string) => {
    setMutedState((prev) => ({ ...prev, [reelId]: !prev[reelId] }));
  };

  const toggleFullscreen = async (reelId: string) => {
    const container = reelRefs.current[reelId] as FullscreenCapableElement | null;
    const video = videoRefs.current[reelId] as FullscreenCapableVideo | null;
    const activeFullscreenElement = document.fullscreenElement || document.webkitFullscreenElement;
    const isCurrentReelFullscreen = activeFullscreenElement instanceof HTMLElement
      && activeFullscreenElement.dataset.reelId === reelId;

    try {
      if (isCurrentReelFullscreen) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
          return;
        }

        if (document.webkitExitFullscreen) {
          await document.webkitExitFullscreen();
        }

        return;
      }

      if (container?.requestFullscreen) {
        await container.requestFullscreen();
        return;
      }

      if (container?.webkitRequestFullscreen) {
        await container.webkitRequestFullscreen();
        return;
      }

      if (video?.requestFullscreen) {
        await video.requestFullscreen();
        return;
      }

      if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
        setFullscreenReelId(reelId);
      }
    } catch (error) {
      console.error("[reels] Fullscreen toggle failed:", error);
    }
  };

  const emptyState = useMemo(() => reels.length === 0 && !loading, [loading, reels.length]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (emptyState) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center text-center">
        <p className="font-display text-3xl font-bold gradient-text">No reels yet</p>
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          Upload a video post and it will appear here as a full-screen reel.
        </p>
      </div>
    );
  }

  return (
    <div className="-mx-4 -my-6 h-[calc(100vh-1rem)] overflow-y-auto bg-black text-white snap-y snap-mandatory md:rounded-[2rem]">
      <div className="pointer-events-none fixed right-8 top-24 z-30 hidden md:block">
        <Link
          to="/create-reel"
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-black shadow-[0_18px_60px_rgba(0,0,0,0.35)]"
        >
          <Plus className="h-4 w-4" />
          Upload Reel
        </Link>
      </div>

      {reels.map((reel) => {
        const video = reel.media.find((item) => item.type === "video") || reel.media[0];
        const isLiked = Boolean(me && reel.likes.includes(me._id));
        const isFollowing = Boolean(me && reel.author.followers.includes(me._id));
        const showComments = expandedComments[reel._id] || false;
        const muted = mutedState[reel._id] ?? true;

        return (
          <section
            key={reel._id}
            data-reel-id={reel._id}
            ref={(node) => {
              reelRefs.current[reel._id] = node;
            }}
            className="relative flex h-[calc(100vh-1rem)] snap-start items-end justify-center overflow-hidden"
          >
            <video
              ref={(node) => {
                videoRefs.current[reel._id] = node;
              }}
              src={resolveAssetUrl(video?.url)}
              className="absolute inset-0 h-full w-full object-cover"
              loop
              playsInline
              muted={muted}
              controls={false}
              preload="metadata"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-black/10" />

            <div className="absolute right-5 top-5 z-10 flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleFullscreen(reel._id)}
                className="rounded-full bg-black/35 p-3 backdrop-blur transition hover:bg-black/55"
                aria-label={fullscreenReelId === reel._id ? "Exit fullscreen" : "Enter fullscreen"}
              >
                {fullscreenReelId === reel._id ? (
                  <Minimize className="h-5 w-5" />
                ) : (
                  <Maximize className="h-5 w-5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => toggleMute(reel._id)}
                className="rounded-full bg-black/35 p-3 backdrop-blur transition hover:bg-black/55"
              >
                {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
            </div>

            <div className="relative z-10 flex w-full items-end justify-between gap-4 p-5 pb-8">
              <div className="max-w-[calc(100%-5.5rem)] space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 overflow-hidden rounded-full border border-white/20 bg-white/10">
                    {reel.author.avatar ? (
                      <img
                        src={resolveAssetUrl(reel.author.avatar)}
                        alt={reel.author.displayName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-display text-lg font-bold">
                        {reel.author.displayName?.[0] || "U"}
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{reel.author.displayName}</p>
                    <p className="text-xs text-white/65">@{reel.author.username}</p>
                  </div>
                  {me?._id !== reel.author._id && (
                    <button
                      onClick={() => handleFollow(reel.author._id)}
                      className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                        isFollowing ? "bg-white/15 text-white" : "bg-white text-black"
                      }`}
                    >
                      {isFollowing ? "Following" : "Follow"}
                    </button>
                  )}
                </div>

                <p className="max-w-xl text-sm leading-6 text-white/92">{reel.caption}</p>

                <div className="rounded-[1.5rem] bg-black/35 p-3 backdrop-blur-md">
                  <button
                    onClick={() =>
                      setExpandedComments((prev) => ({ ...prev, [reel._id]: !showComments }))
                    }
                    className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/70"
                  >
                    Comments {reel.comments.length > 0 ? `(${reel.comments.length})` : ""}
                  </button>

                  {showComments && (
                    <div className="mb-3 max-h-36 space-y-2 overflow-y-auto pr-1">
                      {reel.comments.length === 0 ? (
                        <p className="text-sm text-white/60">No comments yet.</p>
                      ) : (
                        reel.comments.map((comment) => (
                          <p key={comment._id} className="text-sm">
                            <span className="font-semibold">{comment.author.username}</span>{" "}
                            <span className="text-white/85">{comment.text}</span>
                          </p>
                        ))
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      value={commentDrafts[reel._id] || ""}
                      onChange={(event) =>
                        setCommentDrafts((prev) => ({
                          ...prev,
                          [reel._id]: event.target.value,
                        }))
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          handleComment(reel._id);
                        }
                      }}
                      placeholder="Add a comment..."
                      className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm text-white placeholder:text-white/45 outline-none"
                    />
                    <button
                      onClick={() => handleComment(reel._id)}
                      className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-black"
                    >
                      Post
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-center gap-5 pb-2">
                <button
                  onClick={() => handleLike(reel._id)}
                  className="flex flex-col items-center gap-1 text-white"
                >
                  <div className="rounded-full bg-white/10 p-3 backdrop-blur">
                    <Heart className={`h-6 w-6 ${isLiked ? "fill-red-500 text-red-500" : ""}`} />
                  </div>
                  <span className="text-xs font-semibold">{reel.likes.length}</span>
                </button>

                <button
                  onClick={() =>
                    setExpandedComments((prev) => ({ ...prev, [reel._id]: !showComments }))
                  }
                  className="flex flex-col items-center gap-1 text-white"
                >
                  <div className="rounded-full bg-white/10 p-3 backdrop-blur">
                    <MessageCircle className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-semibold">{reel.comments.length}</span>
                </button>

                {me?._id !== reel.author._id && (
                  <button
                    onClick={() => handleFollow(reel.author._id)}
                    className="flex flex-col items-center gap-1 text-white"
                  >
                    <div className="rounded-full bg-white/10 p-3 backdrop-blur">
                      <UserPlus className="h-6 w-6" />
                    </div>
                    <span className="text-[11px] font-semibold">{isFollowing ? "Following" : "Follow"}</span>
                  </button>
                )}
              </div>
            </div>
          </section>
        );
      })}

      <div ref={sentinelRef} className="flex h-16 items-center justify-center">
        {loadingMore && <Loader2 className="h-6 w-6 animate-spin text-white/70" />}
      </div>
    </div>
  );
};

export default Reels;
