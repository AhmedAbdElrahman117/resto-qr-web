import { getServerNowMs, isTimestampExpired, isTimestampFuture } from "@/lib/supabase/clock";
import type { MenuBanner, MenuItem } from "@/types/domain";

export function pruneExpiredBannerList(banners: MenuBanner[], nowMs = getServerNowMs()): MenuBanner[] {
  if (!Array.isArray(banners)) return [];
  return banners.filter((b) => b && !isTimestampExpired(b.expiresAt, nowMs));
}

export function pruneExpiredOfferList(offers: MenuItem[], nowMs = getServerNowMs()): MenuItem[] {
  if (!Array.isArray(offers)) return [];
  return offers.filter(
    (o) => o && !isTimestampExpired(o.endsAt, nowMs) && !isTimestampFuture(o.startsAt, nowMs)
  );
}

export function pruneExpiredDishList(items: MenuItem[], nowMs = getServerNowMs()): MenuItem[] {
  if (!Array.isArray(items)) return [];
  return items.map((item) => {
    if (!item || !item.expiresAt || !isTimestampExpired(item.expiresAt, nowMs)) {
      return item;
    }
    const revertedPrice = Number.isFinite(item.oldPrice) && (item.oldPrice ?? 0) > 0 ? item.oldPrice! : item.price;
    return {
      ...item,
      price: revertedPrice,
      oldPrice: null,
      discountPercent: null,
      expiresAt: null,
      isOffer: false
    };
  });
}
