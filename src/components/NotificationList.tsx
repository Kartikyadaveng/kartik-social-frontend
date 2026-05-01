import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiClient, ensureArray, resolveAssetUrl } from "@/api/client";
import type { Notification } from "@/types";
import { Heart, Loader2, MessageCircle, UserPlus } from "lucide-react";
import { useNavigate } from "react-router-dom";

const timeAgo = (value: string) => {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
};

const NotificationList: React.FC = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    const data = await apiClient<Notification[]>("/notifications");
    setNotifications(ensureArray<Notification>(data));
  }, []);

  useEffect(() => {
    loadNotifications()
      .catch(() => setNotifications([]))
      .finally(() => setLoading(false));
  }, [loadNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.isRead).length,
    [notifications]
  );

  const handleOpen = async (notification: Notification) => {
    if (!notification.isRead) {
      try {
        const updated = await apiClient<Notification>(`/notifications/${notification.id}/read`, {
          method: "PATCH",
        });
        setNotifications((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
      } catch {
        // Keep navigation responsive even if the read toggle fails.
      }
    }

    if (notification.type === "follow") {
      navigate(`/profile/${notification.senderId}`);
      return;
    }

    if (notification.postId) {
      navigate(`/post/${notification.postId}${notification.type === "comment" ? "?comments=1" : ""}`);
      return;
    }

    if (notification.reelId) {
      navigate(`/post/${notification.reelId}${notification.type === "comment" ? "?comments=1" : ""}`);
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
    <div className="space-y-6 py-6">
      <section className="rounded-[2rem] border border-border/70 bg-card/80 p-6 shadow-[0_20px_80px_rgba(0,0,0,0.18)] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-primary/80">Inbox</p>
            <h1 className="mt-2 font-display text-3xl font-bold">Notifications</h1>
            <p className="mt-2 text-sm text-muted-foreground">Likes, comments, and follows show up here.</p>
          </div>
          <div className="rounded-full bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-500">
            {unreadCount} unread
          </div>
        </div>
      </section>

      {notifications.length === 0 ? (
        <div className="rounded-[1.75rem] border border-border/70 bg-card/70 p-8 text-center text-muted-foreground">
          No notifications yet.
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => {
            const sender = notification.sender;
            const icon = notification.type === "like"
              ? <Heart className="h-4 w-4 text-red-500" />
              : notification.type === "comment"
                ? <MessageCircle className="h-4 w-4 text-primary" />
                : <UserPlus className="h-4 w-4 text-emerald-500" />;

            const text = notification.type === "like"
              ? `${sender?.displayName || sender?.username || "Someone"} liked your post`
              : notification.type === "comment"
                ? `${sender?.displayName || sender?.username || "Someone"} commented on your post`
                : `${sender?.displayName || sender?.username || "Someone"} started following you`;

            return (
              <button
                key={notification.id}
                onClick={() => handleOpen(notification)}
                className={`flex w-full items-center gap-4 rounded-[1.5rem] border p-4 text-left transition-colors ${
                  notification.isRead
                    ? "border-border/70 bg-card/70 hover:bg-card"
                    : "border-primary/20 bg-primary/5 hover:bg-primary/10"
                }`}
              >
                <div className="relative">
                  <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-secondary">
                    {sender?.avatar ? (
                      <img src={resolveAssetUrl(sender.avatar)} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="font-bold text-primary">{sender?.displayName?.[0] || "U"}</span>
                    )}
                  </div>
                  <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-background bg-background">
                    {icon}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{text}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{timeAgo(notification.createdAt)}</p>
                </div>

                {!notification.isRead && <span className="h-2.5 w-2.5 rounded-full bg-red-500" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default NotificationList;
