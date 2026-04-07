import React, { useState } from "react";
import { apiClient } from "@/api/client";
import { Download, ImagePlus, Loader2, Sparkles, Wand2 } from "lucide-react";

interface AiResponse {
  text: string;
  model: string;
}

interface ImageResponse {
  imageUrl: string;
}

const AiStudio: React.FC = () => {
  const [chatInput, setChatInput] = useState("");
  const [chatOutput, setChatOutput] = useState("");
  const [captionInput, setCaptionInput] = useState("");
  const [captionOutput, setCaptionOutput] = useState("");
  const [hashtagInput, setHashtagInput] = useState("");
  const [hashtagOutput, setHashtagOutput] = useState("");
  const [imagePrompt, setImagePrompt] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageError, setImageError] = useState("");
  const [loadingChat, setLoadingChat] = useState(false);
  const [loadingCaption, setLoadingCaption] = useState(false);
  const [loadingHashtags, setLoadingHashtags] = useState(false);
  const [loadingImage, setLoadingImage] = useState(false);

  const runAi = async (mode: "chat" | "caption" | "hashtags", input: string) => {
    const response = await apiClient<AiResponse>("/ai/chat", {
      method: "POST",
      body: { mode, input },
    });

    return response.text;
  };

  const generateImage = async () => {
    if (!imagePrompt.trim()) return;

    setLoadingImage(true);
    setImageError("");
    try {
      const response = await apiClient<ImageResponse>("/ai/generate-image", {
        method: "POST",
        body: { prompt: imagePrompt },
      });
      setImageUrl(response.imageUrl);
    } catch (error) {
      console.error(error);
      setImageError(error instanceof Error ? error.message : "Image generation failed");
    } finally {
      setLoadingImage(false);
    }
  };

  return (
    <div className="space-y-8 py-8">
      <div className="rounded-[2rem] border border-border/70 bg-[linear-gradient(135deg,rgba(255,181,71,0.2),rgba(255,72,145,0.14))] p-6">
        <p className="text-xs uppercase tracking-[0.26em] text-primary/80">AI Studio</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Create faster with AI.</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          Get help with ideas, captions, and hashtags in one place.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-card rounded-2xl p-6">
          <div className="mb-4 flex items-center gap-3">
            <Sparkles className="h-5 w-5 text-primary" />
            <h2 className="font-display text-2xl font-bold">Ask anything</h2>
          </div>
          <textarea
            value={chatInput}
            onChange={(event) => setChatInput(event.target.value)}
            placeholder="Ask for help, ideas, or inspiration"
            rows={5}
            className="w-full resize-none rounded-xl border border-border bg-muted p-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
          />
          <button
            onClick={async () => {
              if (!chatInput.trim()) return;
              setLoadingChat(true);
              try {
                setChatOutput(await runAi("chat", chatInput));
              } finally {
                setLoadingChat(false);
              }
            }}
            disabled={loadingChat || !chatInput.trim()}
            className="mt-4 flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {loadingChat ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Ask AI
          </button>
          <div className="mt-4 min-h-32 rounded-xl bg-secondary/60 p-4 text-sm whitespace-pre-wrap">
            {chatOutput || "Your reply will show up here."}
          </div>
        </section>

        <section className="glass-card rounded-2xl p-6">
          <div className="mb-4 flex items-center gap-3">
            <Wand2 className="h-5 w-5 text-primary" />
            <h2 className="font-display text-2xl font-bold">Caption ideas</h2>
          </div>
          <textarea
            value={captionInput}
            onChange={(event) => setCaptionInput(event.target.value)}
            placeholder="Describe the post, the mood, or who it’s for"
            rows={5}
            className="w-full resize-none rounded-xl border border-border bg-muted p-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
          />
          <button
            onClick={async () => {
              if (!captionInput.trim()) return;
              setLoadingCaption(true);
              try {
                setCaptionOutput(await runAi("caption", captionInput));
              } finally {
                setLoadingCaption(false);
              }
            }}
            disabled={loadingCaption || !captionInput.trim()}
            className="mt-4 flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {loadingCaption ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            Generate captions
          </button>
          <div className="mt-4 min-h-32 rounded-xl bg-secondary/60 p-4 text-sm whitespace-pre-wrap">
            {captionOutput || "Caption ideas will show up here."}
          </div>
        </section>
      </div>

      <section className="glass-card rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-3">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="font-display text-2xl font-bold">Hashtag ideas</h2>
        </div>
        <textarea
          value={hashtagInput}
          onChange={(event) => setHashtagInput(event.target.value)}
          placeholder="Describe your post for hashtag ideas"
          rows={4}
          className="w-full resize-none rounded-xl border border-border bg-muted p-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
        />
        <button
          onClick={async () => {
            if (!hashtagInput.trim()) return;
            setLoadingHashtags(true);
            try {
              setHashtagOutput(await runAi("hashtags", hashtagInput));
            } finally {
              setLoadingHashtags(false);
            }
          }}
          disabled={loadingHashtags || !hashtagInput.trim()}
          className="mt-4 flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {loadingHashtags ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Generate hashtags
        </button>
        <div className="mt-4 min-h-24 rounded-xl bg-secondary/60 p-4 text-sm whitespace-pre-wrap">
          {hashtagOutput || "Hashtags will show up here."}
        </div>
      </section>

      <section className="glass-card rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-3">
          <ImagePlus className="h-5 w-5 text-primary" />
          <h2 className="font-display text-2xl font-bold">AI Image Generator</h2>
        </div>
        <textarea
          value={imagePrompt}
          onChange={(event) => setImagePrompt(event.target.value)}
          placeholder="A futuristic city at sunset"
          rows={4}
          className="w-full resize-none rounded-xl border border-border bg-muted p-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
        />
        <button
          onClick={generateImage}
          disabled={loadingImage || !imagePrompt.trim()}
          className="mt-4 flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {loadingImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          Generate image
        </button>

        {imageError && (
          <div className="mt-4 rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
            {imageError}
          </div>
        )}

        <div className="mt-4 overflow-hidden rounded-[1.5rem] border border-border/70 bg-secondary/40">
          {imageUrl ? (
            <div className="space-y-4 p-4">
              <img src={imageUrl} alt={imagePrompt || "Generated"} className="w-full rounded-[1.25rem] object-cover" />
              <div className="flex flex-wrap gap-3">
                <a
                  href={imageUrl}
                  download="ai-image.png"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground"
                >
                  <Download className="h-4 w-4" />
                  Download image
                </a>
              </div>
            </div>
          ) : (
            <div className="flex min-h-[320px] items-center justify-center p-6 text-center text-sm text-muted-foreground">
              Your generated image will appear here.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default AiStudio;
