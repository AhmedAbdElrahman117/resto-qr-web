const ALLOWED_PROTOCOLS = new Set(["https:", "http:", "mailto:", "tel:"]);

export function getSafeHref(href: string | null | undefined, fallback = "#"): string {
  if (typeof href !== "string") {
    return fallback;
  }
  const trimmed = href.trim();
  if (!trimmed) {
    return fallback;
  }
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(trimmed);
  const isLocalPath = trimmed.startsWith("/") && !trimmed.startsWith("//");
  if (trimmed.startsWith("#") || isLocalPath || !hasScheme) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed, "https://restoqr.local");
    if (ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      return trimmed;
    }
  } catch {
    // Reject malformed URL
  }
  return fallback;
}

export function isExternalHttpUrl(href: string): boolean {
  try {
    const parsed = new URL(href, "https://restoqr.local");
    return (parsed.protocol === "https:" || parsed.protocol === "http:") && !href.startsWith("/") && !href.startsWith("#");
  } catch {
    return false;
  }
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim());
}
