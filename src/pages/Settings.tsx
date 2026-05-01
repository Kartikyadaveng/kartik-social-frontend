import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { apiClient, ensureArray, resolveAssetUrl } from "@/api/client";
import type { ProfileSummary, User } from "@/types";
import VerifiedBadge from "@/components/VerifiedBadge";
import { Loader2, LockKeyhole } from "lucide-react";

const Settings: React.FC = () => {
  const { user, updateProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<User[]>([]);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);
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

    apiClient<User[]>("/users/blocked")
      .then((blocked) => {
        if (!active) return;
        setBlockedUsers(ensureArray<User>(blocked));
      })
      .catch((issue) => {
        if (!active) return;
        const nextError = issue instanceof Error ? issue.message : "Couldn't load blocked users";
        setError((current) => current || nextError);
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

  const handleUnblockUser = async (blockedUser: User) => {
    if (unblockingId) return;

    setUnblockingId(blockedUser._id);
    setError("");
    setMessage("");
    try {
      await apiClient(`/users/block/${blockedUser._id}`, { method: "DELETE" });
      setBlockedUsers((current) => current.filter((entry) => entry._id !== blockedUser._id));
      setMessage(`${blockedUser.displayName} unblocked`);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Couldn't unblock user");
    } finally {
      setUnblockingId(null);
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

        <div className="mt-6 rounded-[1.3rem] border border-border/70 bg-background/70 p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold">Blocked Users</p>
              <p className="mt-1 text-xs text-muted-foreground">
                People you blocked are listed here. You can unblock them anytime.
              </p>
            </div>
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-muted-foreground">
              {blockedUsers.length}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {blockedUsers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                You haven't blocked anyone.
              </div>
            ) : (
              blockedUsers.map((blockedUser) => (
                <div
                  key={blockedUser._id}
                  className="flex items-center justify-between gap-3 rounded-[1.2rem] border border-border/70 bg-card/80 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="h-12 w-12 overflow-hidden rounded-full bg-secondary">
                      {blockedUser.avatar ? (
                        <img
                          src={resolveAssetUrl(blockedUser.avatar)}
                          alt={blockedUser.displayName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-semibold text-primary">
                          {blockedUser.displayName?.[0] || "U"}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold">{blockedUser.displayName}</p>
                        {blockedUser.isVerified && <VerifiedBadge className="h-3.5 w-3.5" />}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">@{blockedUser.username}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUnblockUser(blockedUser)}
                    disabled={unblockingId === blockedUser._id}
                    className="rounded-full border border-border bg-background px-4 py-2 text-sm font-semibold disabled:opacity-50"
                  >
                    {unblockingId === blockedUser._id ? "Unblocking..." : "Unblock"}
                  </button>
                </div>
              ))
            )}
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
