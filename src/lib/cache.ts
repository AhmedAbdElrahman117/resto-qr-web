import { STORAGE_KEYS } from "@/lib/constants/storage-keys";
import type { MenuBanner, MenuCategory, MenuUiState, MenuViewMode, RestaurantMenuBundle } from "@/types/domain";

export const DEFAULT_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const PRICES_TTL_MS = 60 * 1000; // 1 minute
export const FEATURED_RESTAURANTS_TTL_MS = 30 * 60 * 1000; // 30 minutes

interface CacheEntry<T> {
  data: T;
  cachedAt: number;
  expiresAt: number;
}

export interface RestaurantCacheEntry {
  cachedAt: number;
  expiresAt: number;
  lastAccessedAt: number;
  details: RestaurantMenuBundle | null;
  categories: MenuCategory[] | null;
  banners: MenuBanner[] | null;
  items: Record<string, CacheEntry<unknown>>;
  offers: Record<string, CacheEntry<unknown>>;
  comments: Record<string, CacheEntry<unknown>>;
  ui: MenuUiState;
}

type RestaurantSection = "items" | "offers" | "comments";

const memoryCache = new Map<string, CacheEntry<unknown>>();
let restaurantsMapMemory: Record<string, RestaurantCacheEntry> | null = null;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function isValidEntry(entry: unknown): entry is { expiresAt: number } {
  return (
    Boolean(entry) &&
    typeof entry === "object" &&
    typeof (entry as { expiresAt?: unknown }).expiresAt === "number" &&
    Date.now() < (entry as { expiresAt: number }).expiresAt
  );
}

function removeFromStorage(fullKey: string): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(fullKey);
  } catch {
    // Ignore storage access errors
  }
}

export const RestoQRCache = {
  DEFAULT_TTL_MS,
  PRICES_TTL_MS,
  FEATURED_RESTAURANTS_TTL_MS,

  get<T>(key: string): T | null {
    const fullKey = `${STORAGE_KEYS.cachePrefix}${key}`;
    const memEntry = memoryCache.get(fullKey);
    if (memEntry) {
      if (isValidEntry(memEntry)) {
        return memEntry.data as T;
      }
      memoryCache.delete(fullKey);
      removeFromStorage(fullKey);
      return null;
    }
    if (!isBrowser()) return null;

    try {
      const raw = window.localStorage.getItem(fullKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CacheEntry<T>;
      if (isValidEntry(parsed)) {
        memoryCache.set(fullKey, parsed);
        return parsed.data;
      }
      window.localStorage.removeItem(fullKey);
      return null;
    } catch {
      removeFromStorage(fullKey);
      return null;
    }
  },

  set<T>(key: string, data: T, ttlMs = DEFAULT_TTL_MS): T {
    const fullKey = `${STORAGE_KEYS.cachePrefix}${key}`;
    const now = Date.now();
    const entry: CacheEntry<T> = { data, cachedAt: now, expiresAt: now + ttlMs };
    memoryCache.set(fullKey, entry);
    if (isBrowser()) {
      try {
        window.localStorage.setItem(fullKey, JSON.stringify(entry));
      } catch {
        // Ignore quota / privacy mode errors
      }
    }
    return data;
  },

  invalidate(key: string): void {
    const fullKey = `${STORAGE_KEYS.cachePrefix}${key}`;
    memoryCache.delete(fullKey);
    removeFromStorage(fullKey);
  },

  invalidatePrefix(prefix: string): void {
    const fullPrefix = `${STORAGE_KEYS.cachePrefix}${prefix}`;
    for (const k of Array.from(memoryCache.keys())) {
      if (k.startsWith(fullPrefix)) {
        memoryCache.delete(k);
      }
    }
    if (!isBrowser()) return;
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(fullPrefix)) {
          window.localStorage.removeItem(k);
        }
      }
    } catch {
      // Ignore
    }
  }
};

function createEmptyRestaurantEntry(ttlMs = DEFAULT_TTL_MS): RestaurantCacheEntry {
  const now = Date.now();
  return {
    cachedAt: now,
    expiresAt: now + ttlMs,
    lastAccessedAt: now,
    details: null,
    categories: null,
    banners: null,
    items: {},
    offers: {},
    comments: {},
    ui: {
      category: "all",
      offersOnly: false,
      sort: "name",
      order: "asc",
      search: "",
      page: 1,
      commentsPage: 1,
      bannerIndex: 0,
      scrollY: 0
    }
  };
}

function loadRestaurantsMap(): Record<string, RestaurantCacheEntry> {
  if (restaurantsMapMemory) {
    return restaurantsMapMemory;
  }
  if (!isBrowser()) {
    restaurantsMapMemory = {};
    return restaurantsMapMemory;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.restaurantsCacheMap);
    const parsed = raw ? JSON.parse(raw) : {};
    restaurantsMapMemory = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    restaurantsMapMemory = {};
  }
  return restaurantsMapMemory!;
}

