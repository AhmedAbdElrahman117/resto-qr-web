/**
 * Resilient, production-grade hybrid batched analytics tracker for RestoQR.
 *
 * - Maintains 4 separate per-entity counter maps in localStorage:
 *   item_counts, offer_counts, banner_counts, restaurant_counts
 * - Maintains a discrete event_queue in localStorage using window.EventType
 * - Flushes to public.track_events(p_batch_id, p_events, p_counters)
 *   with navigator.locks concurrency safety, byte-size guard (<50 KB),
 *   conditional keepalive / fetchLater on page hide, offline queuing,
 *   and idempotent batch_id rollback on failure.
 */
(() => {
  const SUPABASE_URL = "https://kmzvxuzparxejoiawtoy.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_gTtn8ZtKaJm3IOxy9fmBaQ_yPYqVfHb";
  const RPC_ENDPOINT = `${SUPABASE_URL}/rest/v1/rpc/track_events`;

  const FLUSH_THRESHOLD = 15;
  const FLUSH_INTERVAL_MS = 15000;
  const MAX_KEEPALIVE_BYTES = 50 * 1024; // 50 KB safety margin under 64 KB browser cap
  const MAX_COUNTER_CLAMP = 50;
  const LOCK_NAME = "analytics_flush";

  const STORAGE_KEYS = Object.freeze({
    itemCounts: "restoqr_analytics_item_counts",
    offerCounts: "restoqr_analytics_offer_counts",
    bannerCounts: "restoqr_analytics_banner_counts",
    restaurantCounts: "restoqr_analytics_restaurant_counts",
    favoriteRestaurantCounts: "restoqr_analytics_favorite_restaurant_counts",
    favoriteItemCounts: "restoqr_analytics_favorite_item_counts",
    eventQueue: "restoqr_analytics_event_queue",
    pendingBatchId: "restoqr_analytics_pending_batch_id",
    sessionId: "restoqr_analytics_session_id"
  });

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  let flushIntervalId = null;
  let initialized = false;
  let inMemoryLockBusy = false;
  let deferredCallbacks = [];
  let prerenderListenerBound = false;

  /**
   * @returns {boolean}
   */
  function isBotOrAutomated() {
    return typeof navigator !== "undefined" && navigator.webdriver === true;
  }

  /**
   * @returns {boolean}
   */
  function isPrerendering() {
    return typeof document !== "undefined" && document.visibilityState === "prerender";
  }

  /**
   * Defers tracking work until the document leaves the prerender state.
   * @param {() => void} fn
   */
  function runWhenVisibleIfPrerendering(fn) {
    if (isBotOrAutomated()) {
      return;
    }
    if (!isPrerendering()) {
      fn();
      return;
    }
    deferredCallbacks.push(fn);
    if (!prerenderListenerBound && typeof document !== "undefined") {
      prerenderListenerBound = true;
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible" && deferredCallbacks.length > 0) {
          const toRun = deferredCallbacks.slice();
          deferredCallbacks = [];
          toRun.forEach((cb) => {
            try {
              cb();
            } catch {
              // Ignore deferred analytics callback errors
            }
          });
        }
      });
    }
  }

  /**
   * @returns {string}
   */
  function generateUuid() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  /**
   * @returns {string}
   */
  function getSessionId() {
    try {
      const existing = window.localStorage.getItem(STORAGE_KEYS.sessionId);
      if (existing && UUID_RE.test(existing)) {
        return existing;
      }
      const next = generateUuid();
      window.localStorage.setItem(STORAGE_KEYS.sessionId, next);
      return next;
    } catch {
      return generateUuid();
    }
  }

  /**
   * @param {string} key
   * @returns {Record<string, number>}
   */
  function readCounterMap(key) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {};
      }
      /** @type {Record<string, number>} */
      const cleaned = {};
      for (const [k, v] of Object.entries(parsed)) {
        const num = Math.floor(Number(v));
        if (k && Number.isFinite(num) && num > 0) {
          cleaned[k] = num;
        }
      }
      return cleaned;
    } catch {
      return {};
    }
  }

  /**
   * @param {string} key
   * @param {Record<string, number>} map
   */
  function writeCounterMap(key, map) {
    try {
      const entries = Object.entries(map).filter(([, v]) => Number.isFinite(v) && v > 0);
      if (entries.length === 0) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, JSON.stringify(Object.fromEntries(entries)));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  /**
   * @returns {Array<Record<string, unknown>>}
   */
  function readEventQueue() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.eventQueue);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /**
   * @param {Array<Record<string, unknown>>} queue
   */
  function writeEventQueue(queue) {
    try {
      if (!queue || queue.length === 0) {
        window.localStorage.removeItem(STORAGE_KEYS.eventQueue);
      } else {
        window.localStorage.setItem(STORAGE_KEYS.eventQueue, JSON.stringify(queue));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  /**
   * @returns {string | null}
   */
  function readPendingBatchId() {
    try {
      const id = window.localStorage.getItem(STORAGE_KEYS.pendingBatchId);
      return id && UUID_RE.test(id) ? id : null;
    } catch {
      return null;
    }
  }

  /**
   * @param {string | null} batchId
   */
  function writePendingBatchId(batchId) {
    try {
      if (!batchId) {
        window.localStorage.removeItem(STORAGE_KEYS.pendingBatchId);
      } else {
        window.localStorage.setItem(STORAGE_KEYS.pendingBatchId, batchId);
      }
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * @param {Record<string, number>} map
   * @returns {number}
   */
  function sumMapValues(map) {
    let total = 0;
    for (const v of Object.values(map)) {
      if (Number.isFinite(v) && v > 0) {
        total += v;
      }
    }
    return total;
  }

  /**
   * Total pending interactions (discrete events + all 4 counter map increments).
   * @returns {number}
   */
  function getTotalPendingCount() {
    return (
      readEventQueue().length +
      sumMapValues(readCounterMap(STORAGE_KEYS.itemCounts)) +
      sumMapValues(readCounterMap(STORAGE_KEYS.offerCounts)) +
      sumMapValues(readCounterMap(STORAGE_KEYS.bannerCounts)) +
      sumMapValues(readCounterMap(STORAGE_KEYS.restaurantCounts)) +
      sumMapValues(readCounterMap(STORAGE_KEYS.favoriteRestaurantCounts)) +
      sumMapValues(readCounterMap(STORAGE_KEYS.favoriteItemCounts))
    );
  }

  /**
   * @param {string} storageKey
   * @param {string} entityId
   */
  function incrementCounter(storageKey, entityId) {
    if (!entityId) {
      return;
    }
    const id = String(entityId).trim();
    if (!id) {
      return;
    }
    const map = readCounterMap(storageKey);
    map[id] = Math.min(MAX_COUNTER_CLAMP, (map[id] || 0) + 1);
    writeCounterMap(storageKey, map);
  }

  /**
   * Decrements an unsynced counter entry by 1 (deleting the key at 0).
   * Does nothing if the entry is not present (e.g. already synced to Supabase).
   * @param {string} storageKey
   * @param {string} entityId
   * @returns {boolean}
   */
  function decrementCounter(storageKey, entityId) {
    if (!entityId) {
      return false;
    }
    const id = String(entityId).trim();
    if (!id) {
      return false;
    }
    const map = readCounterMap(storageKey);
    const current = map[id] || 0;
    if (current <= 0) {
      return false;
    }
    if (current <= 1) {
      delete map[id];
    } else {
      map[id] = current - 1;
    }
    writeCounterMap(storageKey, map);
    return true;
  }

  /**
   * Removes the most recent unsynced event matching `predicate` from the local queue.
   * Returns true only if a pending (not-yet-synced) event was found and removed.
   * @param {(entry: Record<string, unknown>) => boolean} predicate
   * @returns {boolean}
   */
  function cancelLatestPendingEvent(predicate) {
    const queue = readEventQueue();
    for (let i = queue.length - 1; i >= 0; i -= 1) {
      if (predicate(queue[i])) {
        queue.splice(i, 1);
        writeEventQueue(queue);
        return true;
      }
    }
    return false;
  }

  /**
   * @param {string} eventType
   * @returns {string}
   */
  function normalizeEventType(eventType) {
    const valid = window.EventType ? Object.values(window.EventType) : [];
    if (typeof eventType === "string" && valid.includes(eventType)) {
      return eventType;
    }
    return window.EventType ? window.EventType.UNKNOWN : "unknown";
  }

  /**
   * @param {Record<string, number>} target
   * @param {Record<string, number>} addition
   * @returns {Record<string, number>}
   */
  function mergeCounterMaps(target, addition) {
    const merged = { ...target };
    for (const [key, val] of Object.entries(addition || {})) {
      const n = Math.floor(Number(val));
      if (key && Number.isFinite(n) && n > 0) {
        merged[key] = (merged[key] || 0) + n;
      }
    }
    return merged;
  }

  /**
   * @param {string} body
   * @returns {number}
   */
  function getByteSize(body) {
    try {
      return new Blob([body]).size;
    } catch {
      return body.length * 2;
    }
  }

  /**
   * Takes a snapshot of all queued events & counters, respecting the 50 KB cap.
   * Splits oversized payloads into a chunk that fits cleanly under MAX_KEEPALIVE_BYTES
   * while leaving the remainder in localStorage for the next flush.
   */
  function dequeueBatchUnderByteLimit() {
    const allEvents = readEventQueue();
    const itemCounts = readCounterMap(STORAGE_KEYS.itemCounts);
    const offerCounts = readCounterMap(STORAGE_KEYS.offerCounts);
    const bannerCounts = readCounterMap(STORAGE_KEYS.bannerCounts);
    const restaurantCounts = readCounterMap(STORAGE_KEYS.restaurantCounts);
    const favoriteRestaurantCounts = readCounterMap(STORAGE_KEYS.favoriteRestaurantCounts);
    const favoriteItemCounts = readCounterMap(STORAGE_KEYS.favoriteItemCounts);

    const hasCounters =
      Object.keys(itemCounts).length > 0 ||
      Object.keys(offerCounts).length > 0 ||
      Object.keys(bannerCounts).length > 0 ||
      Object.keys(restaurantCounts).length > 0 ||
      Object.keys(favoriteRestaurantCounts).length > 0 ||
      Object.keys(favoriteItemCounts).length > 0;

    if (allEvents.length === 0 && !hasCounters) {
      return null;
    }

    const batchId = readPendingBatchId() || generateUuid();
    const counters = {
      item_counts: itemCounts,
      offer_counts: offerCounts,
      banner_counts: bannerCounts,
      restaurant_counts: restaurantCounts,
      favorite_restaurant_counts: favoriteRestaurantCounts,
      favorite_item_counts: favoriteItemCounts
    };

    // Start with all events and trim if serialized size exceeds 50 KB
    let eventsToSend = allEvents.slice();
    let remainingEvents = [];
    let body = JSON.stringify({
      p_batch_id: batchId,
      p_events: eventsToSend,
      p_counters: counters
    });

    while (getByteSize(body) > MAX_KEEPALIVE_BYTES && eventsToSend.length > 0) {
      const half = Math.floor(eventsToSend.length / 2);
      remainingEvents = eventsToSend.slice(half).concat(remainingEvents);
      eventsToSend = eventsToSend.slice(0, half);
      body = JSON.stringify({
        p_batch_id: batchId,
        p_events: eventsToSend,
        p_counters: counters
      });
    }

    // Optimistically clear flushed state from localStorage
    writeEventQueue(remainingEvents);
    writeCounterMap(STORAGE_KEYS.itemCounts, {});
    writeCounterMap(STORAGE_KEYS.offerCounts, {});
    writeCounterMap(STORAGE_KEYS.bannerCounts, {});
    writeCounterMap(STORAGE_KEYS.restaurantCounts, {});
    writeCounterMap(STORAGE_KEYS.favoriteRestaurantCounts, {});
    writeCounterMap(STORAGE_KEYS.favoriteItemCounts, {});
    writePendingBatchId(null);

    return {
      batchId,
      body,
      events: eventsToSend,
      counters,
      hasMore: remainingEvents.length > 0
    };
  }

  /**
   * Restores a failed batch back into localStorage, preserving the same batch_id for idempotent retry.
   * @param {{ batchId: string, events: Array<Record<string, unknown>>, counters: Record<string, Record<string, number>> }} snapshot
   */
  function rollbackBatch(snapshot) {
    if (!snapshot) {
      return;
    }
    const currentEvents = readEventQueue();
    writeEventQueue(snapshot.events.concat(currentEvents));
    writeCounterMap(
      STORAGE_KEYS.itemCounts,
      mergeCounterMaps(readCounterMap(STORAGE_KEYS.itemCounts), snapshot.counters.item_counts)
    );
    writeCounterMap(
      STORAGE_KEYS.offerCounts,
      mergeCounterMaps(readCounterMap(STORAGE_KEYS.offerCounts), snapshot.counters.offer_counts)
    );
    writeCounterMap(
      STORAGE_KEYS.bannerCounts,
      mergeCounterMaps(readCounterMap(STORAGE_KEYS.bannerCounts), snapshot.counters.banner_counts)
    );
    writeCounterMap(
      STORAGE_KEYS.restaurantCounts,
      mergeCounterMaps(readCounterMap(STORAGE_KEYS.restaurantCounts), snapshot.counters.restaurant_counts)
    );
    writeCounterMap(
      STORAGE_KEYS.favoriteRestaurantCounts,
      mergeCounterMaps(readCounterMap(STORAGE_KEYS.favoriteRestaurantCounts), snapshot.counters.favorite_restaurant_counts)
    );
    writeCounterMap(
      STORAGE_KEYS.favoriteItemCounts,
      mergeCounterMaps(readCounterMap(STORAGE_KEYS.favoriteItemCounts), snapshot.counters.favorite_item_counts)
    );
    writePendingBatchId(snapshot.batchId);
  }

  /**
   * Acquires a cross-tab exclusive lock via navigator.locks (with in-memory fallback).
   * @param {() => Promise<unknown>} task
   */
  async function withFlushLock(task) {
    if (typeof navigator !== "undefined" && navigator.locks && typeof navigator.locks.request === "function") {
      return navigator.locks.request(LOCK_NAME, { ifAvailable: true }, async (lock) => {
        if (!lock) {
          return false;
        }
        return task();
      });
    }
    if (inMemoryLockBusy) {
      return false;
    }
    inMemoryLockBusy = true;
    try {
      return await task();
    } finally {
      inMemoryLockBusy = false;
    }
  }

  /**
   * Flushes queued events and all 4 counter maps to Supabase `public.track_events`.
   * @param {{ reason?: string, useKeepalive?: boolean }} [options]
   */
  async function flush({ reason = "manual", useKeepalive = false } = {}) {
    if (isBotOrAutomated() || isPrerendering()) {
      return false;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return false;
    }

    const isHidden = typeof document !== "undefined" && document.visibilityState === "hidden";
    const shouldKeepalive = Boolean(useKeepalive || isHidden);

    return withFlushLock(async () => {
      const snapshot = dequeueBatchUnderByteLimit();
      if (!snapshot) {
        return true;
      }

      const headers = {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json"
      };

      const byteSize = getByteSize(snapshot.body);

      // Progressive enhancement: use fetchLater on page hide/unload when available and under 50 KB
      if (shouldKeepalive && typeof window.fetchLater === "function" && byteSize <= MAX_KEEPALIVE_BYTES) {
        try {
          window.fetchLater(RPC_ENDPOINT, {
            method: "POST",
            headers,
            body: snapshot.body
          });
          return true;
        } catch {
          // Fall through to standard keepalive fetch
        }
      }

      try {
        const response = await fetch(RPC_ENDPOINT, {
          method: "POST",
          headers,
          body: snapshot.body,
          keepalive: shouldKeepalive && byteSize <= MAX_KEEPALIVE_BYTES
        });

        if (!response.ok) {
          throw new Error(`track_events RPC failed with HTTP ${response.status} (${reason})`);
        }

        // If oversized queue was chunked and tab is still active, flush next chunk
        if (snapshot.hasMore && !shouldKeepalive) {
          window.setTimeout(() => {
            flush({ reason: "chunk-continuation" });
          }, 0);
        }
        return true;
      } catch (error) {
        rollbackBatch(snapshot);
        if (window.RestoQRErrorReporter && typeof window.RestoQRErrorReporter.reportError === "function" && !shouldKeepalive) {
          window.RestoQRErrorReporter.reportError(error, {
            feature: "batched-analytics",
            reason,
            batchId: snapshot.batchId
          });
        }
        return false;
      }
    });
  }

  function maybeFlushOnThreshold() {
    if (getTotalPendingCount() >= FLUSH_THRESHOLD) {
      flush({ reason: "threshold" });
    }
  }

  /**
   * Queues a discrete analytics event in localStorage.
   * @param {{
   *   restaurantId?: string | null,
   *   menuId?: string | null,
   *   eventType: string,
   *   itemId?: string | null,
   *   offerId?: number | string | null,
   *   bannerId?: string | null,
   *   metadata?: Record<string, unknown> | null,
   *   flushImmediately?: boolean
   * }} params
   */
  function trackEvent({
    restaurantId = null,
    menuId = null,
    eventType,
    itemId = null,
    offerId = null,
    bannerId = null,
    metadata = null,
    flushImmediately = false
  }) {
    runWhenVisibleIfPrerendering(() => {
      const entry = {
        restaurant_id: restaurantId && UUID_RE.test(String(restaurantId)) ? String(restaurantId) : null,
        menu_id: menuId && UUID_RE.test(String(menuId)) ? String(menuId) : null,
        session_id: getSessionId(),
        event_type: normalizeEventType(eventType),
        item_id: itemId && UUID_RE.test(String(itemId)) ? String(itemId) : null,
        offer_id: offerId !== null && offerId !== undefined && /^\d+$/.test(String(offerId)) ? Number(offerId) : null,
        banner_id: bannerId && UUID_RE.test(String(bannerId)) ? String(bannerId) : null,
        metadata: metadata && typeof metadata === "object" ? metadata : null,
        created_at: new Date().toISOString()
      };

      const queue = readEventQueue();
      queue.push(entry);
      writeEventQueue(queue);

      if (flushImmediately) {
        flush({ reason: "immediate" });
      } else {
        maybeFlushOnThreshold();
      }
    });
  }

  /**
   * Increments item_counts[itemId] and queues an item-visit or item-add-to-cart event.
   * @param {string} itemId
   * @param {{ restaurantId?: string | null, menuId?: string | null, action?: "details" | "add_to_cart", metadata?: Record<string, unknown> | null, flushImmediately?: boolean }} [options]
   */
  function trackItemInteraction(itemId, { restaurantId = null, menuId = null, action = "details", metadata = null, flushImmediately = false } = {}) {
    if (!itemId || !UUID_RE.test(String(itemId))) {
      return;
    }
    runWhenVisibleIfPrerendering(() => {
      incrementCounter(STORAGE_KEYS.itemCounts, String(itemId));
      const eventType = action === "add_to_cart"
        ? window.EventType.ITEM_ADD_TO_CART
        : window.EventType.ITEM_VISIT;
      trackEvent({
        restaurantId,
        menuId,
        eventType,
        itemId: String(itemId),
        metadata,
        flushImmediately
      });
    });
  }

  /**
   * Increments offer_counts[offerId] and queues an offer-visit or offer-add-to-cart event.
   * @param {number | string} offerId
   * @param {{ restaurantId?: string | null, menuId?: string | null, action?: "details" | "add_to_cart", metadata?: Record<string, unknown> | null, flushImmediately?: boolean }} [options]
   */
  function trackOfferInteraction(offerId, { restaurantId = null, menuId = null, action = "details", metadata = null, flushImmediately = false } = {}) {
    if (offerId === null || offerId === undefined || !/^\d+$/.test(String(offerId))) {
      return;
    }
    runWhenVisibleIfPrerendering(() => {
      incrementCounter(STORAGE_KEYS.offerCounts, String(offerId));
      const eventType = action === "add_to_cart"
        ? window.EventType.OFFER_ADD_TO_CART
        : window.EventType.OFFER_VISIT;
      trackEvent({
        restaurantId,
        menuId,
        eventType,
        offerId: Number(offerId),
        metadata,
        flushImmediately
      });
    });
  }

  /**
   * Increments banner_counts[bannerId] and queues a banner-interaction event.
   * @param {string} bannerId
   * @param {{ restaurantId?: string | null, menuId?: string | null, metadata?: Record<string, unknown> | null, flushImmediately?: boolean }} [options]
   */
  function trackBannerInteraction(bannerId, { restaurantId = null, menuId = null, metadata = null, flushImmediately = false } = {}) {
    if (!bannerId || !UUID_RE.test(String(bannerId))) {
      return;
    }
    runWhenVisibleIfPrerendering(() => {
      incrementCounter(STORAGE_KEYS.bannerCounts, String(bannerId));
      trackEvent({
        restaurantId,
        menuId,
        eventType: window.EventType.BANNER_INTERACTION,
        bannerId: String(bannerId),
        metadata,
        flushImmediately
      });
    });
  }

  /**
   * Increments restaurant_counts[restaurantId] and optionally queues a menu-visit event.
   * @param {string} restaurantId
   * @param {{ menuId?: string | null, emitMenuVisit?: boolean, metadata?: Record<string, unknown> | null, flushImmediately?: boolean }} [options]
   */
  function trackRestaurantInteraction(restaurantId, { menuId = null, emitMenuVisit = true, metadata = null, flushImmediately = false } = {}) {
    if (!restaurantId || !UUID_RE.test(String(restaurantId))) {
      return;
    }
    runWhenVisibleIfPrerendering(() => {
      incrementCounter(STORAGE_KEYS.restaurantCounts, String(restaurantId));
      if (emitMenuVisit) {
        trackEvent({
          restaurantId: String(restaurantId),
          menuId,
          eventType: window.EventType.MENU_VISIT,
          metadata,
          flushImmediately
        });
      } else if (flushImmediately) {
        flush({ reason: "immediate" });
      } else {
        maybeFlushOnThreshold();
      }
    });
  }

  /**
   * Increments favorite_restaurant_counts[restaurantId] and queues an add-restaurant-to-favorite event.
   * @param {string} restaurantId
   * @param {{ menuId?: string | null, metadata?: Record<string, unknown> | null, flushImmediately?: boolean }} [options]
   */
  function trackRestaurantFavorite(restaurantId, { menuId = null, metadata = null, flushImmediately = false } = {}) {
    if (!restaurantId || !UUID_RE.test(String(restaurantId))) {
      return;
    }
    runWhenVisibleIfPrerendering(() => {
      incrementCounter(STORAGE_KEYS.favoriteRestaurantCounts, String(restaurantId));
      trackEvent({
        restaurantId: String(restaurantId),
        menuId,
        eventType: window.EventType.ADD_RESTAURANT_TO_FAVORITE,
        metadata,
        flushImmediately
      });
    });
  }

  /**
   * Increments favorite_item_counts[itemId] and queues an add-to-favorite event for a dish/menu item.
   * @param {string} itemId
   * @param {{ restaurantId?: string | null, menuId?: string | null, metadata?: Record<string, unknown> | null, flushImmediately?: boolean }} [options]
   */
  function trackDishFavorite(itemId, { restaurantId = null, menuId = null, metadata = null, flushImmediately = false } = {}) {
    if (!itemId || !UUID_RE.test(String(itemId))) {
      return;
    }
    runWhenVisibleIfPrerendering(() => {
      incrementCounter(STORAGE_KEYS.favoriteItemCounts, String(itemId));
      trackEvent({
        restaurantId,
        menuId,
        eventType: window.EventType.ADD_TO_FAVORITE,
        itemId: String(itemId),
        metadata,
        flushImmediately
      });
    });
  }

  /**
   * Cancels an unsynced add-restaurant-to-favorite event + counter if it has not flushed yet.
   * @param {string} restaurantId
   * @returns {boolean}
   */
  function cancelRestaurantFavorite(restaurantId) {
    if (!restaurantId || !UUID_RE.test(String(restaurantId))) {
      return false;
    }
    const id = String(restaurantId);
    const removedEvent = cancelLatestPendingEvent(
      (entry) => entry && entry.event_type === window.EventType.ADD_RESTAURANT_TO_FAVORITE && entry.restaurant_id === id
    );
    const decremented = decrementCounter(STORAGE_KEYS.favoriteRestaurantCounts, id);
    return removedEvent || decremented;
  }

  /**
   * Cancels an unsynced add-to-favorite event + counter for a dish if it has not flushed yet.
   * @param {string} itemId
   * @returns {boolean}
   */
  function cancelDishFavorite(itemId) {
    if (!itemId || !UUID_RE.test(String(itemId))) {
      return false;
    }
    const id = String(itemId);
    const removedEvent = cancelLatestPendingEvent(
      (entry) => entry && entry.event_type === window.EventType.ADD_TO_FAVORITE && entry.item_id === id
    );
    const decremented = decrementCounter(STORAGE_KEYS.favoriteItemCounts, id);
    return removedEvent || decremented;
  }

  /**
   * Cancels an unsynced item-add-to-cart event + its item_counts increment if not flushed yet.
   * Only decrements item_counts when a matching unsynced add-to-cart event existed so item-visit counts are preserved.
   * @param {string} itemId
   * @returns {boolean}
   */
  function cancelItemAddToCart(itemId) {
    if (!itemId || !UUID_RE.test(String(itemId))) {
      return false;
    }
    const id = String(itemId);
    const removedEvent = cancelLatestPendingEvent(
      (entry) => entry && entry.event_type === window.EventType.ITEM_ADD_TO_CART && entry.item_id === id
    );
    if (!removedEvent) {
      return false;
    }
    decrementCounter(STORAGE_KEYS.itemCounts, id);
    return true;
  }

  /**
   * Cancels an unsynced offer-add-to-cart event + its offer_counts increment if not flushed yet.
   * Only decrements offer_counts when a matching unsynced add-to-cart event existed so offer-visit counts are preserved.
   * @param {number | string} offerId
   * @returns {boolean}
   */
  function cancelOfferAddToCart(offerId) {
    if (offerId === null || offerId === undefined || !/^\d+$/.test(String(offerId))) {
      return false;
    }
    const numericId = Number(offerId);
    const removedEvent = cancelLatestPendingEvent(
      (entry) => entry && entry.event_type === window.EventType.OFFER_ADD_TO_CART && Number(entry.offer_id) === numericId
    );
    if (!removedEvent) {
      return false;
    }
    decrementCounter(STORAGE_KEYS.offerCounts, String(numericId));
    return true;
  }

  /**
   * Convenience helper for cart removals: routes offer IDs (`offer-<n>`) to cancelOfferAddToCart
   * and menu item UUIDs to cancelItemAddToCart.
   * @param {string | { id?: string, offerId?: number | string | null }} itemOrId
   * @returns {boolean}
   */
  function cancelCartRemoval(itemOrId) {
    if (!itemOrId) {
      return false;
    }
    if (typeof itemOrId === "object") {
      if (itemOrId.offerId !== undefined && itemOrId.offerId !== null) {
        return cancelOfferAddToCart(itemOrId.offerId);
      }
      return cancelCartRemoval(itemOrId.id || "");
    }
    const raw = String(itemOrId).trim();
    const offerMatch = /^offer-(\d+)$/i.exec(raw);
    if (offerMatch) {
      return cancelOfferAddToCart(offerMatch[1]);
    }
    if (UUID_RE.test(raw)) {
      return cancelItemAddToCart(raw);
    }
    return false;
  }

  /**
   * Initializes periodic interval, visibilitychange, pagehide, online recovery, and startup flush.
   */
  function init() {
    if (initialized || isBotOrAutomated()) {
      return;
    }
    initialized = true;

    // 1. Flush any leftover analytics from previous sessions on startup
    runWhenVisibleIfPrerendering(() => {
      if (getTotalPendingCount() > 0) {
        flush({ reason: "startup" });
      }
    });

    // 2. Periodic 15s flush while tab is active
    flushIntervalId = window.setInterval(() => {
      if (document.visibilityState === "visible" && getTotalPendingCount() > 0) {
        flush({ reason: "interval" });
      }
    }, FLUSH_INTERVAL_MS);

    // 3. Flush when tab becomes hidden
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && getTotalPendingCount() > 0) {
        flush({ reason: "visibilitychange", useKeepalive: true });
      }
    });

    // 4. Mobile Safari/Chrome unload fallback (instead of beforeunload)
    window.addEventListener("pagehide", () => {
      if (getTotalPendingCount() > 0) {
        flush({ reason: "pagehide", useKeepalive: true });
      }
    });

    // 5. Sync automatically when connectivity returns
    window.addEventListener("online", () => {
      if (getTotalPendingCount() > 0) {
        flush({ reason: "online" });
      }
    });
  }

  window.RestoQRAnalytics = Object.freeze({
    init,
    flush,
    trackEvent,
    trackItemInteraction,
    trackOfferInteraction,
    trackBannerInteraction,
    trackRestaurantInteraction,
    trackRestaurantFavorite,
    trackDishFavorite,
    cancelRestaurantFavorite,
    cancelDishFavorite,
    cancelItemAddToCart,
    cancelOfferAddToCart,
    cancelCartRemoval,
    getSessionId,
    getTotalPendingCount
  });
})();
