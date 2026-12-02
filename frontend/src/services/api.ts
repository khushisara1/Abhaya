import { parseFastApiValidationErrors } from "../lib/validation";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1";

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(message: string, status: number, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export interface ApiRequestOptions extends RequestInit {
  _retry?: boolean;
}

type RefreshTokenHandler = () => Promise<string | null>;

let refreshTokenHandler: RefreshTokenHandler | null = null;

export function configureAuthRefresh(handler: RefreshTokenHandler | null): void {
  refreshTokenHandler = handler;
}

const NON_RETRYABLE_AUTH_PATHS = [
  "/auth/refresh",
  "/auth/login",
  "/auth/register",
  "/auth/logout",
];

function isNonRetryablePath(path: string): boolean {
  return NON_RETRYABLE_AUTH_PATHS.some((prefix) => path.startsWith(prefix));
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
  accessToken?: string | null
): Promise<T> {
  const { _retry = false, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers);
  if (!headers.has("Content-Type") && fetchOptions.body) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...fetchOptions,
    headers,
    credentials: "include",
  });

  if (
    response.status === 401 &&
    !_retry &&
    !isNonRetryablePath(path) &&
    accessToken &&
    refreshTokenHandler
  ) {
    const newAccessToken = await refreshTokenHandler();
    if (newAccessToken) {
      return apiRequest<T>(path, { ...fetchOptions, _retry: true }, newAccessToken);
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const parsed = parseFastApiValidationErrors(data?.detail);
    throw new ApiError(parsed.message, response.status, parsed.fieldErrors);
  }

  return data as T;
}
