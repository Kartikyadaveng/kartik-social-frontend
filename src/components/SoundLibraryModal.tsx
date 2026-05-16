import React, { useEffect, useMemo, useRef, useState } from "react";
import { apiClient, ensureArray } from "@/api/client";
import type { Sound } from "@/types";
import { Loader2, Music2, Pause, Play, X } from "lucide-react";

interface SoundLibraryModalProps {
  open: boolean;
  selectedSound: Sound | null;
  onClose: () => void;
  onSelect: (sound: Sound) => void;
}

const formatDuration = (seconds: number) => {
  const totalSeconds = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
};

const SoundLibraryModal: React.FC<SoundLibraryModalProps> = ({
  open,
  selectedSound,
  onClose,
  onSelect,
}) => {
  const [sounds, setSounds] = useState<Sound[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!open) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setPlayingId(null);
      return;
    }

    setLoading(true);
    setError("");
    apiClient<Sound[]>("/sounds")
      .then((data) => setSounds(ensureArray<Sound>(data)))
      .catch((issue) => {
        setSounds([]);
        setError(issue instanceof Error ? issue.message : "Couldn't load sounds");
      })
      .finally(() => setLoading(false));
  }, [open]);

  const selectedId = useMemo(() => selectedSound?.id || null, [selectedSound]);

  const handlePreview = async (sound: Sound) => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.addEventListener("ended", () => setPlayingId(null));
    }

    if (playingId === sound.id) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }

    audioRef.current.pause();
    audioRef.current.src = sound.audioUrl;
    audioRef.current.currentTime = 0;
    try {
      await audioRef.current.play();
      setPlayingId(sound.id);
    } catch {
      setPlayingId(null);
    }
  };

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-[2rem] bg-card p-6 shadow-[0_30px_120px_rgba(0,0,0,0.35)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="font-display text-2xl font-bold">Music library</p>
            <p className="mt-1 text-sm text-muted-foreground">Pick a track for your reel.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full bg-secondary p-2">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 max-h-[65vh] space-y-3 overflow-y-auto pr-1">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          ) : sounds.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">
              No data available
            </div>
          ) : (
            sounds.map((sound) => {
              const isSelected = selectedId === sound.id;
              const isPlaying = playingId === sound.id;
              return (
                <div
                  key={sound.id}
                  className={`flex items-center justify-between gap-3 rounded-[1.4rem] border px-4 py-3 ${
                    isSelected
                      ? "border-primary/40 bg-primary/10"
                      : "border-border/70 bg-background/70"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="rounded-full bg-secondary p-3 text-primary">
                      <Music2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{sound.title}</p>
                      <p className="text-xs text-muted-foreground">{formatDuration(sound.duration)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePreview(sound)}
                      className="rounded-full border border-border bg-background px-3 py-2 text-sm font-semibold"
                    >
                      {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelect(sound)}
                      className={`rounded-full px-4 py-2 text-sm font-semibold ${
                        isSelected
                          ? "bg-secondary text-secondary-foreground"
                          : "bg-primary text-primary-foreground"
                      }`}
                    >
                      {isSelected ? "Selected" : "Use sound"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default SoundLibraryModal;
