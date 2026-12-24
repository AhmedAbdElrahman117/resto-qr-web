import { RestoQRFetchError } from "@/lib/error-reporter";
import { computeIsRestaurantOpenNow, isTimestampExpired } from "@/lib/supabase/clock";
import type { MenuBanner, MenuItem, Restaurant, RestaurantComment } from "@/types/domain";

export const FALLBACK_RESTAURANT_IMAGE = "/assets/figma/hero.webp";
export const FALLBACK_DISH_IMAGE = "/assets/figma/menu-spicy-miso-tonkotsu.webp";

export function normalizeAssetUrl(rawUrl: string | null | undefined, fallback: string): string {
  if (typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/")) return trimmed;
  return `/${trimmed}`;
}

export function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (item && item.id && !seen.has(item.id)) {
      seen.add(item.id);
      result.push(item);
    }
  }
  return result;
}

export function computeRatingFromComments(comments: Array<{ rating?: number | null }> | null | undefined): {
  rating: number | null;
  ratingCount: number;
} {
  if (!Array.isArray(comments) || comments.length === 0) {
    return { rating: null, ratingCount: 0 };
  }
  const ratings = comments
    .map((c) => Number(c?.rating))
    .filter((r) => Number.isFinite(r) && r >= 1 && r <= 5);
  if (ratings.length === 0) {
    return { rating: null, ratingCount: 0 };
  }
  const avg = ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
  return {
    rating: Math.round(avg * 10) / 10,
    ratingCount: ratings.length
  };
}

