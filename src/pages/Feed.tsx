import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiClient, ensureArray } from "@/api/client";
import type { PaginatedPosts, Post, StoryGroup } from "@/types";
import { useAuth } from "@/contexts/AuthContext";
import PostCard from "@/components/PostCard";
import StoriesBar from "@/components/StoriesBar";
import StoryViewer from "@/components/StoryViewer";
import AddStory from "@/components/AddStory";
import { Loader2 } from "lucide-react";

const PAGE_SIZE = 2;

const Feed: React.FC = () => {
  const { user } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [storyGroups, setStoryGroups] = useState<StoryGroup[]>([]);
  const [storiesLoading, setStoriesLoading] = useState(true);
  const [isAddStoryOpen, setIsAddStoryOpen] = useState(false);
  const [viewerGroupIndex, setViewerGroupIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const mergePosts = useCallback((incoming: Post[]) => {
    setPosts((prev) => {
      const byId = new Map(prev.map((post) => [post._id, post]));
      incoming.forEach((post) => byId.set(post._id, post));
      return Array.from(byId.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });
  }, []);

  const loadPage = useCallback(async (offset: number, replace = false) => {
    const response = await apiClient<PaginatedPosts>(`/posts/feed?offset=${offset}&limit=${PAGE_SIZE}`);
    const items = ensureArray<Post>(response?.items);

    if (replace) {
      setPosts(items);
    } else {
      mergePosts(items);
    }

    setNextOffset(Number(response?.nextOffset || 0));
    setHasMore(Boolean(response?.hasMore));
  }, [mergePosts]);

  const fetchStories = useCallback(async () => {
    try {
      const stories = await apiClient<StoryGroup[]>("/stories");
      setStoryGroups(ensureArray<StoryGroup>(stories));
    } catch {
      setStoryGroups([]);
    } finally {
      setStoriesLoading(false);
    }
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
    fetchStories().catch(() => undefined);
  }, [fetchStories]);

  useEffect(() => {
    if (!loadMoreRef.current || !hasMore || loading || loadingMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (!first?.isIntersecting) return;

        setLoadingMore(true);
        loadPage(nextOffset)
          .catch(() => undefined)
          .finally(() => setLoadingMore(false));
      },
      { rootMargin: "400px 0px" }
    );

    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [hasMore, loadPage, loading, loadingMore, nextOffset]);

  const handleUpdate = (updated: Post) => {
    setPosts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
  };

  const handleDelete = (postId: string) => {
    setPosts((prev) => prev.filter((post) => post._id !== postId));
  };

  const emptyState = useMemo(() => posts.length === 0 && !loading, [loading, posts.length]);

  return (
    <div className="py-4">
      <div className="mb-6 rounded-[2rem] border border-border/70 bg-[linear-gradient(135deg,rgba(255,163,71,0.16),rgba(255,62,116,0.12))] p-6">
        <p className="text-xs uppercase tracking-[0.26em] text-primary/80">Home</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Stay close to what&apos;s new.</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          Fresh posts, updated as they happen.
        </p>
      </div>

      <StoriesBar
        user={user}
        storyGroups={storyGroups}
        loading={storiesLoading}
        onAddStory={() => setIsAddStoryOpen(true)}
        onViewStories={(groupIndex) => setViewerGroupIndex(groupIndex)}
      />

      <AddStory
        isOpen={isAddStoryOpen}
        onClose={() => setIsAddStoryOpen(false)}
        onSuccess={() => {
          setStoriesLoading(true);
          fetchStories().catch(() => undefined);
        }}
      />

      {viewerGroupIndex !== null && storyGroups.length > 0 && (
        <StoryViewer
          groups={storyGroups}
          initialGroupIndex={viewerGroupIndex}
          onClose={() => setViewerGroupIndex(null)}
          onUpdate={() => {
            setViewerGroupIndex(null);
            setStoriesLoading(true);
            fetchStories().catch(() => undefined);
          }}
        />
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : emptyState ? (
        <div className="flex flex-col items-center py-20 text-center">
          <p className="mb-2 font-display text-2xl font-bold gradient-text">Nothing here yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            When new posts land, this is where they&apos;ll show up first.
          </p>
        </div>
      ) : (
        <>
          {posts.map((post) => (
            <PostCard key={post._id} post={post} onUpdate={handleUpdate} onDelete={handleDelete} />
          ))}
          <div ref={loadMoreRef} className="py-6">
            {loadingMore && (
              <div className="flex justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            )}
            {!hasMore && posts.length > 0 && (
              <p className="text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default Feed;
