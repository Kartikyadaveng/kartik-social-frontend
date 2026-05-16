import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Search, Send } from "lucide-react";
import { apiClient, ensureArray, resolveAssetUrl } from "@/api/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import VerifiedBadge from "@/components/VerifiedBadge";
import type { Conversation, Message, Post, User } from "@/types";

interface ShareToDMModalProps {
  open: boolean;
  onClose: () => void;
  content: Post | null;
  kind: "post" | "reel";
}

const ShareToDMModal: React.FC<ShareToDMModalProps> = ({ open, onClose, content, kind }) => {
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [recentUsers, setRecentUsers] = useState<User[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(false);
  const [searching, setSearching] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setSearchResults([]);
      setSendingId(null);
      return;
    }

    setLoadingRecent(true);
    apiClient<Conversation[]>("/messages/conversations")
      .then((conversations) => {
        setRecentUsers(ensureArray<Conversation>(conversations).map((conversation) => conversation.participant));
      })
      .catch(() => {
        setRecentUsers([]);
      })
      .finally(() => setLoadingRecent(false));
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const trimmedQuery = query.trim();
    if (trimmedQuery.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const timeoutId = window.setTimeout(async () => {
      setSearching(true);
      try {
        const users = await apiClient<User[]>(`/users/search?q=${encodeURIComponent(trimmedQuery)}`);
        setSearchResults(ensureArray<User>(users));
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [open, query]);

  const visibleUsers = useMemo(() => {
    const source = query.trim().length >= 2 ? searchResults : recentUsers;
    const seen = new Set<string>();
    return source.filter((user) => {
      if (!user?._id || seen.has(user._id)) {
        return false;
      }

      seen.add(user._id);
      return true;
    });
  }, [query, recentUsers, searchResults]);

  const handleSend = async (receiverId: string) => {
    if (!content || sendingId) {
      return;
    }

    setSendingId(receiverId);
    try {
      await apiClient<Message>("/messages/share", {
        method: "POST",
        body: kind === "reel"
          ? { receiverId, reelId: content._id }
          : { receiverId, postId: content._id },
      });

      toast({
        title: "Sent",
        description: `Your ${kind} was shared in chat.`,
      });
      onClose();
    } catch (error) {
      console.error(error);
      const description = error instanceof Error ? error.message : "Failed to share. Try again.";
      toast({
        title: "Share failed",
        description,
        variant: "destructive",
      });
    } finally {
      setSendingId(null);
    }
  };

  const previewMedia = content?.media?.[0];

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className="max-w-xl rounded-[1.75rem] border border-border/70 bg-card/95 p-0 backdrop-blur-xl">
        <DialogHeader className="border-b border-border/70 px-6 pb-4 pt-6">
          <DialogTitle>Share to chat</DialogTitle>
          <DialogDescription>
            Pick someone and send this {kind} in a DM.
          </DialogDescription>
        </DialogHeader>

        {content && (
          <div className="border-b border-border/70 px-6 py-4">
            <div className="flex items-center gap-3 rounded-[1.25rem] bg-background/70 p-3">
              <div className="h-16 w-16 overflow-hidden rounded-xl bg-muted">
                {previewMedia ? (
                  previewMedia.type === "video" ? (
                    <video src={resolveAssetUrl(previewMedia.url)} className="h-full w-full object-cover" muted playsInline />
                  ) : (
                    <img src={resolveAssetUrl(previewMedia.url)} alt="" className="h-full w-full object-cover" />
                  )
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">Preview</div>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{content.author.displayName}</p>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{content.caption || `Shared ${kind}`}</p>
              </div>
            </div>
          </div>
        )}

        <div className="px-6 py-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search people"
              className="w-full rounded-xl bg-muted py-3 pl-10 pr-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="max-h-[380px] overflow-y-auto px-6 pb-6">
          {loadingRecent || searching ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : visibleUsers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
              {query.trim().length >= 2 ? "No people found." : "Start typing to find someone."}
            </div>
          ) : (
            <div className="space-y-3">
              {visibleUsers.map((user) => (
                <div
                  key={user._id}
                  className="flex items-center justify-between gap-3 rounded-[1.25rem] border border-border/70 bg-background/70 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="h-12 w-12 overflow-hidden rounded-full bg-secondary">
                      {user.avatar ? (
                        <img src={resolveAssetUrl(user.avatar)} alt={user.displayName} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-semibold text-primary">
                          {user.displayName?.[0] || "U"}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold">{user.displayName}</p>
                        {user.isVerified && <VerifiedBadge className="h-3.5 w-3.5" />}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">@{user.username}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSend(user._id)}
                    disabled={sendingId === user._id}
                    className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                  >
                    {sendingId === user._id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    {sendingId === user._id ? "Sending..." : "Send"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ShareToDMModal;
