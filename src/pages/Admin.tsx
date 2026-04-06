import React, { useState } from "react";
import { apiClient } from "@/api/client";
import { AlertTriangle, Loader2, RefreshCcw, ShieldAlert, Trash2, Users } from "lucide-react";

interface AdminUserRow {
  id: string;
  username: string;
  email: string;
  createdAt: string;
}

const Admin: React.FC = () => {
  const [adminSecret, setAdminSecret] = useState("");
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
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
      setUsers(response);
      setMessage(response.length === 0 ? "No users found." : null);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Failed to load users");
      setUsers([]);
    } finally {
      setLoadingUsers(false);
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
      setError(issue instanceof Error ? issue.message : "Failed to delete user");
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
      setError(issue instanceof Error ? issue.message : "Reset failed");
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
            <p className="text-xs uppercase tracking-[0.24em] text-destructive/80">Admin Only</p>
            <h1 className="mt-1 font-display text-3xl font-bold">User Management</h1>
          </div>
        </div>
        <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
          Authenticate with an admin role or the current <code>ADMIN_SECRET</code>, then review users,
          delete individual accounts, or reset all user-generated data.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="glass-card rounded-2xl border border-border/70 p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-primary" />
              <div>
                <h2 className="text-lg font-semibold">All Users</h2>
                <p className="text-sm text-muted-foreground">AI Assistant is excluded automatically.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadUsers}
              disabled={loadingUsers}
              className="inline-flex items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              {loadingUsers ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCcw className="h-4 w-4" />}
              Refresh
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
                Load users to manage accounts.
              </div>
            ) : (
              users.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card/70 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{user.username}</p>
                    <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Joined {new Date(user.createdAt).toLocaleString()}
                    </p>
                  </div>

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
                    Delete
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        <aside className="glass-card rounded-2xl border border-destructive/20 p-6">
          <div className="flex items-start gap-3 rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <p>
              Secret stays only in component state. Backend still enforces admin role or a valid
              <code> ADMIN_SECRET</code> for every request.
            </p>
          </div>

          <div className="mt-6 space-y-3">
            <label className="block text-sm font-medium">Admin Secret</label>
            <input
              type="password"
              value={adminSecret}
              onChange={(event) => setAdminSecret(event.target.value)}
              placeholder="Enter ADMIN_SECRET"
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
            Reset All Data
          </button>
        </aside>
      </div>
    </div>
  );
};

export default Admin;
