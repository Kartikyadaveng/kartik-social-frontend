const configuredApiUrl =
  (import.meta.env.VITE_API_URL as string | undefined)?.trim() ||
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ||
  "https://kartik-social-api.onrender.com";

export const API = configuredApiUrl.replace(/\/+$/, "");
export const API_BASE = `${API}/api`;

console.log("API BASE URL:", import.meta.env.VITE_API_URL);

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

  return res.json();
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

  return res.json();
}
