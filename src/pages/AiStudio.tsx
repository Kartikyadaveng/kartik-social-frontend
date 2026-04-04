import React, { useState } from "react";
import { apiClient } from "@/api/client";
import { Loader2, Sparkles, Wand2 } from "lucide-react";

interface AiResponse {
  text: string;
  model: string;
}

const AiStudio: React.FC = () => {
  const [chatInput, setChatInput] = useState("");
  const [chatOutput, setChatOutput] = useState("");
  const [captionInput, setCaptionInput] = useState("");
  const [captionOutput, setCaptionOutput] = useState("");
  const [hashtagInput, setHashtagInput] = useState("");
  const [hashtagOutput, setHashtagOutput] = useState("");
  const [loadingChat, setLoadingChat] = useState(false);
  const [loadingCaption, setLoadingCaption] = useState(false);
  const [loadingHashtags, setLoadingHashtags] = useState(false);

  const runAi = async (mode: "chat" | "caption" | "hashtags", input: string) => {
    const response = await apiClient<AiResponse>("/ai/chat", {
      method: "POST",
      body: { mode, input },
    });

    return response.text;
  };

  return (
    <div className="space-y-8 py-8">
      <div className="rounded-[2rem] border border-border/70 bg-[linear-gradient(135deg,rgba(255,181,71,0.2),rgba(255,72,145,0.14))] p-6">
        <p className="text-xs uppercase tracking-[0.26em] text-primary/80">AI Studio</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Gemini chat, captions, and hashtags.</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          Use Gemini on the server to draft captions, generate hashtags, or ask for help inside the app.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-card rounded-2xl p-6">
          <div className="mb-4 flex items-center gap-3">
            <Sparkles className="h-5 w-5 text-primary" />
            <h2 className="font-display text-2xl font-bold">AI Chat</h2>
          </div>
          <textarea
            value={chatInput}
            onChange={(event) => setChatInput(event.target.value)}
            placeholder="Ask Gemini something..."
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
            {chatOutput || "AI responses will appear here."}
          </div>
        </section>

        <section className="glass-card rounded-2xl p-6">
          <div className="mb-4 flex items-center gap-3">
            <Wand2 className="h-5 w-5 text-primary" />
            <h2 className="font-display text-2xl font-bold">Caption Generator</h2>
          </div>
          <textarea
            value={captionInput}
            onChange={(event) => setCaptionInput(event.target.value)}
            placeholder="Describe the post, mood, or audience..."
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
            Generate Captions
          </button>
          <div className="mt-4 min-h-32 rounded-xl bg-secondary/60 p-4 text-sm whitespace-pre-wrap">
            {captionOutput || "Caption options will appear here."}
          </div>
        </section>
      </div>

      <section className="glass-card rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-3">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="font-display text-2xl font-bold">Hashtag Generator</h2>
        </div>
        <textarea
          value={hashtagInput}
          onChange={(event) => setHashtagInput(event.target.value)}
          placeholder="Describe the post topic for hashtag suggestions..."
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
          Generate Hashtags
        </button>
        <div className="mt-4 min-h-24 rounded-xl bg-secondary/60 p-4 text-sm whitespace-pre-wrap">
          {hashtagOutput || "Hashtags will appear here."}
        </div>
      </section>
    </div>
  );
};

export default AiStudio;
