import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { apiClient, ensureArray, resolveAssetUrl } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import type { Comment, Post, ProfileSummary, User } from "@/types";
import VerifiedBadge from "@/components/VerifiedBadge";
import {
  Clapperboard,
  Grid3X3,
  Heart,
  Loader2,
  LockKeyhole,
  MessageCircle,
  Settings,
  Trash2,
  Users,
  X,
} from "lucide-react";

type ProfileTab = "posts" | "reels" | "likes" | "comments";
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
    return (
      <div className="flex h-full w-full items-center justify-center p-4 text-center text-xs text-muted-foreground">
        {post.caption || "Nothing shared yet"}
      </div>
    );
  }

  if (primaryMedia.type === "video") {
    return (
      <video
        src={resolveAssetUrl(primaryMedia.url)}
        className="h-full w-full object-cover"
        muted
        playsInline
      />
    );
  }

  return <img src={resolveAssetUrl(primaryMedia.url)} alt="" className="h-full w-full object-cover" />;
};

const ContentGrid: React.FC<{
  items: Post[];
  emptyLabel: string;
  onSelect: (post: Post) => void;
}> = ({ items, emptyLabel, onSelect }) => {
  if (items.length === 0) {
    return (
      <div className="rounded-[2rem] border border-dashed border-border/70 bg-card/40 px-6 py-16 text-center">
        <p className="font-display text-2xl font-bold text-foreground">{emptyLabel}</p>
        <p className="mt-3 text-sm text-muted-foreground">Share something new and it will show up here.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-2 md:gap-3">
      {items.map((post) => (
        <button
          key={post._id}
          type="button"
          onClick={() => onSelect(post)}
          className="group relative aspect-square overflow-hidden rounded-[1.4rem] bg-muted text-left"
        >
          <MediaThumb post={post} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
          <div className="absolute right-3 top-3 rounded-full bg-black/45 px-2 py-1 text-[11px] font-semibold text-white">
            {isVideoPost(post) ? "Reel" : "Post"}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-4 px-3 py-3 text-sm font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
            <span>{post.reactionTotal} reactions</span>
            <span>{post.comments.length} comments</span>
          </div>
        </button>
      ))}
    </div>
  );
};

const Profile: React.FC = () => {
  const { id } = useParams();
  const { user: me, updateProfile, deleteAccount } = useAuth();
  const [profile, setProfile] = useState<ProfileSummary | User | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [likedPosts, setLikedPosts] = useState<Post[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [followers, setFollowers] = useState<User[]>([]);
  const [following, setFollowing] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [followSheet, setFollowSheet] = useState<FollowSheet>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [profileForm, setProfileForm] = useState({
    username: "",
    displayName: "",
    bio: "",
    avatarFile: null as File | null,
  });
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const isMe = !id || id === "me" || id === me?._id;

  const loadOwnProfile = useCallback(async () => {
    const [summary, myPosts, myLikes, myComments, myFollowers, myFollowing] = await Promise.all([
      apiClient<ProfileSummary>("/users/me"),
      apiClient<Post[]>("/users/me/posts"),
      apiClient<Post[]>("/users/me/likes"),
      apiClient<Comment[]>("/users/me/comments"),
      apiClient<User[]>("/users/me/followers"),
      apiClient<User[]>("/users/me/following"),
    ]);

    setProfile(summary);
    setPosts(ensureArray<Post>(myPosts));
    setLikedPosts(ensureArray<Post>(myLikes));
    setComments(ensureArray<Comment>(myComments));
    setFollowers(ensureArray<User>(myFollowers));
    setFollowing(ensureArray<User>(myFollowing));
    setProfileForm({
      username: summary.username,
      displayName: summary.displayName,
      bio: summary.bio || "",
      avatarFile: null,
    });
  }, []);

  const loadPublicProfile = useCallback(async (targetId: string) => {
    const [publicUser, publicPosts] = await Promise.all([
      apiClient<User>(`/users/${targetId}`),
      apiClient<Post[]>(`/posts/user/${targetId}`),
    ]);

    setProfile(publicUser);
    setPosts(ensureArray<Post>(publicPosts));
    setLikedPosts([]);
    setComments([]);
    setFollowers([]);
    setFollowing([]);
    setProfileForm({
      username: publicUser.username,
      displayName: publicUser.displayName,
      bio: publicUser.bio || "",
      avatarFile: null,
    });
  }, []);

  const reloadProfile = useCallback(async () => {
    setError("");
    if (isMe) {
      await loadOwnProfile();
      return;
    }

    if (id) {
      await loadPublicProfile(id);
    }
  }, [id, isMe, loadOwnProfile, loadPublicProfile]);

  useEffect(() => {
    setLoading(true);
    reloadProfile()
      .catch((loadError) => {
        console.error(loadError);
        setError(loadError instanceof Error ? loadError.message : "Couldn't load this profile");
      })
      .finally(() => setLoading(false));
  }, [reloadProfile]);

  const postsOnly = useMemo(() => posts.filter((post) => !isVideoPost(post)), [posts]);
  const reelsOnly = useMemo(() => posts.filter((post) => isVideoPost(post)), [posts]);

  const isFollowingProfile = useMemo(
    () => Boolean(me && profile && profile.followers.includes(me._id)),
    [me, profile]
  );

  const stats = useMemo(() => {
    if (profile && "stats" in profile) {
      return profile.stats;
    }

    return {
      posts: posts.length,
      followers: profile?.followers.length || 0,
      following: profile?.following.length || 0,
    };
  }, [posts.length, profile]);

  const tabItems = useMemo(() => {
    const base = [
      { key: "posts" as const, label: "Posts", icon: Grid3X3, count: postsOnly.length },
      { key: "reels" as const, label: "Reels", icon: Clapperboard, count: reelsOnly.length },
    ];

    if (!isMe) {
      return base;
    }

    return [
      ...base,
      { key: "likes" as const, label: "Likes", icon: Heart, count: likedPosts.length },
      { key: "comments" as const, label: "Comments", icon: MessageCircle, count: comments.length },
    ];
  }, [comments.length, isMe, likedPosts.length, postsOnly.length, reelsOnly.length]);

  const displayedPosts = useMemo(() => {
    switch (activeTab) {
      case "posts":
        return postsOnly;
      case "reels":
        return reelsOnly;
      case "likes":
        return likedPosts;
      default:
        return [];
    }
  }, [activeTab, likedPosts, postsOnly, reelsOnly]);

  const handleFollowToggle = async (userId: string) => {
    try {
      const updated = await apiClient<User>(`/users/${userId}/follow`, { method: "POST" });

      if (!isMe && profile && profile._id === userId) {
        setProfile(updated);
      }

      if (isMe) {
        await reloadProfile();
      }
    } catch (followError) {
      console.error(followError);
      setError(followError instanceof Error ? followError.message : "Couldn't update that follow");
    }
  };

  const handleSaveProfile = async () => {
    if (!profileForm.displayName.trim() || !profileForm.username.trim()) {
      setError("Username and name are required");
      return;
    }

    try {
      setSavingProfile(true);
      setError("");
      setMessage("");

      const formData = new FormData();
      formData.append("username", profileForm.username.trim().toLowerCase());
      formData.append("displayName", profileForm.displayName.trim());
      formData.append("bio", profileForm.bio.trim());
      if (profileForm.avatarFile) {
        formData.append("avatar", profileForm.avatarFile);
      }

      await updateProfile(formData);
      await reloadProfile();
      setEditOpen(false);
      setMessage("Profile saved");
    } catch (saveError) {
      console.error(saveError);
      setError(saveError instanceof Error ? saveError.message : "Couldn't save your profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (!passwordForm.oldPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      setError("Enter all password fields");
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError("Your new passwords need to match");
      return;
    }

    try {
      setChangingPassword(true);
      setError("");
      setMessage("");
      await apiClient<{ success: true; message: string }>("/users/change-password", {
        method: "PUT",
        body: {
          oldPassword: passwordForm.oldPassword,
          newPassword: passwordForm.newPassword,
        },
      });
      setPasswordForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
      setPasswordOpen(false);
      setMessage("Password updated");
    } catch (passwordError) {
      console.error(passwordError);
      setError(passwordError instanceof Error ? passwordError.message : "Couldn't update your password");
    } finally {
      setChangingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      "Delete your account for good? This will remove your profile, posts, reels, messages, likes, comments, and follows."
    );
    if (!confirmed) return;

    try {
      setDeleting(true);
      await deleteAccount();
      window.location.assign("/login");
    } catch (deleteError) {
      console.error(deleteError);
      setError(deleteError instanceof Error ? deleteError.message : "Couldn't delete your account");
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!profile) {
    return <p className="py-24 text-center text-muted-foreground">This profile isn't available.</p>;
  }

  return (
    <>
      <div className="space-y-6 py-6">
        <section className="overflow-hidden rounded-[2rem] border border-border/70 bg-card/75 shadow-[0_25px_100px_rgba(0,0,0,0.18)] backdrop-blur">
          <div className="bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.18),transparent_40%),linear-gradient(135deg,rgba(255,132,98,0.24),rgba(37,99,235,0.14))] p-6 md:p-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-start">
              <div className="h-28 w-28 overflow-hidden rounded-full border-4 border-white/70 bg-secondary shadow-xl md:h-36 md:w-36">
                {profile.avatar ? (
                  <img
                    src={resolveAssetUrl(profile.avatar)}
                    alt={profile.displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-4xl font-bold text-primary">
                    {profile.displayName?.[0] || "S"}
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <h1 className="truncate font-display text-3xl font-bold text-foreground">
                          {profile.displayName}
                        </h1>
                        {profile.isVerified && <VerifiedBadge />}
                      </div>
                      {isMe && (
                        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-primary">
                          You
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">@{profile.username}</p>
                    <p className="mt-4 max-w-2xl text-sm leading-6 text-foreground/80">
                      {profile.bio || "Add a short bio to tell people a little about you."}
                    </p>
                  </div>

                  {!isMe && (
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => handleFollowToggle(profile._id)}
                        className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                          isFollowingProfile
                            ? "bg-secondary text-secondary-foreground"
                            : "bg-primary text-primary-foreground"
                        }`}
                      >
                        {isFollowingProfile ? "Following" : "Follow"}
                      </button>
                      <button
                        type="button"
                        onClick={() => window.location.assign(`/messages?to=${profile._id}`)}
                        className="rounded-full border border-border bg-background/80 px-5 py-2.5 text-sm font-semibold"
                      >
                        Message
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-6 grid grid-cols-3 gap-3 md:max-w-lg">
                  <div className="rounded-[1.25rem] border border-border/70 bg-background/70 px-4 py-4 text-left">
                    <p className="font-display text-2xl font-bold">{stats.posts}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.22em] text-muted-foreground">Posts</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => isMe && setFollowSheet("followers")}
                    className="rounded-[1.25rem] border border-border/70 bg-background/70 px-4 py-4 text-left"
                  >
                    <p className="font-display text-2xl font-bold">{stats.followers}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.22em] text-muted-foreground">Followers</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => isMe && setFollowSheet("following")}
                    className="rounded-[1.25rem] border border-border/70 bg-background/70 px-4 py-4 text-left"
                  >
                    <p className="font-display text-2xl font-bold">{stats.following}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.22em] text-muted-foreground">Following</p>
                  </button>
                </div>

                {isMe && (
                  <div className="mt-6 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setEditOpen(true)}
                      className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
                    >
                      <Settings className="h-4 w-4" />
                      Edit profile
                    </button>
                    <button
                      type="button"
                      onClick={() => setPasswordOpen(true)}
                      className="flex items-center gap-2 rounded-full border border-border bg-background/80 px-5 py-2.5 text-sm font-semibold"
                    >
                      <LockKeyhole className="h-4 w-4" />
                      Change password
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteAccount}
                      disabled={deleting}
                      className="flex items-center gap-2 rounded-full bg-destructive px-5 py-2.5 text-sm font-semibold text-destructive-foreground disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      {deleting ? "Deleting..." : "Delete account"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {(message || error) && (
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

        <section className="rounded-[2rem] border border-border/70 bg-card/75 p-3 shadow-[0_20px_80px_rgba(0,0,0,0.1)] backdrop-blur md:p-4">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {tabItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;

              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`rounded-[1.2rem] px-4 py-3 text-left transition ${
                    active
                      ? "bg-primary text-primary-foreground shadow-lg"
                      : "bg-background/70 text-muted-foreground hover:bg-secondary"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    <span className="text-sm font-semibold">{tab.label}</span>
                  </div>
                  <p className={`mt-2 text-xs ${active ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                    {tab.count} saved here
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {activeTab === "comments" ? (
          <section className="space-y-3">
            {comments.length === 0 ? (
              <div className="rounded-[2rem] border border-dashed border-border/70 bg-card/40 px-6 py-16 text-center">
                <p className="font-display text-2xl font-bold text-foreground">No replies yet</p>
                <p className="mt-3 text-sm text-muted-foreground">
                  Join the conversation and your replies will show up here.
                </p>
              </div>
            ) : (
              comments.map((comment) => (
                <div
                  key={comment._id}
                  className="flex flex-col gap-4 rounded-[1.6rem] border border-border/70 bg-card/75 p-4 md:flex-row md:items-center"
                >
                  <button
                    type="button"
                    onClick={() => comment.post && setSelectedPost(comment.post)}
                    className="h-24 w-24 shrink-0 overflow-hidden rounded-[1rem] bg-muted"
                  >
                    {comment.post ? <MediaThumb post={comment.post} /> : null}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-6 text-foreground">{comment.text}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {formatDate(comment.createdAt)}
                      {comment.post?.author?.username ? ` in @${comment.post.author.username}'s post` : ""}
                    </p>
                    {comment.post?.caption && (
                      <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{comment.post.caption}</p>
                    )}
                  </div>
                  {comment.post && (
                    <button
                      type="button"
                      onClick={() => setSelectedPost(comment.post || null)}
                      className="rounded-full border border-border bg-background/80 px-4 py-2 text-sm font-semibold"
                    >
                      View post
                    </button>
                  )}
                </div>
              ))
            )}
          </section>
        ) : (
          <ContentGrid
            items={displayedPosts}
            emptyLabel={
              activeTab === "reels"
                ? "No reels yet"
                : activeTab === "likes"
                  ? "No likes yet"
                  : "No posts yet"
            }
            onSelect={setSelectedPost}
          />
        )}
      </div>

      {selectedPost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 py-6 backdrop-blur-sm"
          onClick={() => setSelectedPost(null)}
        >
          <div
            className="grid max-h-[92vh] w-full max-w-5xl overflow-hidden rounded-[2rem] bg-card shadow-[0_30px_120px_rgba(0,0,0,0.45)] md:grid-cols-[1.2fr_0.8fr]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="min-h-[320px] bg-black">
              {selectedPost.media[0]?.type === "video" ? (
                <video
                  src={resolveAssetUrl(selectedPost.media[0].url)}
                  className="h-full w-full object-contain"
                  controls
                  autoPlay
                  playsInline
                />
              ) : (
                <img
                  src={resolveAssetUrl(selectedPost.media[0]?.url)}
                  alt=""
                  className="h-full w-full object-contain"
                />
              )}
            </div>
            <div className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold">@{selectedPost.author.username}</p>
                    {selectedPost.author.isVerified && <VerifiedBadge />}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{formatDate(selectedPost.createdAt)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPost(null)}
                  className="rounded-full bg-secondary p-2 text-muted-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-4 text-sm leading-6 text-foreground">{selectedPost.caption || "No caption yet"}</p>
              <div className="mt-4 flex gap-6 border-y border-border py-4 text-sm">
                <span>{selectedPost.reactionTotal} reactions</span>
                <span>{selectedPost.comments.length} comments</span>
              </div>
              <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
                {selectedPost.comments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No replies yet.</p>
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

      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
          onClick={() => setEditOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-[2rem] bg-card p-6 shadow-[0_30px_120px_rgba(0,0,0,0.3)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-display text-2xl font-bold">Edit profile</p>
                <p className="mt-1 text-sm text-muted-foreground">Refresh how your profile looks across the app.</p>
              </div>
              <button type="button" onClick={() => setEditOpen(false)} className="rounded-full bg-secondary p-2">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold">Username</span>
                <input
                  value={profileForm.username}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, username: event.target.value }))}
                  className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold">Display name</span>
                <input
                  value={profileForm.displayName}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, displayName: event.target.value }))}
                  className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold">Bio</span>
                <textarea
                  value={profileForm.bio}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, bio: event.target.value }))}
                  rows={4}
                  className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold">Profile photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    setProfileForm((prev) => ({
                      ...prev,
                      avatarFile: event.target.files?.[0] || null,
                    }))
                  }
                  className="block w-full text-sm text-muted-foreground"
                />
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={savingProfile}
                className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {savingProfile ? "Saving..." : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {passwordOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
          onClick={() => setPasswordOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-[2rem] bg-card p-6 shadow-[0_30px_120px_rgba(0,0,0,0.3)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-display text-2xl font-bold">Change password</p>
                <p className="mt-1 text-sm text-muted-foreground">Change it anytime to keep your account secure.</p>
              </div>
              <button type="button" onClick={() => setPasswordOpen(false)} className="rounded-full bg-secondary p-2">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <input
                type="password"
                placeholder="Current password"
                value={passwordForm.oldPassword}
                onChange={(event) =>
                  setPasswordForm((prev) => ({ ...prev, oldPassword: event.target.value }))
                }
                className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
              <input
                type="password"
                placeholder="New password"
                value={passwordForm.newPassword}
                onChange={(event) =>
                  setPasswordForm((prev) => ({ ...prev, newPassword: event.target.value }))
                }
                className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
              <input
                type="password"
                placeholder="Confirm your new password"
                value={passwordForm.confirmPassword}
                onChange={(event) =>
                  setPasswordForm((prev) => ({ ...prev, confirmPassword: event.target.value }))
                }
                className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPasswordOpen(false)}
                className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleChangePassword}
                disabled={changingPassword}
                className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {changingPassword ? "Updating..." : "Update password"}
              </button>
            </div>
          </div>
        </div>
      )}

      {followSheet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
          onClick={() => setFollowSheet(null)}
        >
          <div
            className="w-full max-w-xl rounded-[2rem] bg-card p-6 shadow-[0_30px_120px_rgba(0,0,0,0.3)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-primary/10 p-3 text-primary">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-2xl font-bold">
                    {followSheet === "followers" ? "Followers" : "Following"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {followSheet === "followers"
                      ? "People keeping up with your profile."
                      : "People you're following right now."}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setFollowSheet(null)} className="rounded-full bg-secondary p-2">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 max-h-[60vh] space-y-3 overflow-y-auto pr-1">
              {(followSheet === "followers" ? followers : following).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
                  {followSheet === "followers" ? "No followers yet." : "You aren't following anyone yet."}
                </div>
              ) : (
                (followSheet === "followers" ? followers : following).map((person) => {
                  const followedByMe = Boolean(me && person.followers.includes(me._id));

                  return (
                    <div
                      key={person._id}
                      className="flex items-center justify-between gap-3 rounded-[1.3rem] border border-border/70 bg-background/70 px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="h-12 w-12 overflow-hidden rounded-full bg-secondary">
                          {person.avatar ? (
                            <img
                              src={resolveAssetUrl(person.avatar)}
                              alt={person.displayName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center font-semibold text-primary">
                              {person.displayName?.[0] || "U"}
                            </div>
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
                      {me && me._id !== person._id && (
                        <button
                          type="button"
                          onClick={() => handleFollowToggle(person._id)}
                          className={`rounded-full px-4 py-2 text-sm font-semibold ${
                            followedByMe
                              ? "bg-secondary text-secondary-foreground"
                              : "bg-primary text-primary-foreground"
                          }`}
                        >
                          {followedByMe ? "Following" : "Follow"}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Profile;
