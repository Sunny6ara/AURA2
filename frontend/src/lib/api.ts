const rawApiBase = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000")
  .trim()
  .replace(/\/+$/, "");

const API_BASE =
  rawApiBase.startsWith("http://") || rawApiBase.startsWith("https://")
    ? rawApiBase
    : `https://${rawApiBase}`;

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("aura_token");
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem("aura_token", token);
  } else {
    localStorage.removeItem("aura_token");
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has("Content-Type") && options.method && options.method !== "GET") {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        message = typeof errBody.detail === "string" ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return (await res.json()) as T;
  }
  return (await res.blob()) as unknown as T;
}

export { API_BASE };
