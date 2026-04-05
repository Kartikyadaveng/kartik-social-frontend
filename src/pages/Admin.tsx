import React, { useState } from "react";
import { apiClient } from "@/api/client";
import { AlertTriangle, Loader2, ShieldAlert, Trash2 } from "lucide-react";

const Admin: React.FC = () => {
  const [adminSecret, setAdminSecret] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleReset = async () => {
    const confirmed = window.confirm(
      "Are you sure? This will delete ALL user data permanently."
    );

    if (!confirmed) {
      return;
    }

    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const response = await apiClient<{ success: true; message: string }>("/admin/reset", {
        method: "POST",
        body: {
          confirm: "DELETE_ALL_DATA",
          adminSecret: adminSecret.trim() || undefined,
        },
      });
      setMessage(response.message);
      setAdminSecret("");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-8">
      <div className="mb-8 rounded-[2rem] border border-destructive/20 bg-[linear-gradient(135deg,rgba(255,120,120,0.14),rgba(255,180,80,0.1))] p-6">
        <div className="flex items-center gap-3">
          <ShieldAlert className="h-7 w-7 text-destructive" />
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-destructive/80">Admin Only</p>
            <h1 className="mt-1 font-display text-3xl font-bold">Reset All Data</h1>
          </div>
        </div>
        <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
          This action removes all user-generated data, posts, reels, messages, likes, comments, and Cloudinary media.
          The AI assistant is preserved.
        </p>
      </div>

      <div className="glass-card rounded-2xl border border-destructive/20 p-6">
        <div className="flex items-start gap-3 rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            Use this only for controlled reset operations. Backend enforcement still requires an authenticated admin
            role or a valid <code>ADMIN_SECRET</code>.
          </p>
        </div>

        <div className="mt-6 space-y-3">
          <label className="block text-sm font-medium">Admin Secret</label>
          <input
            type="password"
            value={adminSecret}
            onChange={(event) => setAdminSecret(event.target.value)}
            placeholder="Enter ADMIN_SECRET if your account is not role=admin"
            className="w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
          />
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

        <button
          type="button"
          onClick={handleReset}
          disabled={loading}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-destructive px-5 py-3 text-sm font-semibold text-destructive-foreground transition hover:opacity-90 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          Reset All Data
        </button>
      </div>
    </div>
  );
};

export default Admin;
