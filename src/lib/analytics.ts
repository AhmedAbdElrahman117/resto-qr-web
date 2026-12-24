import { STORAGE_KEYS } from "@/lib/constants/storage-keys";
import { EventType, type EventTypeValue } from "@/lib/enums";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/client";
import { isUuid } from "@/lib/url-safety";

const RPC_ENDPOINT = `${SUPABASE_URL}/rest/v1/rpc/track_events`;
const FLUSH_THRESHOLD = 15;
const FLUSH_INTERVAL_MS = 15000;
const MAX_KEEPALIVE_BYTES = 50 * 1024;
const MAX_COUNTER_CLAMP = 50;
const LOCK_NAME = "analytics_flush";

interface CounterEntry {
  count: number;
  restaurant_id?: string;
}
type CounterMap = Record<string, CounterEntry>;

interface AnalyticsEvent {
  event_type: EventTypeValue;
  restaurant_id?: string;
  menu_id?: string;
  item_id?: string;
  offer_id?: number;
  banner_id?: string;
  session_id: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

interface AnalyticsContext {
  restaurantId?: string | null;
  menuId?: string | null;
  action?: string;
  metadata?: Record<string, unknown> | null;
}

const KEYS = STORAGE_KEYS.analytics;
let flushIntervalId: ReturnType<typeof setInterval> | null = null;
let initialized = false;
let inMemoryLockBusy = false;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function isBotOrAutomated(): boolean {
  return typeof navigator !== "undefined" && navigator.webdriver === true;
}

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getSessionId(): string {
  if (!isBrowser()) return generateUuid();
  try {
    const existing = window.localStorage.getItem(KEYS.sessionId);
    if (existing && isUuid(existing)) return existing;
    const next = generateUuid();
    window.localStorage.setItem(KEYS.sessionId, next);
    return next;
  } catch {
    return generateUuid();
  }
}

function readCounterMap(key: string): CounterMap {
  if (!isBrowser()) return {};
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as CounterMap) : {};
  } catch {
    return {};
  }
}

function writeCounterMap(key: string, map: CounterMap): void {
  if (!isBrowser()) return;
  try {
    if (Object.keys(map).length === 0) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(map));
    }
  } catch {
    // Ignore storage errors
  }
}

function readEventQueue(): AnalyticsEvent[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(KEYS.eventQueue);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as AnalyticsEvent[]) : [];
  } catch {
    return [];
  }
}

function writeEventQueue(queue: AnalyticsEvent[]): void {
  if (!isBrowser()) return;
  try {
    if (queue.length === 0) {
      window.localStorage.removeItem(KEYS.eventQueue);
    } else {
      window.localStorage.setItem(KEYS.eventQueue, JSON.stringify(queue));
    }
  } catch {
    // Ignore
  }
}

function incrementCounter(key: string, entityId: string, restaurantId?: string | null): void {
  if (!entityId) return;
  const map = readCounterMap(key);
  const existing = map[entityId];
  const nextCount = Math.min(MAX_COUNTER_CLAMP, (existing?.count || 0) + 1);
  map[entityId] = {
    count: nextCount,
    ...(restaurantId && isUuid(restaurantId) ? { restaurant_id: restaurantId } : existing?.restaurant_id ? { restaurant_id: existing.restaurant_id } : {})
  };
  writeCounterMap(key, map);
}

function decrementCounter(key: string, entityId: string): boolean {
  if (!entityId) return false;
  const map = readCounterMap(key);
  const existing = map[entityId];
  if (!existing || existing.count <= 0) return false;
  if (existing.count <= 1) {
    delete map[entityId];
  } else {
    map[entityId] = { ...existing, count: existing.count - 1 };
  }
  writeCounterMap(key, map);
  return true;
}

function cancelLatestPendingEvent(predicate: (ev: AnalyticsEvent) => boolean): boolean {
  const queue = readEventQueue();
  for (let i = queue.length - 1; i >= 0; i -= 1) {
    const ev = queue[i];
    if (ev && predicate(ev)) {
      queue.splice(i, 1);
      writeEventQueue(queue);
      return true;
    }
  }
  return false;
}