function persistRestaurantsMap(): void {
  if (!isBrowser()) return;
  const map = loadRestaurantsMap();
  const keys = Object.keys(map);
  if (keys.length === 0) {
    removeFromStorage(STORAGE_KEYS.restaurantsCacheMap);
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEYS.restaurantsCacheMap, JSON.stringify(map));
  } catch {
    const sortedIds = keys.sort(
      (a, b) => (map[a]?.lastAccessedAt || map[a]?.cachedAt || 0) - (map[b]?.lastAccessedAt || map[b]?.cachedAt || 0)
    );
    for (const oldId of sortedIds) {
      delete map[oldId];
      try {
        window.localStorage.setItem(STORAGE_KEYS.restaurantsCacheMap, JSON.stringify(map));
        return;
      } catch {
        // Keep evicting LRU
      }
    }
  }
}

function ensureRestaurantEntry(restaurantId: string): RestaurantCacheEntry {
  const map = loadRestaurantsMap();
  const existing = map[restaurantId];
  if (existing && isValidEntry(existing)) {
    existing.lastAccessedAt = Date.now();
    return existing;
  }
  const created = createEmptyRestaurantEntry();
  map[restaurantId] = created;
  return created;
}

export const RestoQRRestaurantCache = {
  getRestaurant(restaurantId: string): RestaurantCacheEntry | null {
    if (!restaurantId) return null;
    const map = loadRestaurantsMap();
    const entry = map[restaurantId];
    if (!entry) return null;
    if (!isValidEntry(entry)) {
      delete map[restaurantId];
      persistRestaurantsMap();
      return null;
    }
    entry.lastAccessedAt = Date.now();
    return entry;
  },

  patchRestaurant(
    restaurantId: string,
    patch: Partial<Pick<RestaurantCacheEntry, "details" | "categories" | "banners">> & { ui?: Partial<MenuUiState> }
  ): RestaurantCacheEntry | null {
    if (!restaurantId) return null;
    const entry = ensureRestaurantEntry(restaurantId);
    if ("details" in patch) entry.details = patch.details ?? null;
    if ("categories" in patch) entry.categories = patch.categories ?? null;
    if ("banners" in patch) entry.banners = patch.banners ?? null;
    if (patch.ui) entry.ui = { ...entry.ui, ...patch.ui };
    entry.lastAccessedAt = Date.now();
    persistRestaurantsMap();
    return entry;
  },

  getSectionPage<T>(restaurantId: string, section: RestaurantSection, queryKey: string): T | null {
    const entry = this.getRestaurant(restaurantId);
    if (!entry) return null;
    const slot = entry[section]?.[queryKey];
    if (!slot) return null;
    if (!isValidEntry(slot)) {
      delete entry[section][queryKey];
      persistRestaurantsMap();
      return null;
    }
    return (slot.data as T) ?? null;
  },

  setSectionPage<T>(
    restaurantId: string,
    section: RestaurantSection,
    queryKey: string,
    pageData: T,
    ttlMs?: number
  ): T {
    if (!restaurantId || !queryKey) return pageData;
    const entry = ensureRestaurantEntry(restaurantId);
    const now = Date.now();
    const effectiveTtl =
      typeof ttlMs === "number" && ttlMs > 0
        ? ttlMs
        : section === "items" || section === "offers"
          ? PRICES_TTL_MS
          : DEFAULT_TTL_MS;
    entry[section][queryKey] = {
      data: pageData,
      cachedAt: now,
      expiresAt: now + effectiveTtl
    };
    entry.lastAccessedAt = now;
    persistRestaurantsMap();
    return pageData;
  },

  saveUiState(restaurantId: string, uiPatch: Partial<MenuUiState>): MenuUiState | null {
    if (!restaurantId) return null;
    const entry = ensureRestaurantEntry(restaurantId);
    entry.ui = { ...entry.ui, ...uiPatch };
    entry.lastAccessedAt = Date.now();
    persistRestaurantsMap();
    return entry.ui;
  },

  invalidateComments(restaurantId: string): void {
    const entry = this.getRestaurant(restaurantId);
    if (!entry) return;
    entry.comments = {};
    entry.details = null;
    persistRestaurantsMap();
  }
};

export const RestoQRLayoutPrefs = {
  get(): MenuViewMode {
    if (!isBrowser()) return "grid";
    try {
      return window.localStorage.getItem(STORAGE_KEYS.menuLayout) === "list" ? "list" : "grid";
    } catch {
      return "grid";
    }
  },
  set(layout: MenuViewMode): MenuViewMode {
    const normalized: MenuViewMode = layout === "list" ? "list" : "grid";
    if (isBrowser()) {
      try {
        window.localStorage.setItem(STORAGE_KEYS.menuLayout, normalized);
      } catch {
        // Ignore
      }
    }
    return normalized;
  }
};
