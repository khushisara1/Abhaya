const DEFAULT_PROD_BACKEND_API = "https://abhaya-k1b8.onrender.com/api/v1";
const DEFAULT_DEV_BACKEND_API = "http://127.0.0.1:8000/api/v1";

export function resolveWebSocketBaseUrl(
  configuredBase: string | undefined = process.env.NEXT_PUBLIC_WS_BASE_URL ??
    process.env.NEXT_PUBLIC_API_BASE_URL,
  browserHostname?: string
): string {
  const candidate = (configuredBase ?? "").trim().replace(/\/+$/, "");

  if (candidate.startsWith("ws://") || candidate.startsWith("wss://")) {
    return candidate;
  }
  if (candidate.startsWith("http://") || candidate.startsWith("https://")) {
    return candidate.replace(/^http/i, "ws");
  }

  const host =
    browserHostname ??
    (typeof window !== "undefined" ? window.location.hostname : "");
  const isLocal = host === "localhost" || host === "127.0.0.1";
  const fallbackHttp = isLocal ? DEFAULT_DEV_BACKEND_API : DEFAULT_PROD_BACKEND_API;
  return fallbackHttp.replace(/^http/i, "ws");
}

export function buildSosWebSocketUrl(
  sosId: string,
  accessToken: string,
  configuredBase?: string,
  browserHostname?: string
): string {
  const wsBase = resolveWebSocketBaseUrl(configuredBase, browserHostname);
  return `${wsBase}/ws/sos/${encodeURIComponent(sosId)}?token=${encodeURIComponent(accessToken)}`;
}

export function computeReconnectBackoffMs(attempt: number): number {
  return Math.min(1000 * 2 ** Math.max(0, attempt), 30000);
}
