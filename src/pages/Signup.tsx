import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiClient } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import { Flame, Loader2 } from "lucide-react";

const Signup: React.FC = () => {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSendOtp = async () => {
    setError("");
    setMessage("");

    if (!email.trim() || !username.trim() || !password.trim()) {
      setError("Enter your email, username, and password first");
      return;
    }

    setSendingOtp(true);
    try {
      const response = await apiClient<{ success: true; message: string }>("/auth/send-otp", {
        method: "POST",
        body: { email },
      });
      setOtpSent(true);
      setOtpVerified(false);
      setOtp("");
      setMessage(response.message || "OTP sent");
    } catch (err: any) {
      setError(err.message || "Couldn't send OTP");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError("");
    setMessage("");

    if (!otp.trim()) {
      setError("Enter the OTP from your email");
      return;
    }

    setVerifyingOtp(true);
    try {
      const response = await apiClient<{ success: true; message: string }>("/auth/verify-otp", {
        method: "POST",
        body: { email, otp },
      });
      setOtpVerified(true);
      setMessage(response.message || "Email verified");
    } catch (err: any) {
      setError(err.message || "OTP verification failed");
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!otpVerified) {
      setError("Verify your email before creating the account");
      return;
    }

    setLoading(true);
    try {
      await signup(username, email, password);
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Couldn't create your account");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <Flame className="mx-auto h-12 w-12 text-primary" />
          <h1 className="mt-4 font-display text-4xl font-bold gradient-text">Spark</h1>
          <p className="mt-2 text-sm text-muted-foreground">Create your space</p>
        </div>

        <form onSubmit={handleSubmit} className="glass-card rounded-xl p-8 space-y-6">
          {error && (
            <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
          )}

          {message && (
            <div className="rounded-lg bg-primary/10 p-3 text-sm text-primary">{message}</div>
          )}

          <div>
            <label className="mb-2 block text-sm font-medium">Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
              placeholder="Choose a username"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
              placeholder="At least 6 characters"
            />
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-secondary/30 p-4">
            <p className="text-sm font-semibold">Step 1: Send OTP</p>
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={sendingOtp}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-secondary py-3 font-semibold text-secondary-foreground transition-all hover:opacity-90 disabled:opacity-50"
            >
              {sendingOtp && <Loader2 className="h-4 w-4 animate-spin" />}
              Send OTP
            </button>
          </div>

          {otpSent && (
            <div className="space-y-3 rounded-lg border border-border bg-secondary/30 p-4">
              <p className="text-sm font-semibold">Step 2: Verify OTP</p>
              <input
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                inputMode="numeric"
                maxLength={6}
                className="w-full rounded-lg border border-border bg-muted px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
                placeholder="Enter 6-digit OTP"
              />
              <button
                type="button"
                onClick={handleVerifyOtp}
                disabled={verifyingOtp || otpVerified}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-secondary py-3 font-semibold text-secondary-foreground transition-all hover:opacity-90 disabled:opacity-50"
              >
                {verifyingOtp && <Loader2 className="h-4 w-4 animate-spin" />}
                {otpVerified ? "Email verified" : "Verify OTP"}
              </button>
            </div>
          )}

          <div className="space-y-3 rounded-lg border border-border bg-primary/5 p-4">
            <p className="text-sm font-semibold">Step 3: Complete signup</p>
            <button
              type="submit"
              disabled={loading || !otpVerified}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3 font-semibold text-primary-foreground transition-all hover:opacity-90 disabled:opacity-50 glow-primary"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Create account
            </button>
          </div>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Already with us?{" "}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;
