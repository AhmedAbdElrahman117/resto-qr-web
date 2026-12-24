let serverTimeOffsetMs = 0;

export function syncServerClock(serverIso: string | null | undefined): void {
  if (typeof serverIso !== "string" || !serverIso) return;
  const parsed = Date.parse(serverIso);
  if (Number.isFinite(parsed)) {
    serverTimeOffsetMs = parsed - Date.now();
  }
}

export function getServerNowMs(): number {
  return Date.now() + serverTimeOffsetMs;
}

export function isTimestampExpired(iso: string | null | undefined, nowMs = getServerNowMs()): boolean {
  if (typeof iso !== "string" || !iso) return false;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) && ts <= nowMs;
}

export function isTimestampFuture(iso: string | null | undefined, nowMs = getServerNowMs()): boolean {
  if (typeof iso !== "string" || !iso) return false;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) && ts > nowMs;
}

interface TimetzParts {
  hours: number;
  minutes: number;
  seconds: number;
  offsetMinutes: number;
}

export function parseTimetzParts(timetzStr: string | null | undefined): TimetzParts | null {
  if (typeof timetzStr !== "string") return null;
  const match = timetzStr
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] ? Number(match[3]) : 0;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
    return null;
  }

  let offsetMinutes = 0;
  const tz = match[4];
  if (tz && tz.toUpperCase() !== "Z") {
    const sign = tz.startsWith("-") ? -1 : 1;
    const digits = tz.slice(1).replace(":", "");
    const tzHours = Number(digits.slice(0, 2));
    const tzMins = digits.length >= 4 ? Number(digits.slice(2, 4)) : 0;
    offsetMinutes = sign * (tzHours * 60 + tzMins);
  }
  return { hours, minutes, seconds, offsetMinutes };
}

export function computeIsRestaurantOpenNow(
  opensAt: string | null | undefined,
  closesAt: string | null | undefined,
  nowMs = getServerNowMs()
): boolean | null {
  const openParts = parseTimetzParts(opensAt);
  const closeParts = parseTimetzParts(closesAt);
  if (!openParts || !closeParts) return null;

  const localNow = new Date(nowMs + openParts.offsetMinutes * 60000);
  const currentSecs =
    localNow.getUTCHours() * 3600 + localNow.getUTCMinutes() * 60 + localNow.getUTCSeconds();
  const openSecs = openParts.hours * 3600 + openParts.minutes * 60 + openParts.seconds;
  const closeSecs = closeParts.hours * 3600 + closeParts.minutes * 60 + closeParts.seconds;

  if (openSecs === closeSecs) return true;
  if (openSecs < closeSecs) {
    return currentSecs >= openSecs && currentSecs < closeSecs;
  }
  return currentSecs >= openSecs || currentSecs < closeSecs;
}

export function getNextRestaurantHoursTransitionMs(
  opensAt: string | null | undefined,
  closesAt: string | null | undefined,
  nowMs = getServerNowMs()
): number {
  const openParts = parseTimetzParts(opensAt);
  const closeParts = parseTimetzParts(closesAt);
  if (!openParts || !closeParts) return Infinity;

  const openSecs = openParts.hours * 3600 + openParts.minutes * 60 + openParts.seconds;
  const closeSecs = closeParts.hours * 3600 + closeParts.minutes * 60 + closeParts.seconds;
  if (openSecs === closeSecs) return Infinity;

  const localNow = new Date(nowMs + openParts.offsetMinutes * 60000);
  const currentSecs =
    localNow.getUTCHours() * 3600 +
    localNow.getUTCMinutes() * 60 +
    localNow.getUTCSeconds() +
    localNow.getUTCMilliseconds() / 1000;

  const secsUntil = (targetSecs: number) => {
    const diff = targetSecs - currentSecs;
    return diff > 0.05 ? diff : diff + 86400;
  };
  const nextDeltaSecs = Math.min(secsUntil(openSecs), secsUntil(closeSecs));
  return nowMs + Math.ceil(nextDeltaSecs * 1000);
}

export function formatRestaurantTime(
  timetzStr: string | null | undefined,
  options: { hour12?: boolean; locale?: string } = {}
): string {
  const parts = parseTimetzParts(timetzStr);
  if (!parts) return "";
  const utcMinutes = parts.hours * 60 + parts.minutes - parts.offsetMinutes;
  const ref = new Date(Date.UTC(2026, 0, 15, 0, 0, 0) + utcMinutes * 60000);
  const locale = options.locale || "en-US";
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      ...(typeof options.hour12 === "boolean" ? { hour12: options.hour12 } : {})
    }).format(ref);
  } catch {
    const hh = String(ref.getHours()).padStart(2, "0");
    const mm = String(ref.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }
}

export function formatRestaurantHours(
  opensAt: string | null | undefined,
  closesAt: string | null | undefined,
  options: { hour12?: boolean; locale?: string } = {}
): string {
  const openLabel = formatRestaurantTime(opensAt, options);
  const closeLabel = formatRestaurantTime(closesAt, options);
  if (!openLabel || !closeLabel) return "";
  return `${openLabel} – ${closeLabel}`;
}
