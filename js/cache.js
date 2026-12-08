(() => {
  const STORAGE_PREFIX = "restoqr_cache_v1:";
  const RESTAURANTS_MAP_KEY = "restoqr_restaurants_cache_v1";
  const LAYOUT_STORAGE_KEY = "restoqr_menu_layout";
  const DEFAULT_TTL_MS = 10 * 60 * 1000; // 10 minutes (restaurant details, categories, banners, comments)
  const PRICES_TTL_MS = 60 * 1000; // 1 minute (items & offers prices)
  const FEATURED_RESTAURANTS_TTL_MS = 30 * 60 * 1000; // 30 minutes (featured restaurants on Home)
  const memoryCache = new Map();

  function isValidEntry(entry) {
    return (
      entry &&
      typeof entry === "object" &&
      typeof entry.expiresAt === "number" &&
      Date.now() < entry.expiresAt
    );
  }

  function removeFromStorage(fullKey) {
    try {
      window.localStorage.removeItem(fullKey);
    } catch {
      // Ignore storage access errors
    }
  }

  function get(key) {
    const fullKey = `${STORAGE_PREFIX}${key}`;
    const memEntry = memoryCache.get(fullKey);
    if (memEntry) {
      if (isValidEntry(memEntry)) {
        return memEntry.data;
      }
      memoryCache.delete(fullKey);
      removeFromStorage(fullKey);
      return null;
    }

    try {
      const raw = window.localStorage.getItem(fullKey);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw);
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
  }

  function set(key, data, ttlMs = DEFAULT_TTL_MS) {
    const fullKey = `${STORAGE_PREFIX}${key}`;
    const now = Date.now();
    const entry = {
      data,
      cachedAt: now,
      expiresAt: now + ttlMs
    };
    memoryCache.set(fullKey, entry);
    try {
      window.localStorage.setItem(fullKey, JSON.stringify(entry));
    } catch {
      // Ignore storage quota / privacy mode errors; in-memory cache still holds entry
    }
    return data;
  }

  function invalidate(key) {
    const fullKey = `${STORAGE_PREFIX}${key}`;
    memoryCache.delete(fullKey);
    removeFromStorage(fullKey);
  }

  function invalidatePrefix(prefix) {
    const fullPrefix = `${STORAGE_PREFIX}${prefix}`;
    for (const k of Array.from(memoryCache.keys())) {
      if (k.startsWith(fullPrefix)) {
        memoryCache.delete(k);
      }
    }
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(fullPrefix)) {
          window.localStorage.removeItem(k);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }

  function purgeExpired() {
    const now = Date.now();
    for (const [k, entry] of Array.from(memoryCache.entries())) {
      if (!entry || now >= entry.expiresAt) {
        memoryCache.delete(k);
      }
    }
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
        const k = window.localStorage.key(i);
        if (!k || !k.startsWith(STORAGE_PREFIX)) {
          continue;
        }
        try {
          const parsed = JSON.parse(window.localStorage.getItem(k));
          if (!isValidEntry(parsed)) {
            window.localStorage.removeItem(k);
          }
        } catch {
          window.localStorage.removeItem(k);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }

  // =========================================================================
  // Unified Per-Restaurant Cache Map (keyed by restaurantId, 1-hour TTL)
  // Stores: details, categories, banners, items, offers, comments, and ui
  // (scroll, sort, order, category, search, page, bannerIndex) in ONE map.
  // =========================================================================
  let restaurantsMapMemory = null;

  function createEmptyRestaurantEntry(ttlMs = DEFAULT_TTL_MS) {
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

  function loadRestaurantsMap() {
    if (restaurantsMapMemory) {
      return restaurantsMapMemory;
    }
    try {
      const raw = window.localStorage.getItem(RESTAURANTS_MAP_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      restaurantsMapMemory = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      restaurantsMapMemory = {};
    }
    return restaurantsMapMemory;
  }

  function persistRestaurantsMap() {
    const map = loadRestaurantsMap();
    const keys = Object.keys(map);
    if (keys.length === 0) {
      removeFromStorage(RESTAURANTS_MAP_KEY);
      return;
    }
    try {
      window.localStorage.setItem(RESTAURANTS_MAP_KEY, JSON.stringify(map));
    } catch {
      // Evict oldest restaurant entries (LRU) until the map fits within localStorage quota
      const sortedIds = keys.sort(
        (a, b) => (map[a]?.lastAccessedAt || map[a]?.cachedAt || 0) - (map[b]?.lastAccessedAt || map[b]?.cachedAt || 0)
      );
      for (const oldId of sortedIds) {
        delete map[oldId];
        try {
          window.localStorage.setItem(RESTAURANTS_MAP_KEY, JSON.stringify(map));
          return;
        } catch {
          // Keep evicting until it fits
        }
      }
    }
  }

  function purgeExpiredRestaurants() {
    const map = loadRestaurantsMap();
    const now = Date.now();
    let changed = false;
    for (const [id, entry] of Object.entries(map)) {
      if (!entry || typeof entry !== "object" || typeof entry.expiresAt !== "number" || now >= entry.expiresAt) {
        delete map[id];
        changed = true;
      }
    }
    if (changed) {
      persistRestaurantsMap();
    }
  }

  function getRestaurant(restaurantId) {
    if (!restaurantId) {
      return null;
    }
    const map = loadRestaurantsMap();
    const entry = map[restaurantId];
    if (!entry) {
      return null;
    }
    if (!isValidEntry(entry)) {
      delete map[restaurantId];
      persistRestaurantsMap();
      return null;
    }
    entry.lastAccessedAt = Date.now();
    return entry;
  }

  function ensureRestaurantEntry(restaurantId) {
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

  function patchRestaurant(restaurantId, patch) {
    if (!restaurantId || !patch || typeof patch !== "object") {
      return null;
    }
    const entry = ensureRestaurantEntry(restaurantId);
    if ("details" in patch) {
      entry.details = patch.details;
    }
    if ("categories" in patch) {
      entry.categories = patch.categories;
    }
    if ("banners" in patch) {
      entry.banners = patch.banners;
    }
    if (patch.ui && typeof patch.ui === "object") {
      entry.ui = { ...entry.ui, ...patch.ui };
    }
    entry.lastAccessedAt = Date.now();
    persistRestaurantsMap();
    return entry;
  }

  function getSectionTtlMs(section) {
    return section === "items" || section === "offers"
      ? PRICES_TTL_MS
      : DEFAULT_TTL_MS;
  }

  function getSectionPage(restaurantId, section, queryKey) {
    const entry = getRestaurant(restaurantId);
    if (!entry || !entry[section] || typeof entry[section] !== "object") {
      return null;
    }
    const slot = entry[section][queryKey];
    if (!slot || typeof slot !== "object") {
      return null;
    }
    if (!isValidEntry(slot)) {
      delete entry[section][queryKey];
      persistRestaurantsMap();
      return null;
    }
    return slot.data ?? null;
  }

  function setSectionPage(restaurantId, section, queryKey, pageData, ttlMs = null) {
    if (!restaurantId || !section || !queryKey) {
      return pageData;
    }
    const entry = ensureRestaurantEntry(restaurantId);
    if (!entry[section] || typeof entry[section] !== "object") {
      entry[section] = {};
    }
    const now = Date.now();
    const effectiveTtl = typeof ttlMs === "number" && ttlMs > 0 ? ttlMs : getSectionTtlMs(section);
    entry[section][queryKey] = {
      data: pageData,
      cachedAt: now,
      expiresAt: now + effectiveTtl
    };
    entry.lastAccessedAt = now;
    persistRestaurantsMap();
    return pageData;
  }

  function saveUiState(restaurantId, uiPatch) {
    if (!restaurantId || !uiPatch || typeof uiPatch !== "object") {
      return null;
    }
    const entry = ensureRestaurantEntry(restaurantId);
    entry.ui = { ...entry.ui, ...uiPatch };
    entry.lastAccessedAt = Date.now();
    persistRestaurantsMap();
    return entry.ui;
  }

  function invalidateComments(restaurantId) {
    if (!restaurantId) {
      return;
    }
    const entry = getRestaurant(restaurantId);
    if (!entry) {
      return;
    }
    entry.comments = {};
    entry.details = null;
    persistRestaurantsMap();
  }

  function invalidateRestaurant(restaurantId) {
    if (!restaurantId) {
      return;
    }
    const map = loadRestaurantsMap();
    if (restaurantId in map) {
      delete map[restaurantId];
      persistRestaurantsMap();
    }
  }

  // =========================================================================
  // Separate Global Layout Storage (followed across all restaurants)
  // =========================================================================
  function getMenuLayout() {
    try {
      const saved = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
      return saved === "list" ? "list" : "grid";
    } catch {
      return "grid";
    }
  }

  function setMenuLayout(layout) {
    const normalized = layout === "list" ? "list" : "grid";
    try {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors
    }
    return normalized;
  }

  purgeExpired();
  purgeExpiredRestaurants();

  window.RestoQRCache = Object.freeze({
    DEFAULT_TTL_MS,
    PRICES_TTL_MS,
    FEATURED_RESTAURANTS_TTL_MS,
    get,
    set,
    invalidate,
    invalidatePrefix,
    purgeExpired
  });

  window.RestoQRRestaurantCache = Object.freeze({
    STORAGE_KEY: RESTAURANTS_MAP_KEY,
    DEFAULT_TTL_MS,
    PRICES_TTL_MS,
    getRestaurant,
    patchRestaurant,
    getSectionPage,
    setSectionPage,
    saveUiState,
    invalidateComments,
    invalidateRestaurant,
    purgeExpired: purgeExpiredRestaurants
  });

  window.RestoQRLayoutPrefs = Object.freeze({
    STORAGE_KEY: LAYOUT_STORAGE_KEY,
    get: getMenuLayout,
    set: setMenuLayout
  });
})();
