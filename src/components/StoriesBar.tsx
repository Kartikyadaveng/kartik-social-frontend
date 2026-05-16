import { ensureArray, resolveAssetUrl } from "@/api/client";
import React from "react";
import type { StoryGroup, User } from "@/types";
import { Plus } from "lucide-react";

interface StoriesBarProps {
  user: User | null;
  storyGroups: StoryGroup[];
  loading: boolean;
  onAddStory: () => void;
  onViewStories: (groupIndex: number) => void;
}

const StoriesBar: React.FC<StoriesBarProps> = ({ user, storyGroups, loading, onAddStory, onViewStories }) => {
  const safeStoryGroups = ensureArray<StoryGroup>(storyGroups);
  const hasOwnStories = safeStoryGroups.some((g) => g.user._id === user?._id);
  const otherStoryGroups = safeStoryGroups.filter((g) => g.user._id !== user?._id);

  return (
    <div className="mb-6 flex gap-4 overflow-x-auto scrollbar-hide py-2 px-1">
      <button
        onClick={onAddStory}
        className="flex flex-col items-center gap-1 shrink-0 focus:outline-none"
      >
        <div className="relative">
          <div
            className={`h-16 w-16 rounded-full overflow-hidden border-2 ${
              hasOwnStories
                ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
                : "border-muted-foreground/30"
            }`}
          >
            {user?.avatar ? (
              <img
                src={resolveAssetUrl(user.avatar)}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-secondary font-display font-bold text-primary text-lg">
                {user?.displayName?.[0] || "?"}
              </div>
            )}
          </div>
          {/* Add button */}
          <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-primary flex items-center justify-center border-2 border-background">
            <Plus className="h-3 w-3 text-primary-foreground" />
          </div>
        </div>
        <span className="text-xs text-muted-foreground truncate w-16 text-center">
          Your Story
        </span>
      </button>

      {otherStoryGroups.map((group) => (
        <button
          key={group.user._id}
          onClick={() => {
            const groupIndex = safeStoryGroups.findIndex((candidate) => candidate.user._id === group.user._id);
            if (groupIndex >= 0) {
              onViewStories(groupIndex);
            }
          }}
          className="flex flex-col items-center gap-1 shrink-0 focus:outline-none"
        >
          <div
            className={`h-[68px] w-[68px] rounded-full p-[2px] ${
              group.hasUnseen
                ? "bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-600"
                : "bg-muted-foreground/30"
            }`}
          >
            <div className="h-full w-full rounded-full overflow-hidden border-2 border-background">
              {group.user.avatar ? (
                <img
                  src={resolveAssetUrl(group.user.avatar)}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-secondary font-display font-bold text-primary text-lg">
                  {group.user.displayName?.[0] || "?"}
                </div>
              )}
            </div>
          </div>
          <span className="text-xs text-muted-foreground truncate w-16 text-center">
            {group.user.username}
          </span>
        </button>
      ))}

      {loading &&
        Array.from({ length: 5 }).map((_, i) => (
          <button
            key={i}
            type="button"
            className="flex flex-col items-center gap-1 shrink-0"
          >
            <div className="h-[68px] w-[68px] rounded-full bg-muted animate-pulse" />
            <div className="h-3 w-12 rounded bg-muted animate-pulse" />
          </button>
        ))}
    </div>
  );
};

export default StoriesBar;
