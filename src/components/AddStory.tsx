import React, { useCallback, useRef, useState } from "react";
import { apiUpload } from "@/api/client";
import { ImageIcon, Upload, Video, X } from "lucide-react";

interface AddStoryProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const MAX_FILE_SIZE = 50 * 1024 * 1024;

const AddStory: React.FC<AddStoryProps> = ({ isOpen, onClose, onSuccess }) => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback((selectedFile: File) => {
    setError(null);

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("File size must be less than 50MB");
      return;
    }

    const isVideo = selectedFile.type.startsWith("video/");
    const isImage = selectedFile.type.startsWith("image/");

    if (!isVideo && !isImage) {
      setError("Please select an image or video file");
      return;
    }

    setMediaType(isVideo ? "video" : "image");
    setFile(selectedFile);

    const reader = new FileReader();
    reader.onloadend = () => {
      setPreview(reader.result as string);
    };
    reader.readAsDataURL(selectedFile);
  }, []);

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("media", file);
      await apiUpload("/stories", formData);
      onSuccess();
      setFile(null);
      setPreview(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload story");
    } finally {
      setUploading(false);
    }
  };

  const handleClose = () => {
    if (uploading) return;
    setFile(null);
    setPreview(null);
    setError(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
      <div className="relative w-full max-w-md rounded-2xl bg-background p-6 shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Add Story</h2>
          <button
            onClick={handleClose}
            disabled={uploading}
            className="rounded-full p-2 transition-colors hover:bg-secondary disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {preview ? (
          <div className="space-y-4">
            <div className="relative aspect-[9/16] max-h-[60vh] overflow-hidden rounded-lg bg-black">
              {mediaType === "video" ? (
                <video src={preview} className="h-full w-full object-contain" controls />
              ) : (
                <img src={preview} alt="Story preview" className="h-full w-full object-contain" />
              )}
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setFile(null);
                  setPreview(null);
                  setError(null);
                }}
                disabled={uploading}
                className="flex-1 rounded-lg border border-border py-3 transition-colors hover:bg-secondary disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleUpload}
                disabled={uploading}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary py-3 text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Share Story
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const droppedFile = event.dataTransfer.files[0];
              if (droppedFile) {
                handleFileSelect(droppedFile);
              }
            }}
            className="cursor-pointer rounded-lg border-2 border-dashed border-border p-12 text-center transition-colors hover:border-primary/50 hover:bg-secondary/50"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              onChange={(event) => {
                const selectedFile = event.target.files?.[0];
                if (selectedFile) {
                  handleFileSelect(selectedFile);
                }
              }}
              className="hidden"
            />

            <div className="mb-4 flex justify-center gap-4">
              <div className="rounded-full bg-secondary p-3">
                <ImageIcon className="h-6 w-6 text-muted-foreground" />
              </div>
              <div className="rounded-full bg-secondary p-3">
                <Video className="h-6 w-6 text-muted-foreground" />
              </div>
            </div>

            <p className="text-sm font-medium">Drop photo or video here</p>
            <p className="mt-1 text-xs text-muted-foreground">Click to browse (max 50MB)</p>
            {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
          </div>
        )}
      </div>
    </div>
  );
};

export default AddStory;
