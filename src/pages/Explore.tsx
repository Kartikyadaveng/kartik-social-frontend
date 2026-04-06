import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiClient, resolveAssetUrl } from "@/api/client";
import type { PaginatedPosts, Post } from "@/types";
import { Search, Loader2 } from "lucide-react";

const PAGE_SIZE = 9;

const Explore: React.FC = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [nextOffset, setNextOffset] = useState(0);
  const [query, setQuery] = useState("");
  const [searchMode, setSearchMode] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const loadPage = useCallback(async (offset: number, replace = false) => {
    const response = await apiClient<PaginatedPosts>(`/posts/explore?offset=${offset}&limit=${PAGE_SIZE}`);
    setPosts((prev) => (replace ? response.items : [...prev, ...response.items]));
    setNextOffset(response.nextOffset);
    setHasMore(response.hasMore);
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

  const handleSearch = async () => {
    if (!query.trim()) {
      setSearchMode(false);
      setLoading(true);
      loadPage(0, true)
        .catch(() => {
          setPosts([]);
          setHasMore(false);
        })
        .finally(() => setLoading(false));
      return;
    }

    setLoading(true);
    try {
      const results = await apiClient<Post[]>(`/posts/search?q=${encodeURIComponent(query)}`);
      setPosts(results);
      setSearchMode(true);
      setHasMore(false);
    } catch {
      setPosts([]);
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  };

  const emptyState = useMemo(() => !loading && posts.length === 0, [loading, posts.length]);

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
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          placeholder="Search people and posts"
          className="w-full rounded-xl bg-muted py-3 pl-12 pr-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : emptyState ? (
        <p className="py-10 text-center text-muted-foreground">Nothing matched your search.</p>
      ) : (
        <>
          <div className="mb-8 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {posts.map((post) => (
              <div key={post._id} className="group relative aspect-square cursor-pointer overflow-hidden rounded-2xl bg-muted">
                {post.media[0] ? (
                  <img src={resolveAssetUrl(post.media[0].url)} alt="" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-2 text-xs text-muted-foreground">
                    {post.caption.slice(0, 40)}
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-background/90 to-transparent p-3 opacity-0 transition-opacity group-hover:opacity-100">
                  <p className="truncate text-xs font-semibold">{post.author.displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">{post.caption}</p>
                </div>
              </div>
            ))}
          </div>
          <div ref={loadMoreRef} className="py-6">
            {loadingMore && (
              <div className="flex justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            )}
            {!searchMode && !hasMore && posts.length > 0 && (
              <p className="text-center text-sm text-muted-foreground">You’ve seen the latest picks.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default Explore;
