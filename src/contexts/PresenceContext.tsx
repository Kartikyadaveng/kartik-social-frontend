import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { API_BASE } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";

const SOCKET_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

interface PresenceContextType {
  onlineUserIds: string[];
  isUserOnline: (userId?: string | null) => boolean;
  socket: Socket | null;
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
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!token || !user?._id) {
      setOnlineUserIds([]);
      setSocket(null);
      return;
    }

    const nextSocket: Socket = io(SOCKET_ORIGIN, {
      transports: ["websocket", "polling"],
      autoConnect: true,
    });
    setSocket(nextSocket);

    const joinPresence = () => {
      nextSocket.emit("presence:join", user._id);
    };

    nextSocket.on("connect", joinPresence);
    nextSocket.on("online-users", (incoming: unknown) => {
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
      nextSocket.off("connect", joinPresence);
      nextSocket.off("online-users");
      nextSocket.disconnect();
      setSocket(null);
    };
  }, [token, user?._id]);

  const value = useMemo(
    () => ({
      onlineUserIds,
      isUserOnline: (userId?: string | null) => Boolean(userId && onlineUserIds.includes(userId)),
      socket,
    }),
    [onlineUserIds, socket]
  );

  return <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>;
};
