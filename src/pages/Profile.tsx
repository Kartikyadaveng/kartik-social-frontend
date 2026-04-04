import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { apiClient, resolveAssetUrl } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import type { User, Post } from "@/types";
import { Settings, Grid3X3, Bookmark, Loader2, Edit3, Trash2 } from "lucide-react";

const Profile: React.FC = () => {
  const { id } = useParams();
  const { user: me, updateProfile, deleteAccount } = useAuth();
  const [profile, setProfile] = useState<User | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [newName, setNewName] = useState("");
  const [deleting, setDeleting] = useState(false);

  const isMe = !id || id === "me" || id === me?._id;

  useEffect(() => {
    const endpoint = isMe ? "/auth/me" : `/users/${id}`;
    Promise.all([
      apiClient<User>(endpoint),
      apiClient<Post[]>(isMe ? "/posts/mine" : `/posts/user/${id}`),
    ])
      .then(([u, p]) => {
        setProfile(u);
        setPosts(p);
        setNewName(u.displayName);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id, isMe]);

  const handleFollow = async () => {
    if (!profile) return;
    try {
      const updated = await apiClient<User>(`/users/${profile._id}/follow`, { method: "POST" });
      setProfile(updated);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveName = async () => {
    if (!newName.trim()) return;
    await updateProfile({ displayName: newName });
    setProfile((p) => (p ? { ...p, displayName: newName } : p));
    setEditing(false);
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      "Delete this account permanently? This removes your profile, posts, messages, and follows."
    );
    if (!confirmed) return;

    try {
      setDeleting(true);
      await deleteAccount();
      window.location.assign("/login");
    } catch (error) {
      console.error(error);
      setDeleting(false);
      window.alert("Account deletion failed. Please try again.");
    }
  };

  const isFollowing = me && profile ? profile.followers.includes(me._id) : false;

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!profile) {
    return <p className="py-20 text-center text-muted-foreground">User not found</p>;
  }

  return (
    <div className="py-8">
      <div className="mb-10 flex items-start gap-8">
        <div className="story-ring shrink-0">
          <div className="h-24 w-24 overflow-hidden rounded-full border-4 border-background bg-secondary">
            {profile.avatar ? (
              <img src={resolveAssetUrl(profile.avatar)} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-display text-3xl font-bold text-primary">
                {profile.displayName?.[0] || "K"}
              </div>
            )}
          </div>
        </div>

        <div className="flex-1">
          <div className="mb-2 flex items-center gap-4">
            {editing ? (
              <div className="flex items-center gap-2">
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="rounded border border-border bg-muted px-3 py-1 text-lg outline-none focus:ring-1 focus:ring-primary"
                />
                <button onClick={handleSaveName} className="text-sm font-semibold text-primary">Save</button>
                <button onClick={() => setEditing(false)} className="text-sm text-muted-foreground">Cancel</button>
              </div>
            ) : (
              <>
                <h1 className="font-display text-2xl font-bold">{profile.displayName}</h1>
                {isMe && (
                  <button onClick={() => setEditing(true)} className="text-muted-foreground hover:text-primary">
                    <Edit3 className="h-4 w-4" />
                  </button>
                )}
              </>
            )}
          </div>
          <p className="mb-4 text-sm text-muted-foreground">@{profile.username}</p>

          <div className="mb-4 flex gap-8">
            <div className="text-center">
              <p className="font-semibold">{posts.length}</p>
              <p className="text-xs text-muted-foreground">posts</p>
            </div>
            <div className="text-center">
              <p className="font-semibold">{profile.followers.length}</p>
              <p className="text-xs text-muted-foreground">followers</p>
            </div>
            <div className="text-center">
              <p className="font-semibold">{profile.following.length}</p>
              <p className="text-xs text-muted-foreground">following</p>
            </div>
          </div>

          {!isMe && (
            <div className="flex gap-3">
              <button
                onClick={handleFollow}
                className={`rounded-lg px-6 py-2 text-sm font-semibold transition-all ${
                  isFollowing
                    ? "bg-secondary text-secondary-foreground"
                    : "bg-primary text-primary-foreground glow-primary"
                }`}
              >
                {isFollowing ? "Following" : "Follow"}
              </button>
              <button
                onClick={() => window.location.assign(`/messages?to=${profile._id}`)}
                className="rounded-lg bg-secondary px-6 py-2 text-sm font-semibold text-secondary-foreground"
              >
                Message
              </button>
            </div>
          )}

          {isMe && (
            <div className="flex gap-3">
              <button className="flex items-center gap-2 rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground">
                <Settings className="h-4 w-4" /> Edit Profile
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleting}
                className="flex items-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground transition-all hover:opacity-90 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                {deleting ? "Deleting..." : "Delete Account"}
              </button>
            </div>
          )}
        </div>
      </div>

      {profile.bio && <p className="mb-8 text-sm">{profile.bio}</p>}

      <div className="flex border-t border-border">
        <button className="flex flex-1 items-center justify-center gap-2 border-t-2 border-primary py-3 text-sm font-semibold text-primary">
          <Grid3X3 className="h-4 w-4" /> Posts
        </button>
        <button className="flex flex-1 items-center justify-center gap-2 py-3 text-sm text-muted-foreground">
          <Bookmark className="h-4 w-4" /> Saved
        </button>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-1">
        {posts.map((post) => (
          <div key={post._id} className="group relative aspect-square cursor-pointer overflow-hidden rounded bg-muted">
            {post.media[0] ? (
              <img src={resolveAssetUrl(post.media[0].url)} alt="" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
            ) : (
              <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs text-muted-foreground">
                {post.caption.slice(0, 60)}
              </div>
            )}
            <div className="absolute inset-0 flex items-center justify-center gap-4 bg-background/60 opacity-0 transition-opacity group-hover:opacity-100">
              <span className="text-sm font-semibold">♥ {post.likes.length}</span>
              <span className="text-sm font-semibold">💬 {post.comments.length}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Profile;
