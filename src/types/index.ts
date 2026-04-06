export interface User {
  _id: string;
  username: string;
  displayName: string;
  email: string;
  role?: string;
  avatar?: string;
  bio?: string;
  followers: string[];
  following: string[];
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
  likes: string[];
  comments: Comment[];
  createdAt: string;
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
  createdAt: string;
  read: boolean;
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

export interface AuthResponse {
  token: string;
  user: User;
}
