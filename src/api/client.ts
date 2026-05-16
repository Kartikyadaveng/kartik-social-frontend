function normalizeApiOrigin(value?: string): string {
  return String(value || "")
    .trim()
    .replace(/\/api\/?$/, "")
    .replace(/\/+$/, "");
}

const configuredApiUrl = normalizeApiOrigin(
  (import.meta.env.VITE_API_URL as string | undefined)?.trim() ||
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim()
);
const browserOrigin =
  typeof window !== "undefined" ? normalizeApiOrigin(window.location.origin) : "";
const fallbackApiUrl =
  typeof window !== "undefined" && window.location.hostname === "localhost"
    ? "http://localhost:5000"
    : browserOrigin;

export const API = configuredApiUrl || fallbackApiUrl;
export const API_BASE = `${API}/api`;

const API_ORIGIN = API;

export function resolveAssetUrl(url?: string): string {
  if (!url) return "";
  if (url.startsWith("data:")) return url;
  if (/^https?:\/\//i.test(url)) return url;
  const normalizedPath = url.startsWith("/") ? url : `/${url}`;
  return `${API_ORIGIN}${normalizedPath}`;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
  error?: string;
  details?: string | null;
}

export function ensureArray<T = unknown>(data: unknown): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }

  if (data && typeof data === "object" && "data" in (data as Record<string, unknown>)) {
    const nested = (data as { data?: unknown }).data;
    return Array.isArray(nested) ? (nested as T[]) : [];
  }

  return [];
}

export async function apiClient<T = unknown>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const token = localStorage.getItem("kz_token");

  const config: RequestInit = {
    method: options.method || "GET",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  };

  if (options.body instanceof FormData) {
    config.body = options.body;
  } else if (options.body) {
    config.body = JSON.stringify(options.body);
    config.headers = {
      "Content-Type": "application/json",
      ...config.headers,
    };
  }

  const res = await fetch(`${API_BASE}${endpoint}`, config);

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: "Request failed" }));
    throw new Error(error.error || error.message || `HTTP ${res.status}`);
  }

  const payload = await res.json();
  return payload && typeof payload === "object" && "success" in payload && "data" in payload
    ? (payload as ApiEnvelope<T>).data as T
    : payload;
}

export async function apiUpload<T = unknown>(
  endpoint: string,
  formData: FormData
): Promise<T> {
  const token = localStorage.getItem("kz_token");

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: "Upload failed", details: null }));
    const message = [error.error || error.message, error.details].filter(Boolean).join(": ");
    throw new Error(message || `HTTP ${res.status}`);
  }

  const payload = await res.json();
  return payload && typeof payload === "object" && "success" in payload && "data" in payload
    ? (payload as ApiEnvelope<T>).data as T
    : payload;
}
