import React, { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiUpload } from "@/api/client";
import type { Sound } from "@/types";
import SoundLibraryModal from "@/components/SoundLibraryModal";
import { ArrowLeft, Clapperboard, Music2, Upload, X } from "lucide-react";

const MAX_REEL_SIZE_BYTES = 100 * 1024 * 1024;

const CreateReel: React.FC = () => {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [soundPickerOpen, setSoundPickerOpen] = useState(false);
  const [selectedSound, setSelectedSound] = useState<Sound | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] || null;
    if (selected && !selected.type.startsWith("video/")) {
      window.alert("Choose a video for your reel.");
      return;
    }

    if (selected && selected.size > MAX_REEL_SIZE_BYTES) {
      window.alert("Choose a video under 100MB.");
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
      if (selectedSound?.id) {
        formData.append("soundId", selectedSound.id);
      }
      await apiUpload("/reels", formData);
      navigate("/reels");
    } catch (error) {
      console.error("Reel creation failed:", error);
      window.alert(error instanceof Error ? error.message : "Your reel couldn’t be uploaded.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-8">
      <div className="mb-8 rounded-[2rem] border border-border/70 bg-[linear-gradient(140deg,rgba(255,111,60,0.2),rgba(255,34,110,0.16))] p-6">
        <p className="text-xs uppercase tracking-[0.26em] text-primary/80">Reels</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Share a reel that stands out.</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          Add a vertical video and it’ll show up in Reels.
        </p>
      </div>

      <div className="mb-6 flex items-center justify-between rounded-2xl border border-border/70 bg-card/80 p-4">
        <div>
          <p className="text-sm font-semibold">Reels are video-only.</p>
          <p className="text-xs text-muted-foreground">For feed posts and photos, use the regular share screen.</p>
        </div>
        <Link to="/create" className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
          <ArrowLeft className="h-4 w-4" />
          Back to sharing
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="glass-card space-y-6 rounded-2xl p-6">
          <div
            onClick={() => fileRef.current?.click()}
            className="flex min-h-[320px] cursor-pointer flex-col items-center justify-center gap-4 rounded-[1.5rem] border-2 border-dashed border-border bg-black/10 p-8 transition-colors hover:border-primary/60"
          >
            <Clapperboard className="h-12 w-12 text-primary" />
            <p className="text-base font-semibold">Tap to choose your reel</p>
            <p className="text-sm text-muted-foreground">Vertical video works best, especially with a strong opening frame.</p>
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
            placeholder="Write a caption"
            rows={4}
            className="w-full resize-none rounded-xl border border-border bg-muted p-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
          />

          <div className="rounded-[1.4rem] border border-border/70 bg-background/70 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="rounded-full bg-primary/10 p-3 text-primary">
                  <Music2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {selectedSound ? selectedSound.title : "Add music"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {selectedSound ? "This track will play with your reel." : "Pick a sound from your library."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSoundPickerOpen(true)}
                className="rounded-full border border-border bg-background px-4 py-2 text-sm font-semibold"
              >
                {selectedSound ? "Change" : "Select music"}
              </button>
            </div>
          </div>

          <button
            onClick={handleSubmit}
            disabled={loading || !file}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground transition-all hover:opacity-90 disabled:opacity-50 glow-primary"
          >
            <Upload className="h-5 w-5" />
            {loading ? "Uploading..." : "Share reel"}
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
              Your reel preview shows up here.
            </div>
          )}
        </div>
      </div>

      <SoundLibraryModal
        open={soundPickerOpen}
        selectedSound={selectedSound}
        onClose={() => setSoundPickerOpen(false)}
        onSelect={(sound) => {
          setSelectedSound(sound);
          setSoundPickerOpen(false);
        }}
      />
    </div>
  );
};

export default CreateReel;
