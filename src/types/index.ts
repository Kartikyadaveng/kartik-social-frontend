export type ReactionType = "like" | "love" | "haha" | "wow" | "fire";

export interface Sound {
  id: string;
  title: string;
  audioUrl: string;
  duration: number;
  createdAt: string;
}

export interface User {
  _id: string;
  username: string;
  displayName: string;
  email: string;
  role?: string;
  isVerified?: boolean;
  avatar?: string;
  bio?: string;
  followers: string[];
  following: string[];
  isPrivate?: boolean;
  isBlockedByMe?: boolean;
  isRestrictedByMe?: boolean;
  hasRestrictedMe?: boolean;
  isOnline?: boolean;
  lastSeen?: string;
  createdAt: string;
}

export interface ProfileSummary extends User {
  stats: {
    posts: number;
    followers: number;
    following: number;
  };
}

export interface Post {
  _id: string;
  author: User;
  caption: string;
  media: { url: string; type: "image" | "video" }[];
  video?: string;
  sound?: Sound | null;
  likes: string[];
  reactions: Record<ReactionType, number>;
  reactionTotal: number;
  viewerReaction: ReactionType | null;
  comments: Comment[];
  createdAt: string;
}

export interface SharedContentPreview {
  _id: string;
  author: User;
  caption: string;
  media: { url: string; type: "image" | "video" }[];
  createdAt: string;
  kind: "post" | "reel";
}

export interface Comment {
  _id: string;
  author: User;
  text: string;
  createdAt: string;
  post?: Post;
}

export interface Message {
  _id: string;
  sender: User;
  receiver: User;
  text: string;
  postId?: string | null;
  reelId?: string | null;
  sharedPost?: SharedContentPreview | null;
  sharedReel?: SharedContentPreview | null;
  createdAt: string;
  read: boolean;
  isRequest?: boolean;
}

export interface Conversation {
  _id: string;
  participant: User;
  lastMessage: Message | null;
  unreadCount: number;
}

export interface PaginatedPosts {
  items: Post[];
  offset: number;
  nextOffset: number;
  hasMore: boolean;
  total: number;
}

export interface ReactionSummary {
  counts: Record<ReactionType, number>;
  total: number;
  viewerReaction: ReactionType | null;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Story {
  _id: string;
  userId: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  createdAt: string;
  expiresAt: string;
  hasViewed?: boolean;
}

export interface StoryGroup {
  user: User;
  stories: Story[];
  hasUnseen: boolean;
}

export interface Notification {
  id: string;
  userId: string;
  senderId: string;
  sender: User | null;
  type: "like" | "comment" | "follow";
  postId?: string | null;
  reelId?: string | null;
  createdAt: string;
  isRead: boolean;
}
