import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { API_BASE } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";

const SOCKET_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

interface PresenceContextType {
  onlineUserIds: string[];
  isUserOnline: (userId?: string | null) => boolean;
}

const PresenceContext = createContext<PresenceContextType | null>(null);

export const usePresence = () => {
  const ctx = useContext(PresenceContext);
  if (!ctx) {
    throw new Error("usePresence must be used within PresenceProvider");
  }

  return ctx;
};

export const PresenceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token } = useAuth();
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);

  useEffect(() => {
    if (!token || !user?._id) {
      setOnlineUserIds([]);
      return;
    }

    const socket: Socket = io(SOCKET_ORIGIN, {
      transports: ["websocket", "polling"],
      autoConnect: true,
    });

    const joinPresence = () => {
      socket.emit("presence:join", user._id);
    };

    socket.on("connect", joinPresence);
    socket.on("online-users", (incoming: unknown) => {
      if (!Array.isArray(incoming)) {
        setOnlineUserIds([]);
        return;
      }

      setOnlineUserIds(
        incoming
          .map((value) => String(value))
          .filter(Boolean)
      );
    });

    return () => {
      socket.off("connect", joinPresence);
      socket.off("online-users");
      socket.disconnect();
    };
  }, [token, user?._id]);

  const value = useMemo(
    () => ({
      onlineUserIds,
      isUserOnline: (userId?: string | null) => Boolean(userId && onlineUserIds.includes(userId)),
    }),
    [onlineUserIds]
  );

  return <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>;
};
