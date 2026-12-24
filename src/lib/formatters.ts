export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(value: number, currency = "USD"): string {
  const num = Number(value);
  const safe = Number.isFinite(num) ? num : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency
  }).format(safe);
}

export function formatNumber(value: number | string, locale = "en-US", options: Intl.NumberFormatOptions = {}): string {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return String(value ?? "");
  }
  return new Intl.NumberFormat(locale, options).format(num);
}

export function formatRating(value: number | string, locale = "en-US"): string {
  return formatNumber(value, locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
}

export function getUserInitials(name: string): string {
  const cleaned = String(name || "").trim();
  if (!cleaned) {
    return "?";
  }
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0]?.[0] ?? "";
    const second = parts[1]?.[0] ?? "";
    return `${first}${second}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function getItemDiscountPercent(item: {
  price: number;
  oldPrice?: number | null;
  discountPercent?: number | null;
} | null | undefined): number | null {
  if (!item) {
    return null;
  }
  const explicit = Number(item.discountPercent);
  if (Number.isFinite(explicit) && explicit >= 1 && explicit < 100) {
    return Math.round(explicit);
  }
  const price = Number(item.price);
  const oldPrice = Number(item.oldPrice);
  if (Number.isFinite(oldPrice) && Number.isFinite(price) && oldPrice > price && oldPrice > 0) {
    return Math.max(1, Math.min(99, Math.round(((oldPrice - price) / oldPrice) * 100)));
  }
  return null;
}