function sumMapValues(map: CounterMap): number {
  return Object.values(map).reduce((sum, entry) => sum + (entry?.count || 0), 0);
}

function getTotalPendingCount(): number {
  return (
    readEventQueue().length +
    sumMapValues(readCounterMap(KEYS.itemCounts)) +
    sumMapValues(readCounterMap(KEYS.offerCounts)) +
    sumMapValues(readCounterMap(KEYS.bannerCounts)) +
    sumMapValues(readCounterMap(KEYS.restaurantCounts)) +
    sumMapValues(readCounterMap(KEYS.favoriteRestaurantCounts)) +
    sumMapValues(readCounterMap(KEYS.favoriteItemCounts))
  );
}

function mergeCounterMaps(target: CounterMap, incoming: CounterMap): CounterMap {
  const merged: CounterMap = { ...target };
  for (const [id, entry] of Object.entries(incoming)) {
    const prev = merged[id];
    merged[id] = {
      count: Math.min(MAX_COUNTER_CLAMP, (prev?.count || 0) + (entry?.count || 0)),
      ...(entry.restaurant_id ? { restaurant_id: entry.restaurant_id } : prev?.restaurant_id ? { restaurant_id: prev.restaurant_id } : {})
    };
  }
  return merged;
}

async function withFlushLock(fn: () => Promise<void>): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.locks && typeof navigator.locks.request === "function") {
    await navigator.locks.request(LOCK_NAME, { ifAvailable: true }, async (lock) => {
      if (!lock) return;
      await fn();
    });
    return;
  }
  if (inMemoryLockBusy) return;
  inMemoryLockBusy = true;
  try {
    await fn();
  } finally {
    inMemoryLockBusy = false;
  }
}

export async function flushAnalytics({ keepalive = false }: { keepalive?: boolean } = {}): Promise<void> {
  if (!isBrowser() || isBotOrAutomated()) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;

  await withFlushLock(async () => {
    const events = readEventQueue();
    const itemCounts = readCounterMap(KEYS.itemCounts);
    const offerCounts = readCounterMap(KEYS.offerCounts);
    const bannerCounts = readCounterMap(KEYS.bannerCounts);
    const restaurantCounts = readCounterMap(KEYS.restaurantCounts);
    const favRestCounts = readCounterMap(KEYS.favoriteRestaurantCounts);
    const favItemCounts = readCounterMap(KEYS.favoriteItemCounts);

    const hasData =
      events.length > 0 ||
      Object.keys(itemCounts).length > 0 ||
      Object.keys(offerCounts).length > 0 ||
      Object.keys(bannerCounts).length > 0 ||
      Object.keys(restaurantCounts).length > 0 ||
      Object.keys(favRestCounts).length > 0 ||
      Object.keys(favItemCounts).length > 0;

    if (!hasData) return;

    const batchEvents = events.slice(0, 150);
    const remainingEvents = events.slice(batchEvents.length);

    let batchId = window.localStorage.getItem(KEYS.pendingBatchId);
    if (!batchId || !isUuid(batchId)) {
      batchId = generateUuid();
      window.localStorage.setItem(KEYS.pendingBatchId, batchId);
    }

    const counters = {
      item_counts: itemCounts,
      offer_counts: offerCounts,
      banner_counts: bannerCounts,
      restaurant_counts: restaurantCounts,
      favorite_restaurant_counts: favRestCounts,
      favorite_item_counts: favItemCounts
    };

    const payloadString = JSON.stringify({
      p_batch_id: batchId,
      p_events: batchEvents,
      p_counters: counters
    });

    const byteSize = new Blob([payloadString]).size;
    const useKeepalive = keepalive && byteSize <= MAX_KEEPALIVE_BYTES;

    // Optimistically clear dequeued data before sending; rollback on error
    writeEventQueue(remainingEvents);
    writeCounterMap(KEYS.itemCounts, {});
    writeCounterMap(KEYS.offerCounts, {});
    writeCounterMap(KEYS.bannerCounts, {});
    writeCounterMap(KEYS.restaurantCounts, {});
    writeCounterMap(KEYS.favoriteRestaurantCounts, {});
    writeCounterMap(KEYS.favoriteItemCounts, {});

    try {
      const response = await fetch(RPC_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_PUBLISHABLE_KEY
        },
        body: payloadString,
        keepalive: useKeepalive
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      window.localStorage.removeItem(KEYS.pendingBatchId);
    } catch {
      // Rollback cleanly
      writeEventQueue([...batchEvents, ...readEventQueue()]);
      writeCounterMap(KEYS.itemCounts, mergeCounterMaps(readCounterMap(KEYS.itemCounts), itemCounts));
      writeCounterMap(KEYS.offerCounts, mergeCounterMaps(readCounterMap(KEYS.offerCounts), offerCounts));
      writeCounterMap(KEYS.bannerCounts, mergeCounterMaps(readCounterMap(KEYS.bannerCounts), bannerCounts));
      writeCounterMap(KEYS.restaurantCounts, mergeCounterMaps(readCounterMap(KEYS.restaurantCounts), restaurantCounts));
      writeCounterMap(
        KEYS.favoriteRestaurantCounts,
        mergeCounterMaps(readCounterMap(KEYS.favoriteRestaurantCounts), favRestCounts)
      );
      writeCounterMap(
        KEYS.favoriteItemCounts,
        mergeCounterMaps(readCounterMap(KEYS.favoriteItemCounts), favItemCounts)
      );
    }
  });
}

