import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { apiClient } from "@/api/client";
import type { User, AuthResponse } from "@/types";

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (username: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  updateProfile: (data: Partial<User> | FormData) => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem("kz_token"));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      apiClient<User>("/auth/me")
        .then(setUser)
        .catch(() => {
          localStorage.removeItem("kz_token");
          setToken(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiClient<AuthResponse>("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    localStorage.setItem("kz_token", res.token);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const signup = useCallback(async (username: string, email: string, password: string) => {
    const res = await apiClient<AuthResponse>("/auth/signup", {
      method: "POST",
      body: { username, email, password },
    });
    localStorage.setItem("kz_token", res.token);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("kz_token");
    setToken(null);
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (data: Partial<User> | FormData) => {
    const updated = await apiClient<User>("/users/me", {
      method: "PUT",
      body: data,
    });
    setUser(updated);
  }, []);

  const deleteAccount = useCallback(async () => {
    await apiClient<{ ok: true }>("/auth/me", {
      method: "DELETE",
    });
    localStorage.removeItem("kz_token");
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, signup, logout, updateProfile, deleteAccount }}>
      {children}
    </AuthContext.Provider>
  );
};
