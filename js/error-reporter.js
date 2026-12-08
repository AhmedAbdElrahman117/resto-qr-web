class RestoQRFetchError extends Error {
  constructor({
    code = "UNKNOWN_ERROR",
    userMessage = "Something went wrong. Please try again.",
    developerMessage = "An unexpected error occurred.",
    status = null,
    endpoint = null,
    details = null,
    cause = null
  }) {
    super(developerMessage);
    this.name = "RestoQRFetchError";
    this.code = code;
    this.userMessage = userMessage;
    this.developerMessage = developerMessage;
    this.status = status;
    this.endpoint = endpoint;
    this.details = details;
    if (cause) {
      this.cause = cause;
    }
    this.timestamp = new Date().toISOString();
  }
}

function reportError(error, context = {}) {
  const isTyped = error instanceof RestoQRFetchError;
  const payload = {
    name: error?.name || "Error",
    code: isTyped ? error.code : "UNHANDLED_EXCEPTION",
    developerMessage: isTyped ? error.developerMessage : (error?.message || String(error)),
    userMessage: isTyped ? error.userMessage : null,
    status: isTyped ? error.status : null,
    endpoint: isTyped ? error.endpoint : null,
    details: isTyped ? error.details : null,
    context,
    timestamp: isTyped ? error.timestamp : new Date().toISOString(),
    stack: error?.stack || null
  };

  console.groupCollapsed(`[RestoQR Error][${payload.code}] ${payload.developerMessage}`);
  console.error("Diagnostic details:", payload);
  if (error?.cause) {
    console.error("Original cause:", error.cause);
  }
  console.groupEnd();

  if (window.Sentry && typeof window.Sentry.captureException === "function") {
    window.Sentry.captureException(error instanceof Error ? error : new Error(payload.developerMessage), {
      tags: {
        error_code: payload.code,
        feature: context.feature || "unknown"
      },
      extra: payload
    });
  }

  return payload;
}

if (typeof window !== "undefined") {
  window.addEventListener("error", (event) => {
    const err = event.error instanceof Error
      ? event.error
      : new RestoQRFetchError({
          code: "UNCAUGHT_RUNTIME_ERROR",
          userMessage: "Something unexpected happened. Please refresh and try again.",
          developerMessage: `${event.message || "Uncaught error"} (${event.filename || "unknown"}:${event.lineno || 0}:${event.colno || 0})`
        });
    reportError(err, {
      feature: "global-window-error",
      route: window.location.hash || "#top"
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    const err = reason instanceof Error
      ? reason
      : new RestoQRFetchError({
          code: "UNHANDLED_PROMISE_REJECTION",
          userMessage: "Something unexpected happened. Please try again.",
          developerMessage: `Unhandled promise rejection: ${typeof reason === "string" ? reason : JSON.stringify(reason)}`
        });
    reportError(err, {
      feature: "global-unhandled-rejection",
      route: window.location.hash || "#top"
    });
  });
}

window.RestoQRErrorReporter = Object.freeze({
  RestoQRFetchError,
  reportError
});
