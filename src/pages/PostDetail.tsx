import React, { useEffect, useState } from "react";
import { useSearchParams, useParams } from "react-router-dom";
import { apiClient } from "@/api/client";
import type { Post } from "@/types";
import PostCard from "@/components/PostCard";
import { Loader2 } from "lucide-react";

const PostDetail: React.FC = () => {
  const { id = "" } = useParams();
  const [searchParams] = useSearchParams();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    apiClient<Post>(`/posts/${id}`)
      .then(setPost)
      .catch((issue) => {
        setPost(null);
        setError(issue instanceof Error ? issue.message : "Couldn't load post");
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!post) {
    return <p className="py-20 text-center text-muted-foreground">{error || "Post not found."}</p>;
  }

  return (
    <div className="py-6">
      <div className="mb-6 rounded-[2rem] border border-border/70 bg-card/75 p-6 shadow-[0_20px_80px_rgba(0,0,0,0.18)] backdrop-blur-xl">
        <p className="text-xs uppercase tracking-[0.24em] text-primary/80">Post</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Post detail</h1>
      </div>
      <PostCard
        post={post}
        initialShowComments={searchParams.get("comments") === "1"}
        onUpdate={setPost}
      />
    </div>
  );
};

export default PostDetail;
