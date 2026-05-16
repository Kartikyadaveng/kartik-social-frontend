import React, { useState } from "react";
import { Link } from "react-router-dom";
import { apiClient, ensureArray } from "@/api/client";
import { AlertTriangle, Loader2, Music2, RefreshCcw, ShieldAlert, Trash2, Users } from "lucide-react";
import VerifiedBadge from "@/components/VerifiedBadge";

interface AdminUserRow {
  id: string;
  username: string;
  email: string;
  isVerified: boolean;
  createdAt: string;
}

const Admin: React.FC = () => {
  const [adminSecret, setAdminSecret] = useState("");
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [verifyingUserId, setVerifyingUserId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const adminHeaders = adminSecret.trim()
    ? { "x-admin-secret": adminSecret.trim() }
    : undefined;

  const loadUsers = async () => {
    setLoadingUsers(true);
    setMessage(null);
    setError(null);

    try {
      const response = await apiClient<AdminUserRow[]>("/admin/users", {
        headers: adminHeaders,
      });
      const safeUsers = ensureArray<AdminUserRow>(response);
      setUsers(safeUsers);
      setMessage(safeUsers.length === 0 ? "No data available" : null);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Couldn’t load accounts");
      setUsers([]);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleVerifyToggle = async (user: AdminUserRow) => {
    setVerifyingUserId(user.id);
    setMessage(null);
    setError(null);

    try {
      const updated = await apiClient<{ _id: string; isVerified?: boolean }>(`/admin/users/${user.id}/verify`, {
        method: "PUT",
        headers: adminHeaders,
        body: {
          isVerified: !user.isVerified,
        },
      });

      setUsers((prev) =>
        prev.map((entry) =>
          entry.id === user.id
            ? { ...entry, isVerified: Boolean(updated.isVerified) }
            : entry
        )
      );
      setMessage(Boolean(updated.isVerified) ? `${user.username} is now verified.` : `${user.username} is no longer verified.`);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Couldn't update verification");
    } finally {
      setVerifyingUserId(null);
    }
  };

  const handleDeleteUser = async (user: AdminUserRow) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${user.username} permanently?`
    );

    if (!confirmed) {
      return;
    }

    setDeletingUserId(user.id);
    setMessage(null);
    setError(null);

    try {
      const response = await apiClient<{ success: true; message: string }>(`/admin/users/${user.id}`, {
        method: "DELETE",
        headers: adminHeaders,
      });
      setMessage(response.message);
      setUsers((prev) => prev.filter((entry) => entry.id !== user.id));
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Couldn’t delete that account");
    } finally {
      setDeletingUserId(null);
    }
  };

  const handleReset = async () => {
    const confirmed = window.confirm(
      "Are you sure? This will delete ALL user data permanently."
    );

    if (!confirmed) {
      return;
    }

    setResetLoading(true);
    setMessage(null);
    setError(null);

    try {
      const response = await apiClient<{ success: true; message: string }>("/admin/reset", {
        method: "POST",
        headers: adminHeaders,
        body: {
          confirm: "DELETE_ALL_DATA",
        },
      });
      setMessage(response.message);
      setUsers([]);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Reset didn’t go through");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="py-8">
      <div className="mb-8 rounded-[2rem] border border-destructive/20 bg-[linear-gradient(135deg,rgba(255,120,120,0.14),rgba(255,180,80,0.1))] p-6">
        <div className="flex items-center gap-3">
          <ShieldAlert className="h-7 w-7 text-destructive" />
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-destructive/80">Admin only</p>
            <h1 className="mt-1 font-display text-3xl font-bold">Account controls</h1>
          </div>
        </div>
        <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
          Review accounts, remove individual users, or clear the app when needed.
        </p>
        <div className="mt-5">
          <Link
            to="/admin/music"
            className="inline-flex items-center gap-2 rounded-full bg-background/80 px-4 py-2 text-sm font-semibold text-foreground"
          >
            <Music2 className="h-4 w-4" />
            Upload music
          </Link>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="glass-card rounded-2xl border border-border/70 p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-primary" />
              <div>
                <h2 className="text-lg font-semibold">All accounts</h2>
                <p className="text-sm text-muted-foreground">The AI assistant is always protected.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadUsers}
              disabled={loadingUsers}
              className="inline-flex items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              {loadingUsers ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCcw className="h-4 w-4" />}
              Refresh list
            </button>
          </div>

          {message && (
            <div className="mt-6 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600">
              {message}
            </div>
          )}

          {error && (
            <div className="mt-6 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="mt-6 space-y-3">
            {users.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
                Load the list to manage accounts.
              </div>
            ) : (
              users.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card/70 p-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold">{user.username}</p>
                      {user.isVerified && <VerifiedBadge />}
                    </div>
                    <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Joined {new Date(user.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => handleVerifyToggle(user)}
                      disabled={verifyingUserId === user.id}
                      className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
                    >
                      {verifyingUserId === user.id
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : user.isVerified
                          ? "Remove badge"
                          : "Verify"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(user)}
                      disabled={deletingUserId === user.id}
                      className="inline-flex items-center gap-2 rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground transition hover:opacity-90 disabled:opacity-60"
                    >
                      {deletingUserId === user.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <aside className="glass-card rounded-2xl border border-destructive/20 p-6">
          <div className="flex items-start gap-3 rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <p>
              Your secret stays in this page only. Every action is still verified on the server.
            </p>
          </div>

          <div className="mt-6 space-y-3">
            <label className="block text-sm font-medium">Admin secret</label>
            <input
              type="password"
              value={adminSecret}
              onChange={(event) => setAdminSecret(event.target.value)}
              placeholder="Enter your admin secret"
              className="w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
            />
          </div>

          <button
            type="button"
            onClick={handleReset}
            disabled={resetLoading}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-destructive px-5 py-3 text-sm font-semibold text-destructive-foreground transition hover:opacity-90 disabled:opacity-60"
          >
            {resetLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            Reset all data
          </button>
        </aside>
      </div>
    </div>
  );
};

export default Admin;
