import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { apiClient, ensureArray, resolveAssetUrl } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import type { Post, ProfileSummary, User } from "@/types";
import VerifiedBadge from "@/components/VerifiedBadge";
import { Clapperboard, Grid3X3, Loader2, LockKeyhole, MessageCircle, Users, X } from "lucide-react";

type PublicTab = "posts" | "reels";
type FollowSheet = "followers" | "following" | null;

const formatDate = (value?: string) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const isVideoPost = (post: Post) => post.media.some((item) => item.type === "video");

const MediaThumb: React.FC<{ post: Post }> = ({ post }) => {
  const primaryMedia = post.media[0];

  if (!primaryMedia) {
    return <div className="flex h-full w-full items-center justify-center p-4 text-xs text-muted-foreground">No preview</div>;
  }

  if (primaryMedia.type === "video") {
    return <video src={resolveAssetUrl(primaryMedia.url)} className="h-full w-full object-cover" muted playsInline />;
  }

  return <img src={resolveAssetUrl(primaryMedia.url)} alt="" className="h-full w-full object-cover" />;
};

const ProfileView: React.FC = () => {
  const { id = "" } = useParams();
  const { user: me } = useAuth();
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [reels, setReels] = useState<Post[]>([]);
  const [followers, setFollowers] = useState<User[]>([]);
  const [following, setFollowing] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isPrivateView, setIsPrivateView] = useState(false);
  const [activeTab, setActiveTab] = useState<PublicTab>("posts");
  const [followSheet, setFollowSheet] = useState<FollowSheet>(null);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [followPending, setFollowPending] = useState(false);
  const [privacyActionPending, setPrivacyActionPending] = useState(false);

  const loadProfile = useCallback(async () => {
    setError("");
    setMessage("");
    setIsPrivateView(false);
    const summary = await apiClient<ProfileSummary>(`/users/${id}`);
    setProfile(summary);

    if (summary.isBlockedByMe) {
      setMessage("You blocked this user. Unblock them to view their profile again.");
      setPosts([]);
      setReels([]);
      setFollowers([]);
      setFollowing([]);
      return;
    }

    try {
      const [profilePosts, profileReels, profileFollowers, profileFollowing] = await Promise.all([
        apiClient<Post[]>(`/users/${id}/posts`),
        apiClient<Post[]>(`/users/${id}/reels`),
        apiClient<User[]>(`/users/${id}/followers`),
        apiClient<User[]>(`/users/${id}/following`),
      ]);
      setPosts(ensureArray<Post>(profilePosts).filter((post) => !isVideoPost(post)));
      setReels(ensureArray<Post>(profileReels));
      setFollowers(ensureArray<User>(profileFollowers));
      setFollowing(ensureArray<User>(profileFollowing));
    } catch (issue) {
      const message = issue instanceof Error ? issue.message : "Couldn't load this profile";
      if (message.toLowerCase().includes("private")) {
        setMessage("This account is private");
        setIsPrivateView(true);
        setPosts([]);
        setReels([]);
        setFollowers([]);
        setFollowing([]);
        return;
      }
      throw issue;
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    setError("");
    setMessage("");
    loadProfile()
      .catch((issue) => {
        console.error(issue);
        setError(issue instanceof Error ? issue.message : "Couldn't load this profile");
      })
      .finally(() => setLoading(false));
  }, [loadProfile]);

  const isFollowing = useMemo(
    () => Boolean(me && profile?.followers.includes(me._id)),
    [me, profile]
  );

  const displayedItems = activeTab === "posts" ? posts : reels;

  const handleFollowToggle = async () => {
    if (!profile || followPending) return;
    setFollowPending(true);
    try {
      await apiClient<User>(`/users/${profile._id}/follow`, { method: "POST" });
      await loadProfile();
    } catch (issue) {
      console.error(issue);
      setError(issue instanceof Error ? issue.message : "Couldn't update follow");
    } finally {
      setFollowPending(false);
    }
  };

  const handleBlockUser = async () => {
    if (!profile || privacyActionPending) return;
    setPrivacyActionPending(true);
    try {
      await apiClient(`/users/block/${profile._id}`, { method: "POST" });
      setProfile((current) => (
        current
          ? {
            ...current,
            isBlockedByMe: true,
          }
          : current
      ));
      setPosts([]);
      setReels([]);
      setFollowers([]);
      setFollowing([]);
      setError("");
      setMessage("You blocked this user. Unblock them to view their profile again.");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Couldn't block user");
    } finally {
      setPrivacyActionPending(false);
    }
  };

  const handleUnblockUser = async () => {
    if (!profile || privacyActionPending) return;
    setPrivacyActionPending(true);
    try {
      await apiClient(`/users/block/${profile._id}`, { method: "DELETE" });
      setError("");
      setMessage("User unblocked");
      await loadProfile();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Couldn't unblock user");
    } finally {
      setPrivacyActionPending(false);
    }
  };

  const handleRestrictUser = async () => {
    if (!profile || privacyActionPending) return;
    setPrivacyActionPending(true);
    try {
      const nextRestricted = !profile.isRestrictedByMe;
      await apiClient(`/users/restrict/${profile._id}`, {
        method: nextRestricted ? "POST" : "DELETE",
      });
      setProfile((current) => (
        current
          ? {
            ...current,
            isRestrictedByMe: nextRestricted,
          }
          : current
      ));
      setError("");
      setMessage(nextRestricted ? "User restricted" : "User unrestricted");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Couldn't restrict user");
    } finally {
      setPrivacyActionPending(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (!profile) {
    return <p className="py-24 text-center text-muted-foreground">{error || "This profile isn't available."}</p>;
  }

  return (
    <>
      <div className="space-y-6 py-6">
        <section className="overflow-hidden rounded-[2rem] border border-border/70 bg-card/75 shadow-[0_25px_100px_rgba(0,0,0,0.18)] backdrop-blur">
          <div className="bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.18),transparent_40%),linear-gradient(135deg,rgba(255,132,98,0.24),rgba(37,99,235,0.14))] p-6 md:p-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-start">
              <div className="h-28 w-28 overflow-hidden rounded-full border-4 border-white/70 bg-secondary shadow-xl md:h-36 md:w-36">
                {profile.avatar ? (
                  <img src={resolveAssetUrl(profile.avatar)} alt={profile.displayName} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-4xl font-bold text-primary">
                    {profile.displayName?.[0] || "S"}
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h1 className="truncate font-display text-3xl font-bold text-foreground">{profile.displayName}</h1>
                      {profile.isVerified && <VerifiedBadge />}
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">@{profile.username}</p>
                    <p className="mt-4 max-w-2xl text-sm leading-6 text-foreground/80">{profile.bio || "No bio yet."}</p>
                  </div>

                  {me && me._id !== profile._id && (
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={handleFollowToggle}
                        disabled={followPending}
                        className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${isFollowing ? "bg-secondary text-secondary-foreground" : "bg-primary text-primary-foreground"} disabled:opacity-50`}
                      >
                        {isFollowing ? "Following" : "Follow"}
                      </button>
                      <button
                        type="button"
                        onClick={() => window.location.assign(`/messages?to=${profile._id}`)}
                        className="rounded-full border border-border bg-background/80 px-5 py-2.5 text-sm font-semibold"
                      >
                        Message
                      </button>
                      <button
                        type="button"
                        onClick={handleRestrictUser}
                        disabled={privacyActionPending || profile.isBlockedByMe}
                        className="rounded-full border border-border bg-background/80 px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
                      >
                        {profile.isRestrictedByMe ? "Unrestrict User" : "Restrict User"}
                      </button>
                      <button
                        type="button"
                        onClick={profile.isBlockedByMe ? handleUnblockUser : handleBlockUser}
                        disabled={privacyActionPending}
                        className={`rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50 ${
                          profile.isBlockedByMe
                            ? "border border-border bg-background/80 text-foreground"
                            : "bg-destructive text-destructive-foreground"
                        }`}
                      >
                        {profile.isBlockedByMe ? "Unblock User" : "Block User"}
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-6 grid grid-cols-3 gap-3 md:max-w-lg">
                  <div className="rounded-[1.25rem] border border-border/70 bg-background/70 px-4 py-4 text-left">
                    <p className="font-display text-2xl font-bold">{profile.stats.posts}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.22em] text-muted-foreground">Posts</p>
                  </div>
                  <button type="button" onClick={() => setFollowSheet("followers")} className="rounded-[1.25rem] border border-border/70 bg-background/70 px-4 py-4 text-left">
                    <p className="font-display text-2xl font-bold">{profile.stats.followers}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.22em] text-muted-foreground">Followers</p>
                  </button>
                  <button type="button" onClick={() => setFollowSheet("following")} className="rounded-[1.25rem] border border-border/70 bg-background/70 px-4 py-4 text-left">
                    <p className="font-display text-2xl font-bold">{profile.stats.following}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.22em] text-muted-foreground">Following</p>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {(error || message) && (
          <div
            className={`rounded-2xl border px-4 py-3 text-sm ${
              error
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : "border-primary/30 bg-primary/10 text-primary"
            }`}
          >
            {error || message}
          </div>
        )}

        {isPrivateView ? (
          <section className="rounded-[2rem] border border-border/70 bg-card/75 px-6 py-16 text-center shadow-[0_20px_80px_rgba(0,0,0,0.1)] backdrop-blur">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
              <LockKeyhole className="h-7 w-7" />
            </div>
            <p className="mt-5 font-display text-2xl font-bold text-foreground">This account is private</p>
            <p className="mt-3 text-sm text-muted-foreground">Follow this account to see posts and reels.</p>
          </section>
        ) : (
          <>
            <section className="rounded-[2rem] border border-border/70 bg-card/75 p-3 shadow-[0_20px_80px_rgba(0,0,0,0.1)] backdrop-blur md:p-4">
              <div className="grid grid-cols-2 gap-2">
                {[
                  { key: "posts" as const, label: "Posts", icon: Grid3X3, count: posts.length },
                  { key: "reels" as const, label: "Reels", icon: Clapperboard, count: reels.length },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={`rounded-[1.2rem] px-4 py-3 text-left transition ${active ? "bg-primary text-primary-foreground shadow-lg" : "bg-background/70 text-muted-foreground hover:bg-secondary"}`}
                    >
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4" />
                        <span className="text-sm font-semibold">{tab.label}</span>
                      </div>
                      <p className={`mt-2 text-xs ${active ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{tab.count} items</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {displayedItems.length === 0 ? (
              <div className="rounded-[2rem] border border-dashed border-border/70 bg-card/40 px-6 py-16 text-center">
                <p className="font-display text-2xl font-bold text-foreground">{activeTab === "posts" ? "No posts yet" : "No reels yet"}</p>
                <p className="mt-3 text-sm text-muted-foreground">Nothing has been shared here yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 md:gap-3">
                {displayedItems.map((post) => (
                  <button key={post._id} type="button" onClick={() => setSelectedPost(post)} className="group relative aspect-square overflow-hidden rounded-[1.4rem] bg-muted text-left">
                    <MediaThumb post={post} />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-4 px-3 py-3 text-sm font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                      <span>{post.reactionTotal} reactions</span>
                      <span>{post.comments.length} comments</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {selectedPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 py-6 backdrop-blur-sm" onClick={() => setSelectedPost(null)}>
          <div className="grid max-h-[92vh] w-full max-w-5xl overflow-hidden rounded-[2rem] bg-card shadow-[0_30px_120px_rgba(0,0,0,0.45)] md:grid-cols-[1.2fr_0.8fr]" onClick={(event) => event.stopPropagation()}>
            <div className="min-h-[320px] bg-black">
              {selectedPost.media[0]?.type === "video" ? (
                <video src={resolveAssetUrl(selectedPost.media[0].url)} className="h-full w-full object-contain" controls autoPlay playsInline />
              ) : (
                <img src={resolveAssetUrl(selectedPost.media[0]?.url)} alt="" className="h-full w-full object-contain" />
              )}
            </div>
            <div className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-2">
                  <p className="font-semibold">@{selectedPost.author.username}</p>
                  {selectedPost.author.isVerified && <VerifiedBadge />}
                </div>
                <button type="button" onClick={() => setSelectedPost(null)} className="rounded-full bg-secondary p-2 text-muted-foreground">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{formatDate(selectedPost.createdAt)}</p>
              <p className="mt-4 text-sm leading-6 text-foreground">{selectedPost.caption || "No caption yet"}</p>
              <div className="mt-4 flex gap-6 border-y border-border py-4 text-sm">
                <span>{selectedPost.reactionTotal} reactions</span>
                <span>{selectedPost.comments.length} comments</span>
              </div>
              <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
                {selectedPost.comments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No comments yet.</p>
                ) : (
                  selectedPost.comments.map((comment) => (
                    <div key={comment._id} className="rounded-2xl bg-secondary/60 px-4 py-3">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold">@{comment.author.username}</p>
                        {comment.author.isVerified && <VerifiedBadge className="h-3.5 w-3.5" />}
                      </div>
                      <p className="mt-1 text-sm text-foreground/85">{comment.text}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {followSheet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm" onClick={() => setFollowSheet(null)}>
          <div className="w-full max-w-xl rounded-[2rem] bg-card p-6 shadow-[0_30px_120px_rgba(0,0,0,0.3)]" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-primary/10 p-3 text-primary">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-2xl font-bold">{followSheet === "followers" ? "Followers" : "Following"}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{followSheet === "followers" ? "People following this profile." : "People this account follows."}</p>
                </div>
              </div>
              <button type="button" onClick={() => setFollowSheet(null)} className="rounded-full bg-secondary p-2">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 max-h-[60vh] space-y-3 overflow-y-auto pr-1">
              {(followSheet === "followers" ? followers : following).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
                  {followSheet === "followers" ? "No followers yet." : "Not following anyone yet."}
                </div>
              ) : (
                (followSheet === "followers" ? followers : following).map((person) => (
                  <div key={person._id} className="flex items-center gap-3 rounded-[1.3rem] border border-border/70 bg-background/70 px-4 py-3">
                    <div className="h-12 w-12 overflow-hidden rounded-full bg-secondary">
                      {person.avatar ? (
                        <img src={resolveAssetUrl(person.avatar)} alt={person.displayName} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-semibold text-primary">{person.displayName?.[0] || "U"}</div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold">{person.displayName}</p>
                        {person.isVerified && <VerifiedBadge className="h-3.5 w-3.5" />}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">@{person.username}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ProfileView;
