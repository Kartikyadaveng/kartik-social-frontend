import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient, ensureArray, resolveAssetUrl } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import type { PaginatedPosts, Post, ReactionSummary, ReactionType, User } from "@/types";
import {
  MoreHorizontal,
  Loader2,
  Maximize,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Plus,
  Share2,
  UserPlus,
  Volume2,
  VolumeX,
  X,
  Trash2,
} from "lucide-react";
import ReactionButton from "@/components/ReactionButton";
import VerifiedBadge from "@/components/VerifiedBadge";
import { REACTION_OPTIONS } from "@/lib/reactions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import ShareToDMModal from "@/components/ShareToDMModal";

const PAGE_SIZE = 4;

function getReelVideoUrl(reel: Post): string {
  return reel.video || reel.media.find((item) => item.type === "video")?.url || "";
}

async function fetchReelsPage(offset: number, limit: number): Promise<PaginatedPosts> {
  try {
    return await apiClient<PaginatedPosts>(`/reels?offset=${offset}&limit=${limit}`);
  } catch (error) {
    console.error("[reels] Primary endpoint failed, trying fallback:", error);
    return apiClient<PaginatedPosts>(`/posts/reels?offset=${offset}&limit=${limit}`);
  }
}

interface ReelSurfaceProps {
  reels: Post[];
  me?: User | null;
  mutedState: Record<string, boolean>;
  reactionPendingIds: Record<string, boolean>;
  expandedComments: Record<string, boolean>;
  commentDrafts: Record<string, string>;
  hasMore: boolean;
  loadingMore: boolean;
  overlayMode: boolean;
  initialReelId?: string | null;
  initialCurrentTime?: number;
  onLoadMore: () => void;
  onToggleMute: (reelId: string) => void;
  onToggleComments: (reelId: string) => void;
  onCommentDraftChange: (reelId: string, value: string) => void;
  onReact: (reelId: string, reactionType: ReactionType) => void;
  onRemoveReaction: (reelId: string) => void;
  onComment: (reelId: string) => void;
  onFollow: (authorId: string) => void;
  onOpenOverlay: (reelId: string, currentTime: number) => void;
  onCloseOverlay: () => void;
  onActiveReelChange?: (reelId: string | null) => void;
  onRequestDelete: (reel: Post) => void;
  onRequestShare: (reel: Post) => void;
  deletingReelId?: string | null;
}

