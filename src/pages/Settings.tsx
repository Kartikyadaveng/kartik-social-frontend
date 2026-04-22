import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { apiClient } from "@/api/client";
import type { ProfileSummary } from "@/types";
import { Loader2, LockKeyhole } from "lucide-react";

const Settings: React.FC = () => {
  const { user, updateProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiClient<ProfileSummary>("/users/me")
      .then((profile) => {
        if (!active) return;
        setIsPrivate(Boolean(profile.isPrivate));
      })
      .catch((issue) => {
        if (!active) return;
        setError(issue instanceof Error ? issue.message : "Couldn't load settings");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleTogglePrivate = async (nextValue: boolean) => {
    setIsPrivate(nextValue);
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await updateProfile({ isPrivate: nextValue });
      setMessage(nextValue ? "Private account enabled" : "Private account disabled");
    } catch (issue) {
      setIsPrivate(Boolean(user?.isPrivate));
      setError(issue instanceof Error ? issue.message : "Couldn't update privacy");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 py-6">
      <section className="rounded-[2rem] border border-border/70 bg-card/75 p-6 shadow-[0_20px_80px_rgba(0,0,0,0.12)] backdrop-blur md:p-8">
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-primary/10 p-3 text-primary">
            <LockKeyhole className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold">Privacy Controls</h1>
            <p className="text-sm text-muted-foreground">Manage who can see your account and content.</p>
          </div>
        </div>

        <div className="mt-6 rounded-[1.3rem] border border-border/70 bg-background/70 p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold">Private Account</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Only approved followers can view your posts and reels.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={isPrivate}
                onChange={(event) => handleTogglePrivate(event.target.checked)}
                disabled={saving}
              />
              <span className="h-6 w-11 rounded-full bg-secondary transition peer-checked:bg-primary peer-disabled:opacity-60" />
            </label>
          </div>
        </div>
      </section>

      {(message || error) && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm ${
            error
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-primary/30 bg-primary/10 text-primary"
          }`}
        >
          {error || message}
        </div>
      )}
    </div>
  );
};

export default Settings;
