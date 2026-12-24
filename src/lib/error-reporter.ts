export interface FetchErrorOptions {
  code?: string;
  userMessage?: string;
  developerMessage?: string;
  status?: number | null;
  endpoint?: string | null;
  details?: unknown;
  cause?: unknown;
}

export class RestoQRFetchError extends Error {
  code: string;
  userMessage: string;
  developerMessage: string;
  status: number | null;
  endpoint: string | null;
  details: unknown;
  timestamp: string;

  constructor({
    code = "UNKNOWN_ERROR",
    userMessage = "Something went wrong. Please try again.",
    developerMessage = "An unexpected error occurred.",
    status = null,
    endpoint = null,
    details = null,
    cause = null
  }: FetchErrorOptions) {
    super(developerMessage, cause ? { cause } : undefined);
    this.name = "RestoQRFetchError";
    this.code = code;
    this.userMessage = userMessage;
    this.developerMessage = developerMessage;
    this.status = status;
    this.endpoint = endpoint;
    this.details = details;
    this.timestamp = new Date().toISOString();
  }
}

interface SentryLike {
  captureException?: (err: Error, context?: Record<string, unknown>) => void;
}

export function reportError(error: unknown, context: Record<string, unknown> = {}) {
  const isTyped = error instanceof RestoQRFetchError;
  const errObj = error instanceof Error ? error : null;
  const payload = {
    name: errObj?.name || "Error",
    code: isTyped ? error.code : "UNHANDLED_EXCEPTION",
    developerMessage: isTyped ? error.developerMessage : (errObj?.message || String(error)),
    userMessage: isTyped ? error.userMessage : null,
    status: isTyped ? error.status : null,
    endpoint: isTyped ? error.endpoint : null,
    details: isTyped ? error.details : null,
    context,
    timestamp: isTyped ? error.timestamp : new Date().toISOString(),
    stack: errObj?.stack || null
  };

  if (typeof console !== "undefined") {
    console.groupCollapsed(`[RestoQR Error][${payload.code}] ${payload.developerMessage}`);
    console.error("Diagnostic details:", payload);
    if (errObj && "cause" in errObj && errObj.cause) {
      console.error("Original cause:", errObj.cause);
    }
    console.groupEnd();
  }

  if (typeof window !== "undefined") {
    const sentry = (window as unknown as { Sentry?: SentryLike }).Sentry;
    if (sentry && typeof sentry.captureException === "function") {
      sentry.captureException(errObj || new Error(payload.developerMessage), {
        tags: {
          error_code: payload.code,
          feature: String(context.feature || "unknown")
        },
        extra: payload
      });
    }
  }

  return payload;
}
