import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2, Music2, RefreshCcw, ShieldAlert, Upload, X } from "lucide-react";
import { apiClient, ensureArray, resolveAssetUrl } from "@/api/client";
import type { Sound } from "@/types";

const MAX_SOUND_SIZE_BYTES = 25 * 1024 * 1024;
const ALLOWED_SOUND_TYPES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/vnd.wave",
  "audio/aac",
  "audio/x-aac",
]);

interface UploadResponse {
  success: true;
  sound: Sound;
}

const formatDuration = (seconds: number) => {
  const safeSeconds = Math.max(0, Math.round(seconds || 0));
  const minutes = Math.floor(safeSeconds / 60);
  const remaining = safeSeconds % 60;
  return `${minutes}:${String(remaining).padStart(2, "0")}`;
};

const AdminMusicUpload: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [adminSecret, setAdminSecret] = useState("");
  const [title, setTitle] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreview, setAudioPreview] = useState("");
  const [sounds, setSounds] = useState<Sound[]>([]);
  const [loadingSounds, setLoadingSounds] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const adminHeaders = useMemo(
    () => (adminSecret.trim() ? { "x-admin-secret": adminSecret.trim() } : undefined),
    [adminSecret]
  );

  const loadSounds = async () => {
    setLoadingSounds(true);
    try {
      const response = await apiClient<Sound[]>("/sounds");
      setSounds(ensureArray<Sound>(response));
    } catch (issue) {
      console.error(issue);
      setError(issue instanceof Error ? issue.message : "Could not load sounds");
    } finally {
      setLoadingSounds(false);
    }
  };

  useEffect(() => {
    loadSounds().catch(() => undefined);
  }, []);

  useEffect(() => {
    return () => {
      if (audioPreview) {
        URL.revokeObjectURL(audioPreview);
      }
    };
  }, [audioPreview]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    setMessage(null);
    setError(null);

    if (!file) {
      setAudioFile(null);
      if (audioPreview) {
        URL.revokeObjectURL(audioPreview);
        setAudioPreview("");
      }
      return;
    }

    if (!ALLOWED_SOUND_TYPES.has(String(file.type || "").toLowerCase())) {
      setError("Only MP3, WAV, and AAC files are supported.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_SOUND_SIZE_BYTES) {
      setError("Choose a sound file under 25MB.");
      event.target.value = "";
      return;
    }

    if (audioPreview) {
      URL.revokeObjectURL(audioPreview);
    }

    setAudioFile(file);
    setAudioPreview(URL.createObjectURL(file));
  };

  const clearSelectedFile = () => {
    setAudioFile(null);
    if (audioPreview) {
      URL.revokeObjectURL(audioPreview);
      setAudioPreview("");
    }
    if (fileRef.current) {
      fileRef.current.value = "";
    }
  };

  const handleUpload = async () => {
    if (!title.trim()) {
      setError("Add a title for the sound.");
      return;
    }

    if (!audioFile) {
      setError("Choose an audio file first.");
      return;
    }

    setUploading(true);
    setMessage(null);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("audio", audioFile);

      const response = await apiClient<UploadResponse>("/admin/sounds", {
        method: "POST",
        headers: adminHeaders,
        body: formData,
      });

      setSounds((prev) => [response.sound, ...prev.filter((entry) => entry.id !== response.sound.id)]);
      setMessage("Sound uploaded and ready for reels.");
      setTitle("");
      clearSelectedFile();
    } catch (issue) {
      console.error(issue);
      setError(issue instanceof Error ? issue.message : "Sound upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="py-8">
      <div className="mb-8 rounded-[2rem] border border-border/70 bg-[linear-gradient(135deg,rgba(255,132,98,0.14),rgba(37,99,235,0.12))] p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-7 w-7 text-primary" />
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-primary/80">Admin music</p>
              <h1 className="mt-1 font-display text-3xl font-bold">Upload sounds for reels</h1>
            </div>
          </div>
          <Link to="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
            <ArrowLeft className="h-4 w-4" />
            Back to admin
          </Link>
        </div>
        <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
          Add a track once and it becomes available in the reel music picker.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <section className="glass-card rounded-2xl border border-border/70 p-6">
          <div className="space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold">Admin secret</span>
              <input
                type="password"
                value={adminSecret}
                onChange={(event) => setAdminSecret(event.target.value)}
                placeholder="Enter your admin secret"
                className="w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold">Sound title</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Enter a sound title"
                className="w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
              />
            </label>

            <div className="rounded-[1.5rem] border border-dashed border-border bg-card/60 p-5">
              <p className="text-sm font-semibold">Audio file</p>
              <p className="mt-1 text-xs text-muted-foreground">Accepted: MP3, WAV, AAC. Max size: 25MB.</p>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                <Upload className="h-4 w-4" />
                {audioFile ? "Change file" : "Choose audio"}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".mp3,.wav,.aac,audio/mpeg,audio/wav,audio/aac"
                onChange={handleFileChange}
                className="hidden"
              />

              {audioFile && (
                <div className="mt-4 rounded-2xl border border-border/70 bg-background/70 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{audioFile.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(audioFile.size / (1024 * 1024)).toFixed(1)} MB
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={clearSelectedFile}
                      className="rounded-full bg-secondary p-2 text-muted-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {audioPreview && <audio controls src={audioPreview} className="mt-4 w-full" />}
                </div>
              )}
            </div>
          </div>

          {(message || error) && (
            <div
              className={`mt-6 rounded-xl px-4 py-3 text-sm ${
                error ? "bg-destructive/10 text-destructive" : "bg-emerald-500/10 text-emerald-600"
              }`}
            >
              {error || message}
            </div>
          )}

          <button
            type="button"
            onClick={handleUpload}
            disabled={uploading}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? "Uploading..." : "Upload sound"}
          </button>
        </section>

        <section className="glass-card rounded-2xl border border-border/70 p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Music2 className="h-5 w-5 text-primary" />
              <div>
                <h2 className="text-lg font-semibold">Sound library</h2>
                <p className="text-sm text-muted-foreground">Recently uploaded tracks available in reels.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setError(null);
                void loadSounds();
              }}
              disabled={loadingSounds}
              className="inline-flex items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              {loadingSounds ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCcw className="h-4 w-4" />}
              Refresh
            </button>
          </div>

          <div className="mt-6 space-y-3">
            {loadingSounds ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : sounds.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
                No data available
              </div>
            ) : (
              sounds.map((sound) => (
                <div key={sound.id} className="rounded-2xl border border-border/70 bg-card/70 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{sound.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDuration(sound.duration)} • {new Date(sound.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                      Ready
                    </span>
                  </div>
                  <audio controls src={resolveAssetUrl(sound.audioUrl)} className="mt-4 w-full" />
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default AdminMusicUpload;
