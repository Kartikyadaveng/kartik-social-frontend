import React, { useEffect, useRef, useState } from "react";
import type { Post } from "@/types";
import { useAuth } from "@/contexts/AuthContext";
import { apiClient, resolveAssetUrl } from "@/api/client";
import {
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  MoreHorizontal,
  Trash2,
} from "lucide-react";

interface PostCardProps {
  post: Post;
  onUpdate?: (post: Post) => void;
  onDelete?: (postId: string) => void;
}

const PostCard: React.FC<PostCardProps> = ({ post, onUpdate, onDelete }) => {
  const { user } = useAuth();
  const [comment, setComment] = useState("");
  const [showComments, setShowComments] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [likePending, setLikePending] = useState(false);
  const lastTapRef = useRef(0);
  const singleTapTimeoutRef = useRef<number | null>(null);

  const author = post?.author || {
    _id: "unknown",
    username: "unknown",
    displayName: "Someone",
    avatar: "",
  };

  const likes = post?.likes || [];
  const comments = post?.comments || [];
  const media = post?.media || [];
  const primaryMediaUrl = resolveAssetUrl(media[0]?.url);
  const isLiked = user ? likes.includes(user._id) : false;
  const isOwnPost = user?._id === author._id;

  const handleLike = async () => {
    if (likePending) return;

    setLikePending(true);
    try {
      const updated = await apiClient<Post>(`/posts/${post._id}/like`, { method: "POST" });
      onUpdate?.(updated);
    } catch (err) {
      console.error("Like failed:", err);
    } finally {
      setLikePending(false);
    }
  };

  const triggerHeartBurst = () => {
    setShowHeartBurst(false);
    window.setTimeout(() => {
      setShowHeartBurst(true);
    }, 0);
  };

  const handleMediaTap = () => {
    const now = Date.now();
    const isDoubleTap = now - lastTapRef.current <= 300;

    if (isDoubleTap) {
      if (singleTapTimeoutRef.current) {
        window.clearTimeout(singleTapTimeoutRef.current);
        singleTapTimeoutRef.current = null;
      }

      lastTapRef.current = 0;
      triggerHeartBurst();

      if (!isLiked) {
        handleLike().catch?.(() => undefined);
      }

      return;
    }

    lastTapRef.current = now;
    if (singleTapTimeoutRef.current) {
      window.clearTimeout(singleTapTimeoutRef.current);
    }

    singleTapTimeoutRef.current = window.setTimeout(() => {
      setIsPreviewOpen(true);
      singleTapTimeoutRef.current = null;
    }, 300);
  };

  const handleComment = async () => {
    if (!comment.trim()) return;

    try {
      const updated = await apiClient<Post>(`/posts/${post._id}/comment`, {
        method: "POST",
        body: { text: comment },
      });

      onUpdate?.(updated);
      setComment("");
    } catch (err) {
      console.error("Comment failed:", err);
    }
  };

  const handleDelete = async () => {
    if (!isOwnPost || deleting) return;
    const confirmed = window.confirm("Delete this post for good?");
    if (!confirmed) return;

    setDeleting(true);
    try {
      await apiClient<{ ok: true }>(`/posts/${post._id}`, { method: "DELETE" });
      onDelete?.(post._id);
    } catch (err) {
      console.error("Delete failed:", err);
    } finally {
      setDeleting(false);
    }
  };

  const timeAgo = (date?: string) => {
    if (!date) return "now";

    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);

    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    return `${Math.floor(hrs / 24)}d`;
  };

  useEffect(() => {
    if (!isPreviewOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsPreviewOpen(false);
      }
    };

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [isPreviewOpen]);

  useEffect(() => {
    if (!showHeartBurst) return;

    const timeoutId = window.setTimeout(() => {
      setShowHeartBurst(false);
    }, 850);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [showHeartBurst]);

  useEffect(() => {
    return () => {
      if (singleTapTimeoutRef.current) {
        window.clearTimeout(singleTapTimeoutRef.current);
      }
    };
  }, []);

  return (
    <article className="mb-6 overflow-hidden rounded-[1.75rem] border border-border/70 bg-card/80 shadow-[0_20px_80px_rgba(0,0,0,0.24)] backdrop-blur-xl">
      <div className="flex items-center justify-between p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-secondary">
            {author.avatar ? (
              <img
                src={resolveAssetUrl(author.avatar)}
                alt={author.displayName || "Profile photo"}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="font-bold text-primary">{author.displayName?.[0] || "U"}</span>
            )}
          </div>

          <div>
            <p className="text-sm font-semibold">{author.displayName || "Someone"}</p>
            <p className="text-xs text-muted-foreground">{`@${author.username} · ${timeAgo(post.createdAt)}`}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isOwnPost && (
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="text-muted-foreground transition-colors hover:text-destructive disabled:opacity-50"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          )}
          <MoreHorizontal className="h-5 w-5 text-muted-foreground" />
        </div>
      </div>

      {media.length > 0 && (
        <div className="relative aspect-square bg-muted">
          {media[0]?.type === "video" ? (
            <video src={primaryMediaUrl} controls className="h-full w-full object-cover" />
          ) : (
            <button
              type="button"
              onPointerUp={handleMediaTap}
              className="block h-full w-full cursor-zoom-in"
            >
              <img src={primaryMediaUrl} alt="Post" className="h-full w-full object-cover" />
            </button>
          )}
          {showHeartBurst && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <Heart className="h-24 w-24 animate-[ping_0.45s_ease-out_1] fill-white text-white drop-shadow-[0_8px_30px_rgba(0,0,0,0.45)]" />
              <Heart className="absolute h-20 w-20 animate-[pulse_0.75s_ease-out_1] fill-white text-white drop-shadow-[0_8px_30px_rgba(0,0,0,0.45)]" />
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between p-4">
        <div className="flex items-center gap-4">
          <button onClick={handleLike} disabled={likePending} className="disabled:opacity-60">
            <Heart
              className={`h-6 w-6 ${
                isLiked ? "fill-red-500 text-red-500" : "text-foreground"
              }`}
            />
          </button>

          <button onClick={() => setShowComments(!showComments)}>
            <MessageCircle className="h-6 w-6 text-foreground" />
          </button>

          <Share2 className="h-6 w-6 text-foreground" />
        </div>

        <Bookmark className="h-6 w-6 text-foreground" />
      </div>

      <div className="px-4 pb-2">
        <p className="text-sm font-semibold">{likes.length} likes</p>
        <p className="mt-1 text-sm">
          <span className="font-semibold">{author.username}</span>{" "}
          {post.caption}
        </p>
        {isOwnPost && (
          <p className="mt-2 text-xs uppercase tracking-[0.24em] text-primary/80">Shared by you</p>
        )}
      </div>

      {comments.length > 0 && (
        <button
          onClick={() => setShowComments(!showComments)}
          className="px-4 pb-2 text-sm text-muted-foreground"
        >
          See all {comments.length} replies
        </button>
      )}

      {showComments && (
        <div className="space-y-2 px-4 pb-2">
          {comments.map((c) => (
            <p key={c._id} className="text-sm">
              <span className="font-semibold">{c.author?.username || "member"}</span>{" "}
              {c.text}
            </p>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 border-t border-border p-4">
        <input
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleComment()}
          placeholder="Write a reply..."
          className="flex-1 bg-transparent text-sm outline-none"
        />

        {comment.trim() && (
          <button onClick={handleComment} className="text-sm font-semibold text-primary">
            Send
          </button>
        )}
      </div>

      {isPreviewOpen && media[0]?.type !== "video" && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setIsPreviewOpen(false)}
        >
          <div
            className="relative max-h-[92vh] max-w-[92vw] overflow-hidden rounded-[1.5rem] border border-white/10 bg-black/40 shadow-[0_30px_120px_rgba(0,0,0,0.55)]"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={primaryMediaUrl}
              alt="Full view"
              className="max-h-[92vh] max-w-[92vw] object-contain"
            />
          </div>
        </div>
      )}
    </article>
  );
};

export default PostCard;
