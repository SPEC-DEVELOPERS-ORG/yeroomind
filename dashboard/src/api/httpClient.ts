import type { ApiError, ApiErrorCode } from "../types";
import { clearStaffSession } from "../utils/authStore";
import type { ResponseGuard } from "./apiSchemas";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const API_BASE_URL = API_URL.replace(/\/+$/, "");

const API_ERROR_CODES = new Set<ApiErrorCode>([
  "REQUEST_FAILED",
  "DOCS_NOT_CONFIRMED",
  "INVALID_APPLICANT",
  "INVALID_TRANSITION",
  "SERVICE_CLOSED",
  "SERVICE_NOT_FOUND",
  "CENTER_NOT_FOUND",
  "TOKEN_NOT_FOUND",
  "TOKEN_NOT_CANCELLABLE",
  "CAP_REACHED",
  "DUPLICATE_TOKEN",
  "FORBIDDEN",
  "UNAUTHORIZED",
  "NETWORK_ERROR",
  "INVALID_RESPONSE",
  "BOOTH_BUSY",
  "BOOTH_IN_USE",
  "BOOTH_NOT_ACTIVE",
  "BOOTH_NOT_FOUND",
  "RECALL_LIMIT",
  "RATE_LIMITED",
]);

function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return typeof value === "string" && API_ERROR_CODES.has(value as ApiErrorCode);
}

function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
): ApiError {
  return { status, code, message };
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  validate: ResponseGuard<T>,
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  const controller = options.signal ? null : new AbortController();
  const timeout = controller
    ? window.setTimeout(() => controller.abort(), 15_000)
    : undefined;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: "include",
      headers,
      signal: options.signal ?? controller?.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      if (controller) {
        throw apiError(
          0,
          "NETWORK_ERROR",
          "The YerooMind server took too long to respond.",
        );
      }
      throw error;
    }
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw apiError(
        0,
        "NETWORK_ERROR",
        "The YerooMind server took too long to respond.",
      );
    }
    throw apiError(0, "NETWORK_ERROR", "Unable to reach the YerooMind server.");
  } finally {
    if (timeout) window.clearTimeout(timeout);
  }

  if (!response.ok) {
    const responseText = await response.text().catch(() => "");
    let payload: { code?: unknown; message?: unknown } | null = null;
    try {
      payload = responseText ? JSON.parse(responseText) : null;
    } catch {
      // Proxies and servers may return plain text or an HTML error page.
    }

    const code = isApiErrorCode(payload?.code)
      ? payload.code
      : response.status === 401
        ? "UNAUTHORIZED"
        : response.status === 403
          ? "FORBIDDEN"
          : response.status === 429
            ? "RATE_LIMITED"
            : "REQUEST_FAILED";
    const message =
      typeof payload?.message === "string" && payload.message.trim()
        ? payload.message
        : "The request could not be completed.";
    const error = apiError(response.status, code, message);
    if (response.status === 401) {
      clearStaffSession();
      window.dispatchEvent(new Event("yeroomind:session-expired"));
    }
    throw error;
  }

  if (response.status === 204) {
    if (!validate(null)) {
      throw apiError(
        response.status,
        "INVALID_RESPONSE",
        "The server returned an empty response when data was expected.",
      );
    }
    return null as T;
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw apiError(
      response.status,
      "INVALID_RESPONSE",
      "The server returned an invalid response.",
    );
  }

  if (!validate(payload)) {
    throw apiError(
      response.status,
      "INVALID_RESPONSE",
      "The server response did not match the expected data format.",
    );
  }

  return payload;
}
