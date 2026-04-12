import React, { useCallback, useEffect, useRef, useState } from "react";
import { apiClient, resolveAssetUrl } from "@/api/client";
import type { StoryGroup } from "@/types";
import { useAuth } from "@/contexts/AuthContext";
import { ChevronLeft, ChevronRight, Eye, X } from "lucide-react";

interface StoryViewerProps {
  groups: StoryGroup[];
  initialGroupIndex: number;
  onClose: () => void;
  onUpdate: () => void;
}

const DEFAULT_STORY_DURATION_MS = 5000;

const StoryViewer: React.FC<StoryViewerProps> = ({
  groups,
  initialGroupIndex,
  onClose,
  onUpdate,
}) => {
  const { user } = useAuth();
  const [currentGroupIndex, setCurrentGroupIndex] = useState(initialGroupIndex);
  const [currentStoryIndex, setCurrentStoryIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [storyDurationMs, setStoryDurationMs] = useState(DEFAULT_STORY_DURATION_MS);
  const [viewers, setViewers] = useState<{ _id: string; username: string; avatar?: string }[]>([]);
  const [showViewers, setShowViewers] = useState(false);
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currentGroup = groups[currentGroupIndex];
  const currentStory = currentGroup?.stories[currentStoryIndex];
  const canViewInsights = currentGroup?.user?._id === user?._id;

  useEffect(() => {
    setCurrentGroupIndex(initialGroupIndex);
    setCurrentStoryIndex(0);
  }, [initialGroupIndex]);

  const fetchViewers = useCallback(async (storyId: string) => {
    try {
      const response = await apiClient<{ _id: string; username: string; avatar?: string }[]>(
        `/stories/${storyId}/viewers`
      );
      setViewers(response);
    } catch {
      setViewers([]);
    }
  }, []);

  const handleNext = useCallback(() => {
    if (!currentGroup || !currentStory) {
      onClose();
      onUpdate();
      return;
    }

    if (currentStoryIndex < currentGroup.stories.length - 1) {
      setCurrentStoryIndex((prev) => prev + 1);
      return;
    }

    if (currentGroupIndex < groups.length - 1) {
      setCurrentGroupIndex((prev) => prev + 1);
      setCurrentStoryIndex(0);
      return;
    }

    onClose();
    onUpdate();
  }, [currentGroup, currentGroupIndex, currentStory, currentStoryIndex, groups.length, onClose, onUpdate]);

  const handlePrev = useCallback(() => {
    if (currentStoryIndex > 0) {
      setCurrentStoryIndex((prev) => prev - 1);
      return;
    }

    if (currentGroupIndex > 0) {
      const previousGroup = groups[currentGroupIndex - 1];
      setCurrentGroupIndex((prev) => prev - 1);
      setCurrentStoryIndex(Math.max(0, previousGroup.stories.length - 1));
    }
  }, [currentGroupIndex, currentStoryIndex, groups]);

  useEffect(() => {
    if (!currentStory) return;

    setProgress(0);
    setStoryDurationMs(DEFAULT_STORY_DURATION_MS);
    setShowViewers(false);
    setIsPaused(false);

    apiClient(`/stories/${currentStory._id}/view`, { method: "POST" }).catch(() => undefined);
  }, [currentStory]);

  useEffect(() => {
    if (!currentStory || isPaused) return;

    progressIntervalRef.current = setInterval(() => {
      setProgress((prev) => {
        const next = prev + (100 / (storyDurationMs / 100));
        if (next >= 100) {
          handleNext();
          return 0;
        }
        return next;
      });
    }, 100);

    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, [currentStory, handleNext, isPaused, storyDurationMs]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") handleNext();
      if (event.key === "ArrowLeft") handlePrev();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleNext, handlePrev, onClose]);

  if (!currentStory || !currentGroup) return null;

  return (
    <div className="fixed inset-0 z-[120] bg-black">
      <div className="absolute left-0 right-0 top-0 z-10 flex gap-1 p-2">
        {currentGroup.stories.map((story, index) => (
          <div key={story._id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
            <div
              className="h-full bg-white transition-all duration-100 ease-linear"
              style={{
                width:
                  index < currentStoryIndex
                    ? "100%"
                    : index === currentStoryIndex
                      ? `${progress}%`
                      : "0%",
              }}
            />
          </div>
        ))}
      </div>

      <div className="absolute left-0 right-0 top-6 z-10 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 overflow-hidden rounded-full border border-white/40">
            {currentGroup.user.avatar ? (
              <img src={resolveAssetUrl(currentGroup.user.avatar)} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-secondary text-xs font-bold">
                {currentGroup.user.displayName?.[0] || "?"}
              </div>
            )}
          </div>
          <span className="text-sm font-semibold text-white">{currentGroup.user.username}</span>
        </div>
        <div className="flex items-center gap-2">
          {canViewInsights && (
            <button
              onClick={async () => {
                if (!showViewers) {
                  await fetchViewers(currentStory._id);
                }
                setShowViewers((prev) => !prev);
                setIsPaused((prev) => !prev);
              }}
              className="flex items-center gap-1 text-white/80 transition-colors hover:text-white"
            >
              <Eye className="h-5 w-5" />
              <span className="text-sm">{viewers.length || ""}</span>
            </button>
          )}
          <button onClick={onClose} className="text-white">
            <X className="h-6 w-6" />
          </button>
        </div>
      </div>

      <div
        className="absolute inset-0 flex items-center justify-center"
        onMouseDown={() => setIsPaused(true)}
        onMouseUp={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {currentStory.mediaType === "video" ? (
          <video
            src={resolveAssetUrl(currentStory.mediaUrl)}
            className="max-h-full max-w-full object-contain"
            autoPlay
            muted
            playsInline
            onLoadedMetadata={(event) => {
              const duration = event.currentTarget.duration;
              if (Number.isFinite(duration) && duration > 0) {
                setStoryDurationMs(Math.max(1000, Math.round(duration * 1000)));
              }
            }}
            onEnded={handleNext}
          />
        ) : (
          <img src={resolveAssetUrl(currentStory.mediaUrl)} alt="Story" className="max-h-full max-w-full object-contain" />
        )}

        <div className="absolute inset-0 flex">
          <button type="button" className="h-full w-1/2 cursor-pointer" onClick={handlePrev} />
          <button type="button" className="h-full w-1/2 cursor-pointer" onClick={handleNext} />
        </div>

        <button
          onClick={handlePrev}
          className="absolute left-2 top-1/2 hidden -translate-y-1/2 p-2 text-white/60 hover:text-white md:block"
        >
          <ChevronLeft className="h-8 w-8" />
        </button>
        <button
          onClick={handleNext}
          className="absolute right-2 top-1/2 hidden -translate-y-1/2 p-2 text-white/60 hover:text-white md:block"
        >
          <ChevronRight className="h-8 w-8" />
        </button>
      </div>

      {canViewInsights && showViewers && (
        <div className="absolute inset-x-0 bottom-0 z-20 max-h-1/2 rounded-t-2xl bg-black/90 p-4">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-white">Viewers</h3>
            <button
              onClick={() => {
                setShowViewers(false);
                setIsPaused(false);
              }}
              className="text-white/60"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="max-h-60 space-y-3 overflow-y-auto">
            {viewers.length === 0 ? (
              <p className="py-4 text-center text-white/60">No viewers yet</p>
            ) : (
              viewers.map((viewer) => (
                <div key={viewer._id} className="flex items-center gap-3">
                  <div className="h-8 w-8 overflow-hidden rounded-full">
                    {viewer.avatar ? (
                      <img src={resolveAssetUrl(viewer.avatar)} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-secondary text-xs font-bold">
                        {viewer.username[0]}
                      </div>
                    )}
                  </div>
                  <span className="text-sm text-white">{viewer.username}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default StoryViewer;
