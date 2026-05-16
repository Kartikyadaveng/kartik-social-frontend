import React, { useEffect, useState } from "react";
import { apiClient, ensureArray, resolveAssetUrl } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import { usePresence } from "@/contexts/PresenceContext";
import type { User } from "@/types";
import { Globe, Loader2, UserPlus, MessageCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";

const Online: React.FC = () => {
  const { user: me } = useAuth();
  const { onlineUserIds, isUserOnline } = usePresence();
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient<User[]>("/users/online")
      .then((data) => setUsers(ensureArray<User>(data)))
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (loading) {
      return;
    }

    apiClient<User[]>("/users/online")
      .then((data) => setUsers(ensureArray<User>(data)))
      .catch(() => undefined);
  }, [loading, onlineUserIds]);

  const handleFollow = async (userId: string) => {
    try {
      const updated = await apiClient<User>(`/users/${userId}/follow`, { method: "POST" });
      setUsers((prev) => prev.map((u) => (u._id === updated._id ? updated : u)));
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="py-8">
      <div className="flex items-center gap-3 mb-8">
        <Globe className="h-8 w-8 text-primary" />
        <h1 className="font-display text-3xl font-bold gradient-text">Active now</h1>
        <span className="ml-auto flex items-center gap-2 rounded-full bg-online/10 px-3 py-1 text-xs font-semibold text-online">
          <span className="h-2 w-2 rounded-full bg-online animate-pulse" />
          {users.length} online
        </span>
      </div>

      {users.length === 0 ? (
        <p className="text-center text-muted-foreground py-10">No data available</p>
      ) : (
        <div className="grid gap-4">
          {users.map((u) => {
            const isFollowing = me ? u.followers.includes(me._id) : false;
            const online = isUserOnline(u._id);
            return (
              <div
                key={u._id}
                className="glass-card rounded-xl p-4 flex items-center gap-4 hover-lift"
              >
                <div className="relative">
                  <div className="h-14 w-14 rounded-full bg-secondary overflow-hidden flex items-center justify-center font-display font-bold text-primary text-xl">
                    {u.avatar ? (
                      <img src={resolveAssetUrl(u.avatar)} alt="" className="h-full w-full object-cover" />
                    ) : (
                      u.displayName?.[0]
                    )}
                  </div>
                  {online && (
                    <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full border-2 border-card bg-online" />
                  )}
                </div>

                <div className="flex-1">
                  <p className="font-semibold">{u.displayName}</p>
                  <p className="text-xs text-muted-foreground">@{u.username}</p>
                </div>

                <div className="flex gap-2">
                  {me?._id !== u._id && (
                    <>
                      <button
                        onClick={() => handleFollow(u._id)}
                        className={`flex items-center gap-1 rounded-lg px-4 py-2 text-sm font-semibold transition-all ${
                          isFollowing
                            ? "bg-secondary text-secondary-foreground"
                            : "bg-primary text-primary-foreground glow-primary"
                        }`}
                      >
                        <UserPlus className="h-4 w-4" />
                        {isFollowing ? "Following" : "Follow"}
                      </button>
                      <button
                        onClick={() => navigate(`/messages?to=${u._id}`)}
                        className="flex items-center gap-1 rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Chat
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Online;
