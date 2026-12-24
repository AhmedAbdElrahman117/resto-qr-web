import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { RestoQRFetchError } from "@/lib/error-reporter";

export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://kmzvxuzparxejoiawtoy.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_gTtn8ZtKaJm3IOxy9fmBaQ_yPYqVfHb";

let browserClient: SupabaseClient | null = null;
let activeAccessToken: string | null = null;

export function setActiveAccessToken(token: string | null): void {
  activeAccessToken = token || null;
}

export function getActiveAccessToken(): string | null {
  return activeAccessToken;
}

export function getSupabaseBrowserClient(): SupabaseClient {
  if (!browserClient) {
    browserClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }
  return browserClient;
}

export interface FetchJsonOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal | null;
  userErrorMessage?: string;
  headers?: Record<string, string>;
}

export async function fetchSupabaseJson<T>(
  endpoint: string,
  {
    method = "GET",
    body = null,
    timeoutMs = 10000,
    signal = null,
    userErrorMessage = "Could not load data right now. Please try again.",
    headers = {}
  }: FetchJsonOptions = {}
): Promise<{ data: T; headers: Headers; status: number }> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new RestoQRFetchError({
      code: "NETWORK_OFFLINE",
      userMessage: "You appear to be offline. Please check your connection and try again.",
      developerMessage: `Browser reports navigator.onLine === false before ${method} ${endpoint}`,
      endpoint
    });
  }

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  let didTimeout = false;
  const timerId = controller
    ? setTimeout(() => {
        didTimeout = true;
        controller.abort();
      }, timeoutMs)
    : null;

  const handleExternalAbort = () => {
    if (controller && !controller.signal.aborted) {
      controller.abort();
    }
  };
  if (signal) {
    if (signal.aborted) {
      handleExternalAbort();
    } else {
      signal.addEventListener("abort", handleExternalAbort, { once: true });
    }
  }

  const requestHeaders: Record<string, string> = {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Accept: "application/json",
    ...(activeAccessToken ? { Authorization: `Bearer ${activeAccessToken}` } : {}),
    ...headers
  };
  if (body !== null) {
    requestHeaders["Content-Type"] = "application/json";
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method,
      headers: requestHeaders,
      body: body !== null ? JSON.stringify(body) : undefined,
      signal: controller ? controller.signal : undefined
    });
  } catch (networkError) {
    const err = networkError as Error & { isCancelled?: boolean };
    if (err && err.name === "AbortError") {
      if (!didTimeout && signal && signal.aborted) {
        const cancelError = new Error("Request cancelled") as Error & { isCancelled?: boolean };
        cancelError.name = "AbortError";
        cancelError.isCancelled = true;
        throw cancelError;
      }
      throw new RestoQRFetchError({
        code: "REQUEST_TIMEOUT",
        userMessage: "The request timed out. Please try again.",
        developerMessage: `Supabase ${method} request timed out after ${timeoutMs}ms: ${endpoint}`,
        endpoint,
        cause: networkError
      });
    }
    throw new RestoQRFetchError({
      code: "NETWORK_ERROR",
      userMessage: userErrorMessage,
      developerMessage: `Network error during ${method} ${endpoint}: ${err?.message || String(networkError)}`,
      endpoint,
      cause: networkError
    });
  } finally {
    if (timerId !== null) clearTimeout(timerId);
    if (signal) signal.removeEventListener("abort", handleExternalAbort);
  }

  const rawText = await response.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = rawText;
    }
  }

  if (!response.ok) {
    const serverMsg =
      parsed && typeof parsed === "object"
        ? String((parsed as Record<string, unknown>).message || (parsed as Record<string, unknown>).error || "")
        : "";
    throw new RestoQRFetchError({
      code: `HTTP_${response.status}`,
      userMessage: serverMsg || userErrorMessage,
      developerMessage: `Supabase ${method} ${endpoint} failed with HTTP ${response.status}: ${serverMsg || rawText}`,
      status: response.status,
      endpoint,
      details: parsed
    });
  }

  return { data: parsed as T, headers: response.headers, status: response.status };
}

export async function invokeEdgeFunction<T = Record<string, unknown>>(
  slug: string,
  payload: Record<string, unknown> = {},
  { timeoutMs = 15000 }: { timeoutMs?: number } = {}
): Promise<T> {
  const endpoint = `${SUPABASE_URL}/functions/v1/${encodeURIComponent(slug)}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    apikey: SUPABASE_PUBLISHABLE_KEY,
    ...(activeAccessToken ? { Authorization: `Bearer ${activeAccessToken}` } : {})
  };

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timerId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller ? controller.signal : undefined
    });
  } finally {
    if (timerId !== null) clearTimeout(timerId);
  }

  const rawText = await response.text();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
  } catch {
    parsed = { message: rawText };
  }

  if (!response.ok) {
    const err = new Error(
      String(parsed?.message || parsed?.error || `Edge function ${slug} failed (HTTP ${response.status})`)
    ) as Error & { status?: number; code?: string; endpoint?: string; details?: unknown };
    err.status = response.status;
    err.code = parsed?.code ? String(parsed.code) : `EDGE_${response.status}`;
    err.endpoint = `functions/v1/${slug}`;
    err.details = parsed;
    throw err;
  }

  return parsed as T;
}
