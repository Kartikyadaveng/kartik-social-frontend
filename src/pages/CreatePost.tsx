import React, { useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiUpload } from "@/api/client";
import { ImagePlus, Film, X, Upload, ArrowRight } from "lucide-react";

const CreatePost: React.FC = () => {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] || null;
    setFile(selected);
    setPreview(selected ? URL.createObjectURL(selected) : "");
  };

  const removeFile = () => {
    setFile(null);
    setPreview("");
    if (fileRef.current) {
      fileRef.current.value = "";
    }
  };

  const handleSubmit = async () => {
    if (!file && !caption.trim()) return;
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("caption", caption);
      if (file) {
        formData.append("file", file);
      }
      await apiUpload("/posts", formData);
      navigate("/");
    } catch (e) {
      console.error("Post creation failed:", e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-8">
      <div className="mb-8 rounded-[2rem] border border-border/70 bg-[linear-gradient(135deg,rgba(255,163,71,0.14),rgba(255,62,116,0.12))] p-6">
        <p className="text-xs uppercase tracking-[0.26em] text-primary/80">Create</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Share one strong post.</h1>
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-[1.75rem] border border-border/70 bg-card/80 p-5">
          <p className="text-xs uppercase tracking-[0.24em] text-primary/80">Post Upload</p>
          <h2 className="mt-2 font-display text-2xl font-bold">Photos or videos for the feed</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Use this composer for regular feed posts.
          </p>
        </div>
        <Link
          to="/create-reel"
          className="rounded-[1.75rem] border border-border/70 bg-[linear-gradient(135deg,rgba(255,111,60,0.18),rgba(255,40,120,0.16))] p-5 transition-all hover:-translate-y-1 hover:border-primary/60"
        >
          <p className="text-xs uppercase tracking-[0.24em] text-primary/80">Reels Upload</p>
          <h2 className="mt-2 font-display text-2xl font-bold">Vertical videos for Reels</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Upload a video here and it will appear in the Reels feed.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary">
            Open reel uploader <ArrowRight className="h-4 w-4" />
          </div>
        </Link>
      </div>

      <div className="glass-card rounded-xl p-6 space-y-6">
        <div
          onClick={() => fileRef.current?.click()}
          className="flex cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed border-border p-12 transition-colors hover:border-primary/50"
        >
          <div className="flex gap-4">
            <ImagePlus className="h-10 w-10 text-muted-foreground" />
            <Film className="h-10 w-10 text-muted-foreground" />
          </div>
          <p className="text-sm text-muted-foreground">Click to upload one photo or video</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFiles}
            className="hidden"
          />
        </div>

        {preview && file && (
          <div className="relative overflow-hidden rounded-xl">
            <div className="relative aspect-square w-full bg-muted">
              {file.type.startsWith("video") ? (
                <video src={preview} className="h-full w-full object-cover" controls />
              ) : (
                <img src={preview} alt="Selected preview" className="h-full w-full object-cover" />
              )}
            </div>
            <button
              onClick={removeFile}
              className="absolute right-3 top-3 rounded-full bg-background/80 p-1.5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Write a caption..."
          rows={4}
          className="w-full resize-none rounded-lg border border-border bg-muted p-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
        />

        <button
          onClick={handleSubmit}
          disabled={loading || (!file && !caption.trim())}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3 font-semibold text-primary-foreground transition-all hover:opacity-90 disabled:opacity-50 glow-primary"
        >
          <Upload className="h-5 w-5" />
          {loading ? "Posting..." : "Share Post"}
        </button>
      </div>
    </div>
  );
};

export default CreatePost;
