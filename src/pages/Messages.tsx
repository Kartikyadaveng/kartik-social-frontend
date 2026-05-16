import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiClient, ensureArray, resolveAssetUrl } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import { usePresence } from "@/contexts/PresenceContext";
import type { Conversation, Message, SharedContentPreview, User } from "@/types";
import { Loader2, Search, Send, Play } from "lucide-react";
import VerifiedBadge from "@/components/VerifiedBadge";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const AI_BOT_ID = "ai-bot";

function formatLastSeen(lastSeen?: string) {
  if (!lastSeen) {
    return "Away";
  }

  const diffMs = Date.now() - new Date(lastSeen).getTime();
  const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));
  if (diffMinutes < 1) {
    return "Seen just now";
  }

  if (diffMinutes < 60) {
    return `Seen ${diffMinutes}m ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `Seen ${diffHours}h ago`;
  }

  return `Seen ${Math.floor(diffHours / 24)}d ago`;
}

function getMessageSummary(message: Message | null) {
  if (!message) {
    return "Say hello";
  }

  if (message.text) {
    return message.text;
  }

  if (message.sharedReel) {
    return "Shared a reel";
  }

  if (message.sharedPost) {
    return "Shared a post";
  }

  if (message.reelId) {
    return "Shared a reel";
  }

  if (message.postId) {
    return "Shared a post";
  }

  return "Say hello";
}

const SharedMessageCard: React.FC<{
  content: SharedContentPreview;
  onOpen: (content: SharedContentPreview) => void;
}> = ({ content, onOpen }) => {
  const previewMedia = content.media[0];

  return (
    <button
      type="button"
      onClick={() => onOpen(content)}
      className="mt-2 w-full min-w-[220px] max-w-xs overflow-hidden rounded-[1.2rem] border border-border/70 bg-background/70 text-left"
    >
      <div className="relative aspect-[1.05] bg-muted">
        {previewMedia ? (
          previewMedia.type === "video" ? (
            <>
              <video src={resolveAssetUrl(previewMedia.url)} className="h-full w-full object-cover" muted playsInline />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="rounded-full bg-black/55 p-3 text-white">
                  <Play className="h-4 w-4 fill-current" />
                </div>
              </div>
            </>
          ) : (
            <img src={resolveAssetUrl(previewMedia.url)} alt="" className="h-full w-full object-cover" />
          )
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">Preview</div>
        )}
      </div>

      <div className="space-y-1 p-3">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold">{content.author.displayName}</p>
          {content.author.isVerified && <VerifiedBadge className="h-3.5 w-3.5" />}
        </div>
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          {content.kind === "reel" ? "Shared reel" : "Shared post"}
        </p>
        <p className="line-clamp-2 text-sm text-muted-foreground">{content.caption || "Open to view"}</p>
      </div>
    </button>
  );
};

const Messages: React.FC = () => {
  const { user: me } = useAuth();
  const { isUserOnline, socket } = usePresence();
  const [searchParams] = useSearchParams();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeChat, setActiveChat] = useState<string | null>(searchParams.get("to"));
  const [chatUser, setChatUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [typingUserId, setTypingUserId] = useState<string | null>(null);
  const [previewContent, setPreviewContent] = useState<SharedContentPreview | null>(null);
  const [sendDisabledReason, setSendDisabledReason] = useState("");
  const typingTimeoutRef = useRef<number | null>(null);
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

  const isAiChat = activeChat === AI_BOT_ID || chatUser?._id === AI_BOT_ID;
  const isChatUserOnline = chatUser?._id === AI_BOT_ID || isUserOnline(chatUser?._id);

  const loadConversations = useCallback(() => {
    return apiClient<Conversation[]>("/messages/conversations")
      .then((data) => setConversations(ensureArray<Conversation>(data)))
      .catch(() => setConversations([]));
  }, []);

  const loadThread = useCallback((userId: string) => {
    setSendDisabledReason("");
    apiClient<User>(`/users/${userId}`).then(setChatUser).catch(() => setChatUser(null));
    apiClient<Message[]>(`/messages/${userId}`)
      .then((data) => setMessages(ensureArray<Message>(data)))
      .catch((issue) => {
        setMessages([]);
        const message = issue instanceof Error ? issue.message : "Messaging unavailable";
        if (message.toLowerCase().includes("unavailable")) {
          setSendDisabledReason("Messaging unavailable");
        }
      });
  }, []);

  useEffect(() => {
    loadConversations().finally(() => setLoading(false));
  }, [loadConversations]);

  useEffect(() => {
    if (!activeChat) {
      setChatUser(null);
      setMessages([]);
      return;
    }

    loadThread(activeChat);
  }, [activeChat, loadThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typingUserId]);

  useEffect(() => {
    if (!socket || !me?._id) {
      return;
    }

    const handleIncomingMessage = (incoming: Message) => {
      const relatedUserId =
        incoming.sender._id === me._id ? incoming.receiver._id : incoming.sender._id;

      if (activeChat && relatedUserId === activeChat) {
        upsertMessage(incoming);
        if (incoming.sender._id === activeChat) {
          socket.emit("chat:read", { userId: me._id, otherUserId: activeChat });
        }
      }
    };

    const handleConversationUpdate = (payload: Conversation[]) => {
      setConversations(payload);
    };

    const handleTyping = (payload: { from?: string; to?: string; isTyping?: boolean }) => {
      if (!activeChat || payload.from !== activeChat || payload.to !== me._id) {
        return;
      }

      if (!payload.isTyping) {
        setTypingUserId(null);
        return;
      }

      setTypingUserId(payload.from || null);
      if (typingTimeoutRef.current) {
        window.clearTimeout(typingTimeoutRef.current);
      }
      typingTimeoutRef.current = window.setTimeout(() => {
        setTypingUserId(null);
      }, 1200);
    };

    const handleReadReceipt = (payload: { userId?: string; otherUserId?: string }) => {
      if (!activeChat || payload.userId !== activeChat || payload.otherUserId !== me._id) {
        return;
      }

      setMessages((prev) =>
        prev.map((message) =>
          message.sender._id === me._id && message.receiver._id === activeChat
            ? { ...message, read: true }
            : message
        )
      );
    };

    socket.on("chat:message", handleIncomingMessage);
    socket.on("chat:conversations", handleConversationUpdate);
    socket.on("chat:typing", handleTyping);
    socket.on("chat:read", handleReadReceipt);

    return () => {
      socket.off("chat:message", handleIncomingMessage);
      socket.off("chat:conversations", handleConversationUpdate);
      socket.off("chat:typing", handleTyping);
      socket.off("chat:read", handleReadReceipt);
      if (typingTimeoutRef.current) {
        window.clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [activeChat, me?._id, socket, upsertMessage]);

  useEffect(() => {
    if (!socket || !me?._id || !activeChat) {
      return;
    }

    socket.emit("chat:read", { userId: me._id, otherUserId: activeChat });
  }, [activeChat, me?._id, socket]);

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }

    try {
      const users = await apiClient<User[]>(`/users/search?q=${encodeURIComponent(query)}`);
      setSearchResults(ensureArray<User>(users));
    } catch {
      setSearchResults([]);
    }
  };

  const sendMessage = async () => {
    if (!text.trim() || !activeChat || !socket || !me?._id || sendDisabledReason) {
      return;
    }

    socket.emit("chat:send", {
      from: me._id,
      to: activeChat,
      text,
    });
    setText("");
    socket.emit("chat:typing", {
      from: me._id,
      to: activeChat,
      isTyping: false,
    });
  };

  const handleTextChange = (value: string) => {
    setText(value);
    if (!socket || !me?._id || !activeChat) {
      return;
    }

    socket.emit("chat:typing", {
      from: me._id,
      to: activeChat,
      isTyping: value.trim().length > 0,
    });
  };

  const emptyConversations = useMemo(
    () => conversations.length === 0 && !loading,
    [conversations.length, loading]
  );
  const threadHasIncomingRequest = useMemo(
    () => Boolean(chatUser && messages.some((message) => message.isRequest && message.sender._id === chatUser._id)),
    [chatUser, messages]
  );
  const threadHasOutgoingRequest = useMemo(
    () => Boolean(chatUser && me && messages.some((message) => message.isRequest && message.sender._id === me._id && message.receiver._id === chatUser._id)),
    [chatUser, me, messages]
  );

  return (
    <div className="flex h-[calc(100vh-3rem)] overflow-hidden rounded-xl glass-card">
      <div className="flex w-80 flex-col border-r border-border">
        <div className="border-b border-border p-4">
          <h2 className="mb-3 font-display text-lg font-bold gradient-text">Inbox</h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={searchQuery}
              onChange={(event) => handleSearch(event.target.value)}
              placeholder="Search people"
              className="w-full rounded-lg bg-muted py-2 pl-10 pr-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
            />
          </div>
          {searchResults.length > 0 && (
            <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
              {searchResults.map((user) => (
                <button
                  key={user._id}
                  onClick={() => {
                    setActiveChat(user._id);
                    setSearchQuery("");
                    setSearchResults([]);
                  }}
                  className="flex w-full items-center gap-3 rounded-lg p-2 transition-colors hover:bg-secondary"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">
                    {user.displayName?.[0]}
                  </div>
                  <span className="text-sm">{user.displayName}</span>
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
            <p className="p-4 text-center text-sm text-muted-foreground">No chats yet.</p>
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
                    {getMessageSummary(conversation.lastMessage)}
                  </p>
                  {conversation.lastMessage?.isRequest && conversation.lastMessage.sender._id === conversation.participant._id && (
                    <p className="mt-1 text-[11px] font-semibold text-amber-500">Request</p>
                  )}
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {conversation.participant._id === AI_BOT_ID || isUserOnline(conversation.participant._id)
                      ? "Active now"
                      : formatLastSeen(conversation.participant.lastSeen)}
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
                  {typingUserId === chatUser._id
                    ? "Typing..."
                    : isChatUserOnline
                      ? <span className="text-online">{isAiChat ? "AI assistant" : "Active now"}</span>
                      : formatLastSeen(chatUser.lastSeen)}
                </p>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {threadHasIncomingRequest && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-700">
                  This conversation is in requests.
                </div>
              )}
              {threadHasOutgoingRequest && !threadHasIncomingRequest && (
                <div className="rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-primary">
                  Your messages are going to requests.
                </div>
              )}
              {messages.map((message) => {
                const isMine = message.sender._id === me?._id;
                const sharedContent = message.sharedReel || message.sharedPost || null;
                const sharedLabel = message.reelId ? "Shared reel" : message.postId ? "Shared post" : "";
                return (
                  <div key={message._id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                    <div>
                      {message.text ? (
                        <div
                          className={`max-w-xs rounded-2xl px-4 py-2 text-sm ${
                            isMine
                              ? "rounded-br-sm bg-primary text-primary-foreground"
                              : "rounded-bl-sm bg-secondary text-secondary-foreground"
                          }`}
                        >
                          {message.text}
                        </div>
                      ) : null}
                      {sharedContent ? (
                        <SharedMessageCard content={sharedContent} onOpen={setPreviewContent} />
                      ) : sharedLabel ? (
                        <div className="mt-2 rounded-2xl border border-border/70 bg-background/70 px-4 py-3 text-sm text-muted-foreground">
                          {sharedLabel} unavailable
                        </div>
                      ) : null}
                      {isMine && (
                        <p className="mt-1 text-right text-[11px] text-muted-foreground">
                          {message.read ? "Seen" : "Delivered"}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
              {typingUserId === chatUser._id && (
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-bl-sm bg-secondary px-4 py-2 text-sm text-secondary-foreground">
                    Typing...
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            <div className="flex items-center gap-3 border-t border-border p-4">
              <input
                value={text}
                onChange={(event) => handleTextChange(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && sendMessage()}
                placeholder={sendDisabledReason || (isAiChat ? "Ask AI anything" : "Write a message")}
                disabled={Boolean(sendDisabledReason)}
                className="flex-1 rounded-full bg-muted px-4 py-2 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
              />
              <button
                onClick={sendMessage}
                disabled={!text.trim() || Boolean(sendDisabledReason)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground transition-all hover:opacity-90 disabled:opacity-50"
              >
                <Send className="h-5 w-5" />
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <p className="text-sm text-muted-foreground">{activeChat ? (sendDisabledReason || "Conversation unavailable.") : "Pick a chat to get started."}</p>
          </div>
        )}
      </div>

      <Dialog open={Boolean(previewContent)} onOpenChange={(open) => !open && setPreviewContent(null)}>
        <DialogContent className="max-w-4xl overflow-hidden rounded-[1.75rem] border border-border/70 bg-card p-0">
          {previewContent && (
            <div className="grid max-h-[85vh] md:grid-cols-[1.2fr_0.8fr]">
              <div className="bg-black">
                {previewContent.media[0]?.type === "video" ? (
                  <video
                    src={resolveAssetUrl(previewContent.media[0].url)}
                    className="h-full w-full object-contain"
                    controls
                    autoPlay
                    playsInline
                  />
                ) : (
                  <img
                    src={resolveAssetUrl(previewContent.media[0]?.url)}
                    alt=""
                    className="h-full w-full object-contain"
                  />
                )}
              </div>
              <div className="space-y-4 p-6">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold">{previewContent.author.displayName}</p>
                    {previewContent.author.isVerified && <VerifiedBadge />}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">@{previewContent.author.username}</p>
                </div>
                <p className="rounded-2xl bg-secondary/50 px-4 py-3 text-sm leading-6 text-foreground">
                  {previewContent.caption || "No caption yet."}
                </p>
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  {previewContent.kind === "reel" ? "Reel" : "Post"} • {new Date(previewContent.createdAt).toLocaleString()}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Messages;
