import React, { useEffect, useRef, useState } from "react";
import type { ReactionType } from "@/types";
import { REACTION_OPTIONS, getReactionOption } from "@/lib/reactions";
import { cn } from "@/lib/utils";

interface ReactionButtonProps {
  viewerReaction: ReactionType | null;
  total: number;
  onReact: (reactionType: ReactionType) => Promise<void> | void;
  onRemove: () => Promise<void> | void;
  className?: string;
  countClassName?: string;
  pickerClassName?: string;
}

const LONG_PRESS_MS = 350;

const ReactionButton: React.FC<ReactionButtonProps> = ({
  viewerReaction,
  total,
  onReact,
  onRemove,
  className,
  countClassName,
  pickerClassName,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const longPressTimerRef = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selectedReaction = getReactionOption(viewerReaction);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setPickerOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePrimaryClick = async () => {
    setPickerOpen(false);
    if (viewerReaction) {
      await onRemove();
      return;
    }

    await onReact("like");
  };

  return (
    <div
      ref={rootRef}
      className="relative"
      onMouseEnter={() => setPickerOpen(true)}
      onMouseLeave={() => setPickerOpen(false)}
      onTouchStart={() => {
        clearLongPress();
        longPressTimerRef.current = window.setTimeout(() => {
          setPickerOpen(true);
        }, LONG_PRESS_MS);
      }}
      onTouchEnd={clearLongPress}
      onTouchCancel={clearLongPress}
    >
      {pickerOpen && (
        <div
          className={cn(
            "absolute bottom-full left-0 z-20 mb-3 flex items-center gap-2 rounded-full border border-border bg-card/95 px-3 py-2 shadow-[0_18px_50px_rgba(0,0,0,0.2)] backdrop-blur",
            pickerClassName
          )}
        >
          {REACTION_OPTIONS.map((option) => (
            <button
              key={option.type}
              type="button"
              onClick={async () => {
                await onReact(option.type);
                setPickerOpen(false);
              }}
              className={cn(
                "rounded-full p-1 text-2xl transition-transform hover:scale-110",
                viewerReaction === option.type && "bg-primary/10"
              )}
              aria-label={option.label}
              title={option.label}
            >
              {option.emoji}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={handlePrimaryClick}
        className={cn("flex items-center gap-2", className)}
      >
        <span className="text-2xl leading-none">{selectedReaction.emoji}</span>
        <span className={cn("text-sm font-semibold", countClassName)}>{total}</span>
      </button>
    </div>
  );
};

export default ReactionButton;
