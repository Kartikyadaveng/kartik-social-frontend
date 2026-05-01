import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient, ensureArray } from "@/api/client";
import type { Notification } from "@/types";
import { Bell } from "lucide-react";

const NotificationIcon: React.FC = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    let active = true;

    const loadNotifications = async () => {
      try {
        const data = await apiClient<Notification[]>("/notifications");
        if (active) {
          setNotifications(ensureArray<Notification>(data));
        }
      } catch {
        if (active) {
          setNotifications([]);
        }
      }
    };

    loadNotifications().catch(() => undefined);
    const intervalId = window.setInterval(() => {
      loadNotifications().catch(() => undefined);
    }, 30000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.isRead).length,
    [notifications]
  );

  return (
    <Link
      to="/notifications"
      className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-card/80 text-foreground transition-colors hover:bg-secondary"
      aria-label="Notifications"
    >
      <Bell className="h-5 w-5" />
      {unreadCount > 0 && (
        <span className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      )}
    </Link>
  );
};

export default NotificationIcon;