export function mapSupabaseRestaurantRow(row: Record<string, unknown>): Restaurant {
  if (!row || typeof row.id !== "string" || !row.id.trim()) {
    throw new RestoQRFetchError({
      code: "INVALID_ROW",
      developerMessage: `Supabase restaurants row is missing a valid UUID "id": ${JSON.stringify(row)}`,
      details: row
    });
  }

  const name = typeof row.restaurant_name === "string" && row.restaurant_name.trim()
    ? row.restaurant_name.trim()
    : "Restaurant";
  const address = typeof row.restaurant_address === "string" ? row.restaurant_address.trim() : "";
  const description = typeof row.restaurant_description === "string" ? row.restaurant_description.trim() : "";
  const imageUrl = normalizeAssetUrl(row.restaurant_logo_url as string | undefined, FALLBACK_RESTAURANT_IMAGE);
  const rawPhone =
    typeof row.phone === "string" && row.phone.trim()
      ? row.phone.trim()
      : row.users && typeof row.users === "object" && typeof (row.users as Record<string, unknown>).phone === "string"
        ? String((row.users as Record<string, unknown>).phone).trim()
        : "";
  const phoneHref = rawPhone ? `tel:${rawPhone.replace(/[^+\d]/g, "")}` : "#";

  const lat = Number(row.latitude);
  const lng = Number(row.longitude);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
  const directionsQuery = hasCoords ? `${lat},${lng}` : address || name;
  const directionsUrl = directionsQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(directionsQuery)}`
    : "https://www.google.com/maps";

  const fromComments = computeRatingFromComments(row.comments as Array<{ rating?: number | null }> | undefined);
  const directRating = Number(row.average_rating ?? row.rating);
  const directCount = Number(row.rating_count);
  const rating = Number.isFinite(directRating) && directRating > 0 ? Math.round(directRating * 10) / 10 : fromComments.rating;
  const ratingCount = Number.isFinite(directCount) && directCount >= 0 ? directCount : fromComments.ratingCount;

  const opensAt = typeof row.opens_at === "string" && row.opens_at.trim() ? row.opens_at.trim() : null;
  const closesAt = typeof row.closes_at === "string" && row.closes_at.trim() ? row.closes_at.trim() : null;
  const computedOpen = computeIsRestaurantOpenNow(opensAt, closesAt);
  const isOpenNow =
    computedOpen !== null
      ? computedOpen
      : typeof row.is_open_now === "boolean"
        ? row.is_open_now
        : null;

  return {
    id: row.id,
    name,
    category: description || address || "Local Restaurant",
    description,
    address,
    phone: rawPhone,
    phoneHref,
    imageUrl,
    imageAlt: name,
    rating,
    ratingCount,
    menuUrl: typeof row.menu_url === "string" ? row.menu_url : null,
    latitude: hasCoords ? lat : null,
    longitude: hasCoords ? lng : null,
    directionsUrl,
    opensAt,
    closesAt,
    isOpenNow,
    isOpen: isOpenNow,
    isFavorite: Boolean(row.is_favorite),
    createdAt: typeof row.created_at === "string" ? row.created_at : new Date().toISOString()
  };
}

export function mapSupabaseMenuItemRow(
  row: Record<string, unknown>,
  categoryLabelById?: Map<string, string>
): MenuItem {
  if (!row || typeof row.id !== "string" || !row.id.trim()) {
    throw new RestoQRFetchError({
      code: "INVALID_ROW",
      developerMessage: `Supabase menu_items row is missing a valid UUID "id": ${JSON.stringify(row)}`,
      details: row
    });
  }

  const parsedBasePrice = Number.parseFloat(String(row.price ?? "0").replace(/[^0-9.]/g, ""));
  const basePrice = Number.isFinite(parsedBasePrice) && parsedBasePrice >= 0 ? parsedBasePrice : 0;
  const expiresAtRaw = typeof row.expires_at === "string" ? row.expires_at : null;
  const isDiscountExpired = isTimestampExpired(expiresAtRaw);
  const parsedDiscount =
    !isDiscountExpired && row.discount
      ? Number.parseFloat(String(row.discount).replace(/[^0-9.]/g, ""))
      : NaN;
  const parsedDiscountPercent =
    !isDiscountExpired && row.discount_percent
      ? Number.parseFloat(String(row.discount_percent).replace(/[^0-9.]/g, ""))
      : NaN;
  const hasDiscountPrice = Number.isFinite(parsedDiscount) && parsedDiscount > 0 && parsedDiscount < basePrice;
  const hasDiscountPercent =
    Number.isFinite(parsedDiscountPercent) && parsedDiscountPercent > 0 && parsedDiscountPercent < 100;

  let price = basePrice;
  let oldPrice: number | null = null;
  let discountPercent: number | null = null;

  if (hasDiscountPrice) {
    price = parsedDiscount;
    oldPrice = basePrice;
    discountPercent = Math.max(1, Math.min(99, Math.round(((basePrice - parsedDiscount) / basePrice) * 100)));
  } else if (hasDiscountPercent && basePrice > 0) {
    oldPrice = basePrice;
    price = Math.round((basePrice * (1 - parsedDiscountPercent / 100) + Number.EPSILON) * 100) / 100;
    discountPercent = Math.max(1, Math.min(99, Math.round(parsedDiscountPercent)));
  }

  const name = typeof row.name === "string" && row.name.trim() ? row.name.trim() : "Dish";
  const imageUrls = Array.isArray(row.image_urls) ? row.image_urls : [];
  const imageUrl = normalizeAssetUrl(imageUrls[0] as string | undefined, FALLBACK_DISH_IMAGE);
  const ingredients = Array.isArray(row.ingredients)
    ? row.ingredients
        .filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
        .map((entry, idx) => ({ id: `${row.id}-ing-${idx}`, name: entry.trim() }))
    : [];
  const categoryId = typeof row.category_id === "string" ? row.category_id : "all";
  const categoryLabel = categoryLabelById?.get(categoryId) || "Menu";

  return {
    id: row.id,
    name,
    description: typeof row.description === "string" ? row.description : "",
    category: categoryId,
    price,
    oldPrice,
    discountPercent,
    createdAt: typeof row.created_at === "string" ? row.created_at : new Date().toISOString(),
    expiresAt: !isDiscountExpired && expiresAtRaw ? expiresAtRaw : null,
    imageUrl,
    imageAlt: name,
    isOffer: Boolean(hasDiscountPrice || hasDiscountPercent),
    isFavorite: Boolean(row.is_favorite),
    details: {
      categoryLabel,
      prepTimeMinutes: { min: 10, max: 15 },
      calories: 480,
      ingredients
    }
  };
}

export function mapSupabaseOfferRow(row: Record<string, unknown>, offersLabel = "Offers"): MenuItem {
  if (!row || row.id === null || row.id === undefined) {
    throw new RestoQRFetchError({
      code: "INVALID_ROW",
      developerMessage: `Supabase offers row is missing a valid "id": ${JSON.stringify(row)}`,
      details: row
    });
  }

  const parsedOfferPrice = Number.parseFloat(String(row.price ?? "0").replace(/[^0-9.]/g, ""));
  const price = Number.isFinite(parsedOfferPrice) && parsedOfferPrice >= 0 ? parsedOfferPrice : 0;

  const rawOfferItems = Array.isArray(row.offer_items)
    ? row.offer_items
        .map((entry) => (entry && typeof entry === "object" ? (entry as Record<string, unknown>).menu_items : null))
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
    : Array.isArray(row.items)
      ? row.items.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
      : [];

  const linkedTotal = rawOfferItems.reduce((sum, item) => {
    const p = Number.parseFloat(String(item.price ?? "0").replace(/[^0-9.]/g, ""));
    return sum + (Number.isFinite(p) && p > 0 ? p : 0);
  }, 0);

  const oldPrice = linkedTotal > price ? Math.round((linkedTotal + Number.EPSILON) * 100) / 100 : null;
  const discountPercent =
    oldPrice && oldPrice > price
      ? Math.max(1, Math.min(99, Math.round(((oldPrice - price) / oldPrice) * 100)))
      : null;

  const name = typeof row.name === "string" && row.name.trim() ? row.name.trim() : "Special Offer";
  const imageUrl = normalizeAssetUrl(row.image_url as string | undefined, FALLBACK_DISH_IMAGE);
  const ingredients = rawOfferItems
    .filter((item) => typeof item.name === "string" && item.name.trim().length > 0)
    .map((item, idx) => ({ id: `offer-${row.id}-item-${idx}`, name: String(item.name).trim() }));

  return {
    id: `offer-${row.id}`,
    offerId: Number(row.id),
    name,
    description: typeof row.description === "string" ? row.description : "",
    category: "offers",
    price,
    oldPrice,
    discountPercent,
    createdAt: typeof row.created_at === "string" ? row.created_at : new Date().toISOString(),
    startsAt: typeof row.starts_at === "string" ? row.starts_at : null,
    endsAt: typeof row.ends_at === "string" ? row.ends_at : null,
    imageUrl,
    imageAlt: name,
    isOffer: true,
    details: {
      categoryLabel: offersLabel,
      prepTimeMinutes: { min: 12, max: 18 },
      calories: 640,
      ingredients
    }
  };
}

export function mapSupabaseBannerRow(row: Record<string, unknown>): MenuBanner {
  return {
    id: String(row.id),
    imageUrl: normalizeAssetUrl(row.image_url as string | undefined, "/assets/figma/menu-banner-center.webp"),
    imageAlt: "Featured offer banner",
    redirectUrl: typeof row.redirect_url === "string" && row.redirect_url.trim() ? row.redirect_url.trim() : null,
    expiresAt: typeof row.expires_at === "string" ? row.expires_at : null,
    createdAt: typeof row.created_at === "string" ? row.created_at : new Date().toISOString()
  };
}

export function mapSupabaseCommentRow(row: Record<string, unknown>): RestaurantComment {
  if (!row || row.id === null || row.id === undefined) {
    throw new RestoQRFetchError({
      code: "INVALID_ROW",
      developerMessage: `Supabase comments row is missing a valid "id": ${JSON.stringify(row)}`,
      details: row
    });
  }
  const rawRating = row.rating === null || row.rating === undefined ? null : Number(row.rating);
  const rating = Number.isFinite(rawRating) && rawRating! >= 1 && rawRating! <= 5 ? Math.round(rawRating!) : null;
  const userName = typeof row.user_name === "string" && row.user_name.trim() ? row.user_name.trim() : "Anonymous";
  const userPhone = typeof row.user_phone === "string" && row.user_phone.trim() ? row.user_phone.trim() : null;

  return {
    id: String(row.id),
    restaurantId: String(row.restaurant_id || ""),
    userName,
    userPhone,
    rating,
    comment: typeof row.comment === "string" ? row.comment.trim() : "",
    createdAt: typeof row.created_at === "string" ? row.created_at : new Date().toISOString(),
    isOwner: Boolean(row.is_owner)
  };
}