function maybeFlushOnThreshold(): void {
  if (getTotalPendingCount() >= FLUSH_THRESHOLD) {
    void flushAnalytics();
  }
}

function pushEvent(event: Omit<AnalyticsEvent, "session_id" | "created_at">): void {
  if (!isBrowser() || isBotOrAutomated()) return;
  const queue = readEventQueue();
  queue.push({
    ...event,
    session_id: getSessionId(),
    created_at: new Date().toISOString()
  });
  writeEventQueue(queue);
  maybeFlushOnThreshold();
}

export const RestoQRAnalytics = {
  init(): void {
    if (!isBrowser() || initialized || isBotOrAutomated()) return;
    initialized = true;
    flushIntervalId = setInterval(() => {
      void flushAnalytics();
    }, FLUSH_INTERVAL_MS);

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        void flushAnalytics({ keepalive: true });
      }
    });
    window.addEventListener("pagehide", () => {
      void flushAnalytics({ keepalive: true });
    });
    window.addEventListener("online", () => {
      void flushAnalytics();
    });
  },

  destroy(): void {
    if (flushIntervalId !== null) {
      clearInterval(flushIntervalId);
      flushIntervalId = null;
    }
    initialized = false;
  },

  trackRestaurantInteraction(restaurantId: string, context: AnalyticsContext = {}): void {
    if (!isUuid(restaurantId)) return;
    incrementCounter(KEYS.restaurantCounts, restaurantId, restaurantId);
    pushEvent({
      event_type: EventType.MENU_VISIT,
      restaurant_id: restaurantId,
      ...(context.menuId && isUuid(context.menuId) ? { menu_id: context.menuId } : {}),
      ...(context.metadata ? { metadata: context.metadata } : {})
    });
  },

  trackItemInteraction(itemId: string, context: AnalyticsContext = {}): void {
    if (!isUuid(itemId)) return;
    const isCart = context.action === "add_to_cart";
    if (!isCart) {
      incrementCounter(KEYS.itemCounts, itemId, context.restaurantId);
    }
    pushEvent({
      event_type: isCart ? EventType.ITEM_ADD_TO_CART : EventType.ITEM_VISIT,
      item_id: itemId,
      ...(context.restaurantId && isUuid(context.restaurantId) ? { restaurant_id: context.restaurantId } : {}),
      ...(context.menuId && isUuid(context.menuId) ? { menu_id: context.menuId } : {}),
      ...(context.metadata ? { metadata: context.metadata } : {})
    });
  },

  trackOfferInteraction(offerId: number | string, context: AnalyticsContext = {}): void {
    const numericId = Number(offerId);
    if (!Number.isFinite(numericId)) return;
    const isCart = context.action === "add_to_cart";
    if (!isCart) {
      incrementCounter(KEYS.offerCounts, String(numericId), context.restaurantId);
    }
    pushEvent({
      event_type: isCart ? EventType.OFFER_ADD_TO_CART : EventType.OFFER_VISIT,
      offer_id: numericId,
      ...(context.restaurantId && isUuid(context.restaurantId) ? { restaurant_id: context.restaurantId } : {}),
      ...(context.menuId && isUuid(context.menuId) ? { menu_id: context.menuId } : {}),
      ...(context.metadata ? { metadata: context.metadata } : {})
    });
  },

  trackBannerInteraction(bannerId: string, context: AnalyticsContext = {}): void {
    if (!isUuid(bannerId)) return;
    incrementCounter(KEYS.bannerCounts, bannerId, context.restaurantId);
    pushEvent({
      event_type: EventType.BANNER_INTERACTION,
      banner_id: bannerId,
      ...(context.restaurantId && isUuid(context.restaurantId) ? { restaurant_id: context.restaurantId } : {}),
      ...(context.menuId && isUuid(context.menuId) ? { menu_id: context.menuId } : {}),
      ...(context.metadata ? { metadata: context.metadata } : {})
    });
  },

  trackRestaurantFavorite(restaurantId: string, context: AnalyticsContext = {}): void {
    if (!isUuid(restaurantId)) return;
    incrementCounter(KEYS.favoriteRestaurantCounts, restaurantId, restaurantId);
    pushEvent({
      event_type: EventType.ADD_RESTAURANT_TO_FAVORITE,
      restaurant_id: restaurantId,
      ...(context.menuId && isUuid(context.menuId) ? { menu_id: context.menuId } : {}),
      ...(context.metadata ? { metadata: context.metadata } : {})
    });
  },

  trackDishFavorite(itemId: string, context: AnalyticsContext = {}): void {
    if (!isUuid(itemId)) return;
    incrementCounter(KEYS.favoriteItemCounts, itemId, context.restaurantId);
    pushEvent({
      event_type: EventType.ADD_TO_FAVORITE,
      item_id: itemId,
      ...(context.restaurantId && isUuid(context.restaurantId) ? { restaurant_id: context.restaurantId } : {}),
      ...(context.menuId && isUuid(context.menuId) ? { menu_id: context.menuId } : {}),
      ...(context.metadata ? { metadata: context.metadata } : {})
    });
  },

  cancelRestaurantFavorite(restaurantId: string): boolean {
    if (!isUuid(restaurantId)) return false;
    const dec = decrementCounter(KEYS.favoriteRestaurantCounts, restaurantId);
    const ev = cancelLatestPendingEvent(
      (e) => e.event_type === EventType.ADD_RESTAURANT_TO_FAVORITE && e.restaurant_id === restaurantId
    );
    return dec || ev;
  },

  cancelDishFavorite(itemId: string): boolean {
    if (!isUuid(itemId)) return false;
    const dec = decrementCounter(KEYS.favoriteItemCounts, itemId);
    const ev = cancelLatestPendingEvent(
      (e) => e.event_type === EventType.ADD_TO_FAVORITE && e.item_id === itemId
    );
    return dec || ev;
  },

  cancelItemAddToCart(itemId: string): boolean {
    if (!isUuid(itemId)) return false;
    return cancelLatestPendingEvent(
      (e) => e.event_type === EventType.ITEM_ADD_TO_CART && e.item_id === itemId
    );
  },

  cancelOfferAddToCart(offerId: number | string): boolean {
    const numericId = Number(offerId);
    if (!Number.isFinite(numericId)) return false;
    return cancelLatestPendingEvent(
      (e) => e.event_type === EventType.OFFER_ADD_TO_CART && e.offer_id === numericId
    );
  },

  cancelCartRemoval(itemId: string): boolean {
    if (itemId.startsWith("offer-")) {
      return this.cancelOfferAddToCart(itemId.slice("offer-".length));
    }
    return this.cancelItemAddToCart(itemId);
  }
};
