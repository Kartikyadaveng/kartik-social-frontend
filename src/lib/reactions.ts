import type { ReactionType } from "@/types";

export const REACTION_OPTIONS: Array<{
  type: ReactionType;
  emoji: string;
  label: string;
}> = [
  { type: "like", emoji: "❤️", label: "Like" },
  { type: "love", emoji: "😍", label: "Love" },
  { type: "haha", emoji: "😂", label: "Haha" },
  { type: "wow", emoji: "😮", label: "Wow" },
  { type: "fire", emoji: "🔥", label: "Fire" },
];

export function getReactionOption(type?: ReactionType | null) {
  return REACTION_OPTIONS.find((option) => option.type === type) || REACTION_OPTIONS[0];
}
