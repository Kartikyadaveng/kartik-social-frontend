import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Loader2 } from "lucide-react";
import { apiClient, ensureArray, resolveAssetUrl } from "@/api/client";
import VerifiedBadge from "@/components/VerifiedBadge";
import type { PaginatedPosts, Post, User } from "@/types";

const PAGE_SIZE = 9;

const Explore: React.FC = () => {
  const navigate = useNavigate();
  const [posts, setPosts] = useState<Post[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [nextOffset, setNextOffset] = useState(0);
  const [query, setQuery] = useState("");
  const [searchMode, setSearchMode] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const loadPage = useCallback(async (offset: number, replace = false) => {
    const response = await apiClient<PaginatedPosts>(`/posts/explore?offset=${offset}&limit=${PAGE_SIZE}`);
    const items = ensureArray<Post>(response?.items);
    setPosts((prev) => (replace ? items : [...prev, ...items]));
    setNextOffset(Number(response?.nextOffset || 0));
    setHasMore(Boolean(response?.hasMore));
  }, []);

  useEffect(() => {
    loadPage(0, true)
      .catch(() => {
        setPosts([]);
        setHasMore(false);
      })
      .finally(() => setLoading(false));
  }, [loadPage]);

  useEffect(() => {
    if (searchMode || !loadMoreRef.current || !hasMore || loading || loadingMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;

        setLoadingMore(true);
        loadPage(nextOffset)
          .catch(() => undefined)
          .finally(() => setLoadingMore(false));
      },
      { rootMargin: "400px 0px" }
    );

    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [hasMore, loadPage, loading, loadingMore, nextOffset, searchMode]);

  useEffect(() => {
    const trimmedQuery = query.trim();
    const timeoutId = window.setTimeout(async () => {
      if (!trimmedQuery) {
        setUsers([]);
        setSearchMode(false);
        return;
      }

      setSearchLoading(true);
      setSearchMode(true);
      try {
        const results = await apiClient<User[]>(`/users/search?q=${encodeURIComponent(trimmedQuery)}`);
        setUsers(ensureArray<User>(results));
      } catch {
        setUsers([]);
      } finally {
        setSearchLoading(false);
      }
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [query]);

  const handleSearch = async () => {
    if (!query.trim()) {
      setSearchMode(false);
      setUsers([]);
      setLoading(true);
      loadPage(0, true)
        .catch(() => {
          setPosts([]);
          setHasMore(false);
        })
        .finally(() => setLoading(false));
      return;
    }

    setSearchMode(true);
  };

  const emptyState = useMemo(
    () => (searchMode ? !searchLoading && users.length === 0 : !loading && posts.length === 0),
    [loading, posts.length, searchLoading, searchMode, users.length]
  );

  return (
    <div className="py-8">
      <div className="mb-6 rounded-[2rem] border border-border/70 bg-[linear-gradient(135deg,rgba(255,163,71,0.14),rgba(89,153,255,0.12))] p-6">
        <p className="text-xs uppercase tracking-[0.26em] text-primary/80">Discover</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Find people, moments, and ideas.</h1>
      </div>

      <div className="relative mb-8">
        <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && handleSearch()}
          placeholder="Search people and posts"
          className="w-full rounded-xl bg-muted py-3 pl-12 pr-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
        />
      </div>

      {loading && !searchMode ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : emptyState ? (
        <p className="py-10 text-center text-muted-foreground">{searchMode ? "No users found." : "Nothing here yet."}</p>
      ) : (
        <>
          {searchMode ? (
            <div className="mb-8 space-y-3">
              {searchLoading ? (
                <div className="flex justify-center py-14">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : (
                users.map((user) => (
                  <button
                    key={user._id}
                    type="button"
                    onClick={() => navigate(`/profile/${user._id}`)}
                    className="flex w-full items-center justify-between gap-4 rounded-[1.5rem] border border-border/70 bg-card/75 px-4 py-4 text-left transition hover:border-primary/40 hover:bg-card"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="h-14 w-14 overflow-hidden rounded-full bg-secondary">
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
                          {user.isVerified && <VerifiedBadge className="h-4 w-4" />}
                        </div>
                        <p className="truncate text-sm text-muted-foreground">@{user.username}</p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-primary">View</span>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="mb-8 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {posts.map((post) => (
                <button
                  key={post._id}
                  type="button"
                  onClick={() => navigate(`/profile/${post.author._id}`)}
                  className="group relative aspect-square overflow-hidden rounded-2xl bg-muted text-left"
                >
                  {post.media[0] ? (
                    <img
                      src={resolveAssetUrl(post.media[0].url)}
                      alt=""
                      className="h-full w-full object-cover transition-transform group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-2 text-xs text-muted-foreground">
                      {post.caption.slice(0, 40)}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-background/90 to-transparent p-3 opacity-0 transition-opacity group-hover:opacity-100">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-xs font-semibold">{post.author.displayName}</p>
                      {post.author.isVerified && <VerifiedBadge className="h-3.5 w-3.5" />}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{post.caption}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          <div ref={loadMoreRef} className="py-6">
            {loadingMore && (
              <div className="flex justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            )}
            {!searchMode && !hasMore && posts.length > 0 && (
              <p className="text-center text-sm text-muted-foreground">You have seen the latest picks.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default Explore;