const ReelSurface: React.FC<ReelSurfaceProps> = ({
  reels,
  me,
  mutedState,
  reactionPendingIds,
  expandedComments,
  commentDrafts,
  hasMore,
  loadingMore,
  overlayMode,
  initialReelId,
  initialCurrentTime = 0,
  onLoadMore,
  onToggleMute,
  onToggleComments,
  onCommentDraftChange,
  onReact,
  onRemoveReaction,
  onComment,
  onFollow,
  onOpenOverlay,
  onCloseOverlay,
  onActiveReelChange,
  onRequestDelete,
  onRequestShare,
  deletingReelId,
}) => {
  const [activeReelId, setActiveReelId] = useState<string | null>(null);
  const [progressState, setProgressState] = useState<Record<string, { currentTime: number; duration: number }>>({});
  const [pausedState, setPausedState] = useState<Record<string, boolean>>({});
  const [playbackHintReelId, setPlaybackHintReelId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const audioRefs = useRef<Record<string, HTMLAudioElement | null>>({});
  const pointerStartRef = useRef<{ pointerId: number; x: number; y: number; reelId: string } | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel || !hasMore || loadingMore) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      {
        root,
        rootMargin: "800px 0px",
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, onLoadMore]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || reels.length === 0) {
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
      {
        root,
        threshold: [0.55, 0.8],
      }
    );

    reels.forEach((reel) => {
      const section = sectionRefs.current[reel._id];
      if (section) {
        observer.observe(section);
      }
    });

    return () => observer.disconnect();
  }, [reels]);

  useEffect(() => {
    if (!activeReelId && reels.length > 0) {
      setActiveReelId(initialReelId || reels[0]?._id || null);
    }
  }, [activeReelId, initialReelId, reels]);

  useEffect(() => {
    onActiveReelChange?.(activeReelId);
  }, [activeReelId, onActiveReelChange]);

  useEffect(() => {
    reels.forEach((reel) => {
      const video = videoRefs.current[reel._id];
      const audio = audioRefs.current[reel._id];
      if (!video) {
        return;
      }

      if (reel._id === activeReelId) {
        if (!pausedState[reel._id]) {
          video.play().catch(() => {
            setPausedState((prev) => ({ ...prev, [reel._id]: true }));
          });
          if (audio && !(mutedState[reel._id] ?? false)) {
            audio.play().catch(() => undefined);
          }
        }
      } else {
        video.pause();
        audio?.pause();
        setProgressState((prev) => {
          const existing = prev[reel._id];
          if (!existing || existing.currentTime === 0) {
            return prev;
          }

          return {
            ...prev,
            [reel._id]: {
              ...existing,
              currentTime: 0,
            },
          };
        });
      }
    });
  }, [activeReelId, mutedState, pausedState, reels]);

  useEffect(() => {
    if (!activeReelId) {
      return;
    }

    const activeIndex = reels.findIndex((reel) => reel._id === activeReelId);
    const nextReel = activeIndex >= 0 ? reels[activeIndex + 1] : null;
    if (!nextReel) {
      return;
    }

    const nextVideo = videoRefs.current[nextReel._id];
    if (!nextVideo) {
      return;
    }

    nextVideo.preload = "auto";
    nextVideo.load();
  }, [activeReelId, reels]);

  useEffect(() => {
    return () => {
      Object.values(videoRefs.current).forEach((video) => {
        video?.pause();
      });
      Object.values(audioRefs.current).forEach((audio) => {
        audio?.pause();
      });
    };
  }, []);

  const togglePlayback = useCallback((reelId: string) => {
    const video = videoRefs.current[reelId];
    const audio = audioRefs.current[reelId];
    if (!video) {
      return;
    }

    if (video.paused) {
      setPausedState((prev) => ({ ...prev, [reelId]: false }));
      video.play().catch(() => undefined);
      if (audio && !(mutedState[reelId] ?? false)) {
        audio.play().catch(() => undefined);
      }
    } else {
      video.pause();
      audio?.pause();
      setPausedState((prev) => ({ ...prev, [reelId]: true }));
    }

    setPlaybackHintReelId(reelId);
  }, [mutedState]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        Boolean(target)
        && (
          target.tagName === "INPUT"
          || target.tagName === "TEXTAREA"
          || target.isContentEditable
        );

      const isSpaceKey =
        event.code === "Space"
        || event.key === " "
        || event.key === "Spacebar";

      if (isTyping || !isSpaceKey || !activeReelId) {
        return;
      }

      event.preventDefault();
      togglePlayback(activeReelId);
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [activeReelId, togglePlayback]);

  useEffect(() => {
    if (!playbackHintReelId) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setPlaybackHintReelId(null);
    }, 650);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [playbackHintReelId]);

  useEffect(() => {
    reels.forEach((reel) => {
      const audio = audioRefs.current[reel._id];
      if (!audio) {
        return;
      }

      if (mutedState[reel._id] ?? false) {
        audio.pause();
      } else if (activeReelId === reel._id && !(pausedState[reel._id] ?? false)) {
        audio.play().catch(() => undefined);
      }
    });
  }, [activeReelId, mutedState, pausedState, reels]);

  useEffect(() => {
    if (!initialReelId) {
      return;
    }

    const target = sectionRefs.current[initialReelId];
    if (!target) {
      return;
    }

    window.requestAnimationFrame(() => {
      target.scrollIntoView({
        block: "start",
      });
    });
  }, [initialReelId, reels]);

  return (
    <div
      ref={rootRef}
      className={`h-full overflow-y-auto bg-black text-white snap-y snap-mandatory overscroll-y-contain touch-pan-y ${
        overlayMode ? "w-full" : "md:rounded-[2rem]"
      }`}
    >
      {reels.map((reel) => {
        const videoUrl = getReelVideoUrl(reel);
        const resolvedVideoUrl = videoUrl ? resolveAssetUrl(videoUrl) : "";
        const isFollowing = Boolean(me && reel.author.followers.includes(me._id));
        const showComments = expandedComments[reel._id] || false;
        const muted = mutedState[reel._id] ?? false;
        const isPaused = pausedState[reel._id] ?? false;
        const reactionPending = Boolean(reactionPendingIds[reel._id]);
        const progress = progressState[reel._id];
        const progressPercent = progress && progress.duration > 0
          ? Math.min(100, (progress.currentTime / progress.duration) * 100)
          : 0;

        return (
          <section
            key={`${overlayMode ? "overlay" : "page"}-${reel._id}`}
            data-reel-id={reel._id}
            ref={(node) => {
              sectionRefs.current[reel._id] = node;
            }}
            onPointerDown={(event) => {
              if ((event.target as HTMLElement).closest("[data-reel-action], input, textarea")) {
                pointerStartRef.current = null;
                return;
              }

              pointerStartRef.current = {
                pointerId: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                reelId: reel._id,
              };
            }}
            onPointerUp={(event) => {
              if ((event.target as HTMLElement).closest("[data-reel-action], input, textarea")) {
                pointerStartRef.current = null;
                return;
              }

              if (event.pointerType === "mouse" && event.button !== 0) {
                pointerStartRef.current = null;
                return;
              }

              const pointerStart = pointerStartRef.current;
              pointerStartRef.current = null;
              if (!pointerStart || pointerStart.pointerId !== event.pointerId || pointerStart.reelId !== reel._id) {
                return;
              }

              const movedX = Math.abs(event.clientX - pointerStart.x);
              const movedY = Math.abs(event.clientY - pointerStart.y);
              if (movedX > 12 || movedY > 12) {
                return;
              }

              togglePlayback(reel._id);
            }}
            onPointerCancel={() => {
              pointerStartRef.current = null;
            }}
            className="relative flex h-[100dvh] min-h-[100dvh] snap-start items-end justify-center overflow-hidden"
          >
            <div className="absolute left-4 right-4 top-4 z-20 h-1 overflow-hidden rounded-full bg-white/20 sm:left-5 sm:right-5">
              <div
                className="h-full rounded-full bg-white transition-[width] duration-150 ease-linear"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {resolvedVideoUrl ? (
              <div className="absolute inset-0" role="button" tabIndex={0} aria-label={isPaused ? "Play reel" : "Pause reel"}>
                <video
                  ref={(node) => {
                    videoRefs.current[reel._id] = node;
                  }}
                  src={resolvedVideoUrl}
                  className="absolute inset-0 h-full w-full object-cover"
                  autoPlay
                  loop
                  playsInline
                  muted={Boolean(reel.sound) || muted}
                  controls={false}
                  preload={activeReelId === reel._id ? "auto" : "metadata"}
                  onLoadedMetadata={(event) => {
                    const safeDuration = Number.isFinite(event.currentTarget.duration)
                      ? event.currentTarget.duration
                      : 0;
                    const syncedCurrentTime =
                      overlayMode && reel._id === initialReelId && initialCurrentTime > 0
                        ? Math.min(initialCurrentTime, safeDuration || initialCurrentTime)
                        : 0;

                    if (syncedCurrentTime > 0) {
                      event.currentTarget.currentTime = syncedCurrentTime;
                    }

                    setProgressState((prev) => ({
                      ...prev,
                      [reel._id]: {
                        currentTime: syncedCurrentTime,
                        duration: safeDuration,
                      },
                    }));
                  }}
                  onTimeUpdate={(event) => {
                    const currentTime = event.currentTarget.currentTime || 0;
                    const duration = Number.isFinite(event.currentTarget.duration)
                      ? event.currentTarget.duration
                      : progressState[reel._id]?.duration || 0;
                    setProgressState((prev) => ({
                      ...prev,
                      [reel._id]: {
                        currentTime,
                        duration,
                      },
                    }));
                    const audio = audioRefs.current[reel._id];
                    if (audio && reel.sound?.duration) {
                      const targetTime = currentTime % reel.sound.duration;
                      if (Math.abs(audio.currentTime - targetTime) > 0.35) {
                        audio.currentTime = targetTime;
                      }
                    }
                  }}
                  onPlay={() => {
                    const audio = audioRefs.current[reel._id];
                    if (audio && !muted) {
                      audio.play().catch(() => undefined);
                    }
                    setPausedState((prev) => ({ ...prev, [reel._id]: false }));
                  }}
                  onPause={() => {
                    audioRefs.current[reel._id]?.pause();
                    if (activeReelId === reel._id) {
                      setPausedState((prev) => ({ ...prev, [reel._id]: true }));
                    }
                  }}
                  onEnded={() => {
                    setProgressState((prev) => ({
                      ...prev,
                      [reel._id]: {
                        currentTime: 0,
                        duration: prev[reel._id]?.duration || 0,
                      },
                    }));
                    if (audioRefs.current[reel._id]) {
                      audioRefs.current[reel._id].currentTime = 0;
                    }
                  }}
                />
                {reel.sound && (
                  <audio
                    ref={(node) => {
                      audioRefs.current[reel._id] = node;
                    }}
                    src={resolveAssetUrl(reel.sound.audioUrl)}
                    loop
                    preload={activeReelId === reel._id ? "auto" : "metadata"}
                    muted={muted}
                  />
                )}
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-black text-sm text-white/60">
                Video unavailable
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-black/10" />

            {(isPaused || playbackHintReelId === reel._id) && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                <div className="rounded-full bg-black/40 p-5 backdrop-blur">
                  {isPaused ? (
                    <Play className="h-10 w-10 text-white" />
                  ) : (
                    <Pause className="h-10 w-10 text-white" />
                  )}
                </div>
              </div>
            )}

            <div className="absolute right-4 top-8 z-20 flex items-center gap-2 sm:right-5 sm:top-9">
              {me?._id === reel.author._id && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      data-reel-action
                      className="rounded-full bg-black/35 p-3 backdrop-blur transition hover:bg-black/55 disabled:opacity-60"
                      aria-label="Open reel menu"
                      disabled={deletingReelId === reel._id}
                    >
                      {deletingReelId === reel._id ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        <MoreHorizontal className="h-5 w-5" />
                      )}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem
                      onSelect={(event) => {
                        event.preventDefault();
                        onRequestDelete(reel);
                      }}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete reel
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              <button
                type="button"
                onClick={() => {
                  if (overlayMode) {
                    onCloseOverlay();
                    return;
                  }

                  onOpenOverlay(reel._id, videoRefs.current[reel._id]?.currentTime || 0);
                }}
                data-reel-action
                className="rounded-full bg-black/35 p-3 backdrop-blur transition hover:bg-black/55"
                aria-label={overlayMode ? "Close viewer" : "Open viewer"}
              >
                {overlayMode ? <X className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
              </button>

              <button
                type="button"
                onClick={() => onToggleMute(reel._id)}
                data-reel-action
                className="rounded-full bg-black/35 p-3 backdrop-blur transition hover:bg-black/55"
                aria-label={muted ? "Turn sound on" : "Mute sound"}
              >
                {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
            </div>

            <div className="relative z-10 flex w-full items-end justify-between gap-4 p-4 pb-8 sm:p-5">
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
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold">{reel.author.displayName}</p>
                      {reel.author.isVerified && <VerifiedBadge className="h-4 w-4" />}
                    </div>
                    <p className="text-xs text-white/65">@{reel.author.username}</p>
                  </div>
                  {me?._id !== reel.author._id && (
                    <button
                      onClick={() => onFollow(reel.author._id)}
                      data-reel-action
                      className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                        isFollowing ? "bg-white/15 text-white" : "bg-white text-black"
                      }`}
                    >
                      {isFollowing ? "Following" : "Follow"}
                    </button>
                  )}
                </div>

                <p className="max-w-xl text-sm leading-6 text-white/92">{reel.caption}</p>
                {reel.sound && (
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-xs font-semibold text-white/85">
                    <Music2 className="h-3.5 w-3.5" />
                    {reel.sound.title}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {REACTION_OPTIONS.filter((option) => (reel.reactions?.[option.type] || 0) > 0)
                    .slice(0, 4)
                    .map((option) => (
                      <span key={option.type} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/80">
                        {option.emoji} {reel.reactions[option.type]}
                      </span>
                    ))}
                </div>

                <div className="rounded-[1.5rem] bg-black/35 p-3 backdrop-blur-md">
                  <button
                    onClick={() => onToggleComments(reel._id)}
                    data-reel-action
                    className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/70"
                  >
                    Replies {reel.comments.length > 0 ? `(${reel.comments.length})` : ""}
                  </button>

                  {showComments && (
                    <div className="mb-3 max-h-36 space-y-2 overflow-y-auto pr-1">
                      {reel.comments.length === 0 ? (
                        <p className="text-sm text-white/60">No replies yet.</p>
                      ) : (
                        reel.comments.map((comment) => (
                          <p key={comment._id} className="text-sm">
                            <span className="inline-flex items-center gap-1 font-semibold">
                              {comment.author.username}
                              {comment.author.isVerified && <VerifiedBadge className="h-3.5 w-3.5" />}
                            </span>{" "}
                            <span className="text-white/85">{comment.text}</span>
                          </p>
                        ))
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      value={commentDrafts[reel._id] || ""}
                      onChange={(event) => onCommentDraftChange(reel._id, event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          onComment(reel._id);
                        }
                      }}
                      placeholder="Write a reply..."
                      className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm text-white placeholder:text-white/45 outline-none"
                    />
                    <button
                      onClick={() => onComment(reel._id)}
                      data-reel-action
                      className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-black"
                    >
                      Send
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-center gap-5 pb-2">
                <div data-reel-action className={reactionPending ? "opacity-60" : ""}>
                  <ReactionButton
                    viewerReaction={reel.viewerReaction}
                    total={reel.reactionTotal}
                    onReact={(reactionType) => onReact(reel._id, reactionType)}
                    onRemove={() => onRemoveReaction(reel._id)}
                    className="flex flex-col items-center gap-1 text-white"
                    countClassName="text-xs font-semibold text-white"
                    pickerClassName="left-auto right-0"
                  />
                </div>

                <button
                  onClick={() => onToggleComments(reel._id)}
                  data-reel-action
                  className="flex flex-col items-center gap-1 text-white"
                >
                  <div className="rounded-full bg-white/10 p-3 backdrop-blur">
                    <MessageCircle className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-semibold">{reel.comments.length}</span>
                </button>

                <button
                  onClick={() => onRequestShare(reel)}
                  data-reel-action
                  className="flex flex-col items-center gap-1 text-white"
                >
                  <div className="rounded-full bg-white/10 p-3 backdrop-blur">
                    <Share2 className="h-6 w-6" />
                  </div>
                  <span className="text-[11px] font-semibold">Share</span>
                </button>

                {me?._id !== reel.author._id && (
                  <button
                    onClick={() => onFollow(reel.author._id)}
                    data-reel-action
                    className="flex flex-col items-center gap-1 text-white"
                  >
                    <div className="rounded-full bg-white/10 p-3 backdrop-blur">
                      <UserPlus className="h-6 w-6" />
                    </div>
                    <span className="text-[11px] font-semibold">
                      {isFollowing ? "Following" : "Follow"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </section>
        );
      })}

      <div ref={sentinelRef} className="flex h-16 items-center justify-center bg-black">
        {loadingMore && <Loader2 className="h-6 w-6 animate-spin text-white/70" />}
      </div>
    </div>
  );
};

const Reels: React.FC = () => {
  const { user: me } = useAuth();
  const [reels, setReels] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [nextOffset, setNextOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [reactionPendingIds, setReactionPendingIds] = useState<Record<string, boolean>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [mutedState, setMutedState] = useState<Record<string, boolean>>({});
  const [overlayReelId, setOverlayReelId] = useState<string | null>(null);
  const [overlayStartTime, setOverlayStartTime] = useState(0);
  const [pageActiveReelId, setPageActiveReelId] = useState<string | null>(null);
  const [overlayActiveReelId, setOverlayActiveReelId] = useState<string | null>(null);
  const [pageResumeReelId, setPageResumeReelId] = useState<string | null>(null);
  const [pendingDeleteReel, setPendingDeleteReel] = useState<Post | null>(null);
  const [pendingShareReel, setPendingShareReel] = useState<Post | null>(null);
  const [deletingReelId, setDeletingReelId] = useState<string | null>(null);
  const { toast } = useToast();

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
    const response = await fetchReelsPage(offset, PAGE_SIZE);
    const validItems = ensureArray<Post>(response?.items).filter((item) => Boolean(getReelVideoUrl(item)));

    if (replace) {
      setReels(validItems);
    } else {
      mergeReels(validItems);
    }

    setNextOffset(Number(response?.nextOffset || 0));
    setHasMore(Boolean(response?.hasMore));
    setLoadError(null);
  }, [mergeReels]);

  useEffect(() => {
    loadPage(0, true)
      .catch(() => {
        setReels([]);
        setHasMore(false);
        setLoadError("Reels aren’t loading right now.");
      })
      .finally(() => setLoading(false));
  }, [loadPage]);

  useEffect(() => {
    if (!overlayReelId) {
      document.body.style.overflow = "";
      return;
    }

    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [overlayReelId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        Boolean(target)
        && (
          target?.tagName === "INPUT"
          || target?.tagName === "TEXTAREA"
          || target?.isContentEditable
        );

      if (isTyping) {
        return;
      }

      if (event.key === "Escape" && overlayReelId) {
        event.preventDefault();
        setPageResumeReelId(overlayActiveReelId || overlayReelId);
        setOverlayReelId(null);
        setOverlayStartTime(0);
        setOverlayActiveReelId(null);
        return;
      }

      if (event.key.toLowerCase() !== "f") {
        return;
      }

      event.preventDefault();

      if (overlayReelId) {
        setPageResumeReelId(overlayActiveReelId || overlayReelId);
        setOverlayReelId(null);
        setOverlayStartTime(0);
        setOverlayActiveReelId(null);
        return;
      }

      const focusedReelId = pageActiveReelId || reels[0]?._id || null;
      if (!focusedReelId) {
        return;
      }

      setOverlayReelId(focusedReelId);
      setOverlayStartTime(0);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [overlayReelId, pageActiveReelId, reels]);

  useEffect(() => {
    if (pageResumeReelId && pageActiveReelId === pageResumeReelId) {
      setPageResumeReelId(null);
    }
  }, [pageActiveReelId, pageResumeReelId]);

  const handleLoadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) {
      return;
    }

    setLoadingMore(true);
    loadPage(nextOffset)
      .catch(() => {
        setLoadError("More reels couldn’t be loaded right now.");
      })
      .finally(() => setLoadingMore(false));
  }, [hasMore, loadPage, loading, loadingMore, nextOffset]);

  const patchReel = useCallback((updated: Post) => {
    setReels((prev) => prev.map((reel) => (reel._id === updated._id ? updated : reel)));
  }, []);

  const applyReactionSummary = useCallback((reelId: string, summary: ReactionSummary) => {
    if (!me?._id) {
      return;
    }

    setReels((prev) =>
      prev.map((reel) => {
        if (reel._id !== reelId) {
          return reel;
        }

        const nextLikes = new Set(reel.likes);
        if (summary.viewerReaction === "like") {
          nextLikes.add(me._id);
        } else {
          nextLikes.delete(me._id);
        }

        return {
          ...reel,
          likes: Array.from(nextLikes),
          reactions: summary.counts,
          reactionTotal: summary.total,
          viewerReaction: summary.viewerReaction,
        };
      })
    );
  }, [me?._id]);

  const handleReaction = async (reelId: string, reactionType: ReactionType) => {
    if (reactionPendingIds[reelId]) {
      return;
    }

    setReactionPendingIds((prev) => ({ ...prev, [reelId]: true }));
    try {
      const summary = await apiClient<ReactionSummary>("/reactions", {
        method: "POST",
        body: {
          reelId,
          type: reactionType,
        },
      });
      applyReactionSummary(reelId, summary);
    } catch (error) {
      console.error(error);
    } finally {
      setReactionPendingIds((prev) => ({ ...prev, [reelId]: false }));
    }
  };

  const handleRemoveReaction = async (reelId: string) => {
    if (reactionPendingIds[reelId]) {
      return;
    }

    setReactionPendingIds((prev) => ({ ...prev, [reelId]: true }));
    try {
      const summary = await apiClient<ReactionSummary>("/reactions", {
        method: "DELETE",
        body: {
          reelId,
        },
      });
      applyReactionSummary(reelId, summary);
    } catch (error) {
      console.error(error);
    } finally {
      setReactionPendingIds((prev) => ({ ...prev, [reelId]: false }));
    }
  };

  const handleComment = async (reelId: string) => {
    const text = commentDrafts[reelId]?.trim();
    if (!text) {
      return;
    }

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

  const toggleComments = (reelId: string) => {
    setExpandedComments((prev) => ({ ...prev, [reelId]: !prev[reelId] }));
  };

  const handleDeleteReel = async () => {
    if (!pendingDeleteReel || deletingReelId) {
      return;
    }

    const reelId = pendingDeleteReel._id;
    setDeletingReelId(reelId);

    try {
      const response = await apiClient<{ success: boolean; message: string }>(`/reels/${reelId}`, {
        method: "DELETE",
      });

      setReels((prev) => prev.filter((reel) => reel._id !== reelId));
      setExpandedComments((prev) => {
        const next = { ...prev };
        delete next[reelId];
        return next;
      });
      setCommentDrafts((prev) => {
        const next = { ...prev };
        delete next[reelId];
        return next;
      });
      setMutedState((prev) => {
        const next = { ...prev };
        delete next[reelId];
        return next;
      });
      setReactionPendingIds((prev) => {
        const next = { ...prev };
        delete next[reelId];
        return next;
      });

      if (overlayReelId === reelId || overlayActiveReelId === reelId) {
        setOverlayReelId(null);
        setOverlayActiveReelId(null);
        setOverlayStartTime(0);
      }
      if (pageActiveReelId === reelId) {
        setPageActiveReelId(null);
      }
      if (pageResumeReelId === reelId) {
        setPageResumeReelId(null);
      }

      setPendingDeleteReel(null);
      toast({
        title: "Reel deleted",
        description: response.message || "Your reel was removed.",
      });
    } catch (error) {
      console.error(error);
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "Your reel could not be deleted.",
        variant: "destructive",
      });
    } finally {
      setDeletingReelId(null);
    }
  };

  const playableReels = useMemo(
    () => reels.filter((reel) => Boolean(getReelVideoUrl(reel))),
    [reels]
  );
  const emptyState = useMemo(() => playableReels.length === 0 && !loading, [loading, playableReels.length]);
  const currentReelId =
    overlayActiveReelId || overlayReelId || pageActiveReelId || playableReels[0]?._id || null;
  const currentReelIndex = currentReelId ? playableReels.findIndex((reel) => reel._id === currentReelId) : -1;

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
        <p className="font-display text-3xl font-bold gradient-text">
          {loadError ? "Reels are taking a break" : "No reels yet"}
        </p>
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          {loadError || "Share your first reel and it’ll show up here."}
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="-mx-4 -my-6 h-[calc(100vh-1rem)]">
        <div className="pointer-events-none fixed right-8 top-24 z-30 hidden md:block">
          <Link
            to="/create-reel"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-black shadow-[0_18px_60px_rgba(0,0,0,0.35)]"
          >
            <Plus className="h-4 w-4" />
            New reel
          </Link>
        </div>

        {!overlayReelId && (
          <ReelSurface
            reels={playableReels}
            me={me}
            mutedState={mutedState}
            reactionPendingIds={reactionPendingIds}
            expandedComments={expandedComments}
            commentDrafts={commentDrafts}
            hasMore={hasMore}
            loadingMore={loadingMore}
            overlayMode={false}
            initialReelId={pageResumeReelId}
            onLoadMore={handleLoadMore}
            onToggleMute={toggleMute}
            onToggleComments={toggleComments}
            onCommentDraftChange={(reelId, value) =>
              setCommentDrafts((prev) => ({ ...prev, [reelId]: value }))
            }
            onReact={handleReaction}
            onRemoveReaction={handleRemoveReaction}
            onComment={handleComment}
            onFollow={handleFollow}
            onOpenOverlay={(reelId, currentTime) => {
              setOverlayReelId(reelId);
              setOverlayStartTime(currentTime);
            }}
            onCloseOverlay={() => {
              setPageResumeReelId(overlayActiveReelId || overlayReelId);
              setOverlayReelId(null);
              setOverlayStartTime(0);
            }}
            onActiveReelChange={setPageActiveReelId}
            onRequestDelete={setPendingDeleteReel}
            onRequestShare={setPendingShareReel}
            deletingReelId={deletingReelId}
          />
        )}
      </div>

      {overlayReelId && (
        <div className="fixed inset-0 z-[80] bg-black">
          <div className="pointer-events-none absolute left-4 top-4 z-[90] rounded-full bg-black/35 px-3 py-1 text-xs font-semibold text-white/80 backdrop-blur sm:left-5 sm:top-5">
            {currentReelIndex >= 0 ? `${currentReelIndex + 1} / ${playableReels.length}` : `${playableReels.length}`}
          </div>
          <ReelSurface
            reels={playableReels}
            me={me}
            mutedState={mutedState}
            reactionPendingIds={reactionPendingIds}
            expandedComments={expandedComments}
            commentDrafts={commentDrafts}
            hasMore={hasMore}
            loadingMore={loadingMore}
            overlayMode
            initialReelId={overlayReelId}
            initialCurrentTime={overlayStartTime}
            onLoadMore={handleLoadMore}
            onToggleMute={toggleMute}
            onToggleComments={toggleComments}
            onCommentDraftChange={(reelId, value) =>
              setCommentDrafts((prev) => ({ ...prev, [reelId]: value }))
            }
            onReact={handleReaction}
            onRemoveReaction={handleRemoveReaction}
            onComment={handleComment}
            onFollow={handleFollow}
            onOpenOverlay={(reelId, currentTime) => {
              setOverlayReelId(reelId);
              setOverlayStartTime(currentTime);
            }}
            onCloseOverlay={() => {
              setPageResumeReelId(overlayActiveReelId || overlayReelId);
              setOverlayReelId(null);
              setOverlayStartTime(0);
              setOverlayActiveReelId(null);
            }}
            onActiveReelChange={setOverlayActiveReelId}
            onRequestDelete={setPendingDeleteReel}
            onRequestShare={setPendingShareReel}
            deletingReelId={deletingReelId}
          />
        </div>
      )}

      <AlertDialog
        open={Boolean(pendingDeleteReel)}
        onOpenChange={(open) => {
          if (!open && !deletingReelId) {
            setPendingDeleteReel(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this reel?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the reel from your profile and the reel feed. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(deletingReelId)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleDeleteReel();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletingReelId ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ShareToDMModal
        open={Boolean(pendingShareReel)}
        onClose={() => setPendingShareReel(null)}
        content={pendingShareReel}
        kind="reel"
      />
    </>
  );
};

export default Reels;
