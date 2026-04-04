import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { API_BASE, apiClient, resolveAssetUrl } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import { usePresence } from "@/contexts/PresenceContext";
import type { Conversation, Message, User } from "@/types";
import { Send, Search, Loader2 } from "lucide-react";

const Messages: React.FC = () => {
  const { user: me, token } = useAuth();
  const { isUserOnline } = usePresence();
  const [searchParams] = useSearchParams();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeChat, setActiveChat] = useState<string | null>(searchParams.get("to"));
  const [chatUser, setChatUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  const upsertMessage = useCallback((incoming: Message) => {
    setMessages((prev) => {
      const exists = prev.some((message) => message._id === incoming._id);
      if (exists) {
        return prev.map((message) => (message._id === incoming._id ? incoming : message));
      }

      return [...prev, incoming].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    });
  }, []);

  const loadConversations = useCallback(() => {
    return apiClient<Conversation[]>("/messages/conversations")
      .then(setConversations)
      .catch(() => setConversations([]));
  }, []);

  const loadThread = useCallback((userId: string) => {
    apiClient<User>(`/users/${userId}`).then(setChatUser).catch(console.error);
    apiClient<Message[]>(`/messages/${userId}`)
      .then(setMessages)
      .catch(() => setMessages([]));
  }, []);

  useEffect(() => {
    loadConversations().finally(() => setLoading(false));
  }, [loadConversations]);

  useEffect(() => {
    if (!activeChat) return;
    loadThread(activeChat);
  }, [activeChat, loadThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!token) return;

    const stream = new EventSource(`${API_BASE}/messages/stream?token=${encodeURIComponent(token)}`);

    stream.addEventListener("message", (event) => {
      const incoming = JSON.parse((event as MessageEvent).data) as Message;
      const relatedUserId = incoming.sender._id === me?._id ? incoming.receiver._id : incoming.sender._id;

      if (activeChat && relatedUserId === activeChat) {
        upsertMessage(incoming);
      }
    });

    stream.addEventListener("conversations", (event) => {
      const payload = JSON.parse((event as MessageEvent).data) as Conversation[];
      setConversations(payload);
    });

    stream.onerror = () => {
      stream.close();
      window.setTimeout(() => {
        loadConversations().catch(() => undefined);
      }, 1000);
    };

    return () => {
      stream.close();
    };
  }, [activeChat, loadConversations, me?._id, token, upsertMessage]);

  const handleSearch = async (q: string) => {
    setSearchQuery(q);
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }

    try {
      const users = await apiClient<User[]>(`/users/search?q=${encodeURIComponent(q)}`);
      setSearchResults(users);
    } catch {
      setSearchResults([]);
    }
  };

  const sendMessage = async () => {
    if (!text.trim() || !activeChat) return;
    try {
      const msg = await apiClient<Message>(`/messages/${activeChat}`, {
        method: "POST",
        body: { text },
      });
      upsertMessage(msg);
      setText("");
      loadConversations().catch(() => undefined);
    } catch (e) {
      console.error(e);
    }
  };

  const emptyConversations = useMemo(
    () => conversations.length === 0 && !loading,
    [conversations.length, loading]
  );

  return (
    <div className="flex h-[calc(100vh-3rem)] overflow-hidden rounded-xl glass-card">
      <div className="flex w-80 flex-col border-r border-border">
        <div className="border-b border-border p-4">
          <h2 className="mb-3 font-display text-lg font-bold gradient-text">Messages</h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search users..."
              className="w-full rounded-lg bg-muted py-2 pl-10 pr-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
            />
          </div>
          {searchResults.length > 0 && (
            <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
              {searchResults.map((u) => (
                <button
                  key={u._id}
                  onClick={() => {
                    setActiveChat(u._id);
                    setSearchQuery("");
                    setSearchResults([]);
                  }}
                  className="flex w-full items-center gap-3 rounded-lg p-2 transition-colors hover:bg-secondary"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">
                    {u.displayName?.[0]}
                  </div>
                  <span className="text-sm">{u.displayName}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : emptyConversations ? (
            <p className="p-4 text-center text-sm text-muted-foreground">No conversations yet</p>
          ) : (
            conversations.map((conversation) => (
              <button
                key={conversation._id}
                onClick={() => setActiveChat(conversation.participant._id)}
                className={`flex w-full items-center gap-3 p-4 transition-colors ${
                  activeChat === conversation.participant._id ? "bg-primary/10" : "hover:bg-secondary"
                }`}
              >
                <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-secondary font-display font-bold text-primary">
                  {conversation.participant.avatar ? (
                    <img
                      src={resolveAssetUrl(conversation.participant.avatar)}
                      alt=""
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    conversation.participant.displayName?.[0]
                  )}
                  {isUserOnline(conversation.participant._id) && (
                    <div className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-online" />
                  )}
                </div>
                <div className="flex-1 text-left">
                  <p className="text-sm font-semibold">{conversation.participant.displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {conversation.lastMessage?.text || "Start chatting"}
                  </p>
                </div>
                {conversation.unreadCount > 0 && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {conversation.unreadCount}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col">
        {activeChat && chatUser ? (
          <>
            <div className="flex items-center gap-3 border-b border-border p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary font-display font-bold text-primary">
                {chatUser.avatar ? (
                  <img
                    src={resolveAssetUrl(chatUser.avatar)}
                    alt=""
                    className="h-full w-full rounded-full object-cover"
                  />
                ) : (
                  chatUser.displayName?.[0]
                )}
              </div>
              <div>
                <p className="text-sm font-semibold">{chatUser.displayName}</p>
                <p className="text-xs text-muted-foreground">
                  {isUserOnline(chatUser._id) ? <span className="text-online">● Online</span> : "Offline"}
                </p>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {messages.map((msg) => {
                const isMine = msg.sender._id === me?._id;
                return (
                  <div key={msg._id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-xs rounded-2xl px-4 py-2 text-sm ${
                        isMine
                          ? "rounded-br-sm bg-primary text-primary-foreground"
                          : "rounded-bl-sm bg-secondary text-secondary-foreground"
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>

            <div className="flex items-center gap-3 border-t border-border p-4">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                placeholder="Type a message..."
                className="flex-1 rounded-full bg-muted px-4 py-2 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
              />
              <button
                onClick={sendMessage}
                disabled={!text.trim()}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground transition-all hover:opacity-90 disabled:opacity-50"
              >
                <Send className="h-5 w-5" />
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <p className="text-sm text-muted-foreground">Select a conversation to start chatting</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Messages;
