import React, { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiUpload } from "@/api/client";
import { ArrowLeft, Clapperboard, Upload, X } from "lucide-react";

const MAX_REEL_SIZE_BYTES = 100 * 1024 * 1024;

const CreateReel: React.FC = () => {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] || null;
    if (selected && !selected.type.startsWith("video/")) {
      window.alert("Please choose a video file for reels.");
      return;
    }

    if (selected && selected.size > MAX_REEL_SIZE_BYTES) {
      window.alert("Please choose a video smaller than 100MB.");
      event.target.value = "";
      return;
    }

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
    if (!file) return;

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("caption", caption);
      formData.append("video", file);
      await apiUpload("/reels", formData);
      navigate("/reels");
    } catch (error) {
      console.error("Reel creation failed:", error);
      window.alert(error instanceof Error ? error.message : "Reel upload failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-8">
      <div className="mb-8 rounded-[2rem] border border-border/70 bg-[linear-gradient(140deg,rgba(255,111,60,0.2),rgba(255,34,110,0.16))] p-6">
        <p className="text-xs uppercase tracking-[0.26em] text-primary/80">Reels Upload</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Upload a vertical video for Reels.</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          This section is dedicated to video uploads that appear in the Reels feed.
        </p>
      </div>

      <div className="mb-6 flex items-center justify-between rounded-2xl border border-border/70 bg-card/80 p-4">
        <div>
          <p className="text-sm font-semibold">Only video files are accepted here.</p>
          <p className="text-xs text-muted-foreground">Use the regular create page for feed posts with photos.</p>
        </div>
        <Link to="/create" className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
          <ArrowLeft className="h-4 w-4" />
          Back to post upload
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="glass-card space-y-6 rounded-2xl p-6">
          <div
            onClick={() => fileRef.current?.click()}
            className="flex min-h-[320px] cursor-pointer flex-col items-center justify-center gap-4 rounded-[1.5rem] border-2 border-dashed border-border bg-black/10 p-8 transition-colors hover:border-primary/60"
          >
            <Clapperboard className="h-12 w-12 text-primary" />
            <p className="text-base font-semibold">Click to upload a reel video</p>
            <p className="text-sm text-muted-foreground">Best results: vertical video, short caption, strong first frame.</p>
            <input
              ref={fileRef}
              type="file"
              accept="video/*"
              onChange={handleFiles}
              className="hidden"
            />
          </div>

          <textarea
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            placeholder="Write a caption for your reel..."
            rows={4}
            className="w-full resize-none rounded-xl border border-border bg-muted p-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
          />

          <button
            onClick={handleSubmit}
            disabled={loading || !file}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground transition-all hover:opacity-90 disabled:opacity-50 glow-primary"
          >
            <Upload className="h-5 w-5" />
            {loading ? "Uploading Reel..." : "Share Reel"}
          </button>
        </div>

        <div className="glass-card rounded-2xl p-6">
          <p className="mb-4 text-xs uppercase tracking-[0.24em] text-primary/80">Preview</p>
          {preview && file ? (
            <div className="relative mx-auto aspect-[9/16] w-full max-w-[320px] overflow-hidden rounded-[2rem] border border-border bg-black">
              <video src={preview} className="h-full w-full object-cover" controls />
              <button
                onClick={removeFile}
                className="absolute right-3 top-3 rounded-full bg-black/60 p-2 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="mx-auto flex aspect-[9/16] w-full max-w-[320px] items-center justify-center rounded-[2rem] border border-dashed border-border bg-black/20 text-center text-sm text-muted-foreground">
              Reel preview appears here after you pick a video.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CreateReel;
