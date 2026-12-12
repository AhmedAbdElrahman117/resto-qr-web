(() => {
  const SUPABASE_URL = "https://kmzvxuzparxejoiawtoy.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_gTtn8ZtKaJm3IOxy9fmBaQ_yPYqVfHb";
  const FALLBACK_RESTAURANT_IMAGE = "assets/figma/sora-ramen-bar.webp";
  const FALLBACK_DISH_IMAGE = "assets/figma/menu-spicy-miso-tonkotsu.webp";
  const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  let supabaseAuthClient = null;
  let activeAccessToken = null;
  let serverClockOffsetMs = 0;

  function syncServerClock(serverIso) {
    if (typeof serverIso !== "string" || !serverIso) {
      return;
    }
    const parsed = Date.parse(serverIso);
    if (Number.isFinite(parsed)) {
      serverClockOffsetMs = parsed - Date.now();
    }
  }

  function getServerNowMs() {
    return Date.now() + serverClockOffsetMs;
  }

  function isTimestampExpired(iso, nowMs = getServerNowMs()) {
    if (!iso) {
      return false;
    }
    const parsed = Date.parse(iso);
    return Number.isFinite(parsed) && parsed <= nowMs;
  }

  function isTimestampFuture(iso, nowMs = getServerNowMs()) {
    if (!iso) {
      return false;
    }
    const parsed = Date.parse(iso);
    return Number.isFinite(parsed) && parsed > nowMs;
  }

  function pruneExpiredBannerList(banners, nowMs = getServerNowMs()) {
    if (!Array.isArray(banners)) {
      return [];
    }
    return banners.filter((b) => b && !isTimestampExpired(b.expiresAt, nowMs));
  }

  function pruneExpiredOfferList(offers, nowMs = getServerNowMs()) {
    if (!Array.isArray(offers)) {
      return [];
    }
    return offers.filter(
      (o) => o && !isTimestampExpired(o.endsAt, nowMs) && !isTimestampFuture(o.startsAt, nowMs)
    );
  }

  function pruneExpiredDishList(items, nowMs = getServerNowMs()) {
    if (!Array.isArray(items)) {
      return [];
    }
    return items.map((item) => {
      if (!item || !item.expiresAt || !isTimestampExpired(item.expiresAt, nowMs)) {
        return item;
      }
      const revertedPrice = Number.isFinite(item.oldPrice) && item.oldPrice > 0 ? item.oldPrice : item.price;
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

  function parseTimetzParts(timetzStr) {
    if (typeof timetzStr !== "string") {
      return null;
    }
    const trimmed = timetzStr.trim();
    const match = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}(?::?\d{2})?)?$/i.exec(trimmed);
    if (!match) {
      return null;
    }
    const hours = Number.parseInt(match[1], 10);
    const minutes = Number.parseInt(match[2], 10);
    const seconds = match[3] ? Number.parseInt(match[3], 10) : 0;
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
      return null;
    }
    let offsetMinutes = 0;
    const tz = match[4];
    if (tz && tz.toUpperCase() !== "Z") {
      const sign = tz[0] === "-" ? -1 : 1;
      const digits = tz.slice(1).replace(":", "");
      const tzH = Number.parseInt(digits.slice(0, 2), 10) || 0;
      const tzM = digits.length >= 4 ? (Number.parseInt(digits.slice(2, 4), 10) || 0) : 0;
      offsetMinutes = sign * (tzH * 60 + tzM);
    }
    const totalLocalMinutes = hours * 60 + minutes;
    const utcMinutes = ((totalLocalMinutes - offsetMinutes) % 1440 + 1440) % 1440;
    return { hours, minutes, seconds, offsetMinutes, utcMinutes, hasTz: Boolean(tz) };
  }

  function computeIsRestaurantOpenNow(opensAt, closesAt, nowMs = getServerNowMs()) {
    const openParts = parseTimetzParts(opensAt);
    const closeParts = parseTimetzParts(closesAt);
    if (!openParts || !closeParts) {
      return null;
    }
    const nowDate = new Date(nowMs);
    const nowUtcMinutes = nowDate.getUTCHours() * 60 + nowDate.getUTCMinutes();
    if (openParts.utcMinutes === closeParts.utcMinutes) {
      return true;
    }
    if (openParts.utcMinutes < closeParts.utcMinutes) {
      return nowUtcMinutes >= openParts.utcMinutes && nowUtcMinutes < closeParts.utcMinutes;
    }
    return nowUtcMinutes >= openParts.utcMinutes || nowUtcMinutes < closeParts.utcMinutes;
  }

  function getNextRestaurantHoursTransitionMs(opensAt, closesAt, nowMs = getServerNowMs()) {
    const openParts = parseTimetzParts(opensAt);
    const closeParts = parseTimetzParts(closesAt);
    if (!openParts || !closeParts || openParts.utcMinutes === closeParts.utcMinutes) {
      return null;
    }
    const nowDate = new Date(nowMs);
    const utcDayStartMs = Date.UTC(
      nowDate.getUTCFullYear(),
      nowDate.getUTCMonth(),
      nowDate.getUTCDate(),
      0, 0, 0, 0
    );
    const candidates = [];
    [openParts.utcMinutes, closeParts.utcMinutes].forEach((mins) => {
      const todayTs = utcDayStartMs + mins * 60 * 1000;
      candidates.push(todayTs > nowMs ? todayTs : todayTs + 24 * 60 * 60 * 1000);
    });
    return Math.min(...candidates);
  }

  function formatRestaurantTime(timetzStr, { hour12 } = {}) {
    const parts = parseTimetzParts(timetzStr);
    if (!parts) {
      return "";
    }
    const date = parts.hasTz
      ? new Date(Date.UTC(2000, 0, 1, Math.floor(parts.utcMinutes / 60), parts.utcMinutes % 60, 0))
      : new Date(2000, 0, 1, parts.hours, parts.minutes, 0);
    const locale = typeof activeLocale === "function" ? activeLocale() : "en-US";
    const opts = { hour: "numeric", minute: "2-digit" };
    if (typeof hour12 === "boolean") {
      opts.hour12 = hour12;
    }
    return new Intl.DateTimeFormat(locale, opts).format(date);
  }

  function formatRestaurantHours(opensAt, closesAt, options = {}) {
    const openLabel = formatRestaurantTime(opensAt, options);
    const closeLabel = formatRestaurantTime(closesAt, options);
    if (!openLabel || !closeLabel) {
      return "";
    }
    return `${openLabel} – ${closeLabel}`;
  }

  function getAuthClient() {
    if (!supabaseAuthClient && window.supabase && typeof window.supabase.createClient === "function") {
      supabaseAuthClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          flowType: "pkce"
        }
      });
      supabaseAuthClient.auth.onAuthStateChange((_event, session) => {
        activeAccessToken = session && session.access_token ? session.access_token : null;
      });
    }
    return supabaseAuthClient;
  }

  async function getSupabaseSession() {
    const client = getAuthClient();
    if (!client) {
      return { session: null, error: null };
    }
    const { data, error } = await client.auth.getSession();
    const session = data && data.session ? data.session : null;
    activeAccessToken = session && session.access_token ? session.access_token : null;
    return { session, error: error || null };
  }

  async function signUpWithEmailPassword({ email, password, fullName, phone } = {}) {
    const client = getAuthClient();
    if (!client) {
      throw new Error("Supabase Auth SDK is not loaded.");
    }
    const { data, error } = await client.auth.signUp({
      email: String(email || "").trim().toLowerCase(),
      password: String(password || ""),
      options: {
        data: {
          full_name: String(fullName || "").trim(),
          phone: String(phone || "").trim()
        }
      }
    });
    if (error) {
      throw error;
    }
    const session = data && data.session ? data.session : null;
    const user = data && data.user ? data.user : (session ? session.user : null);
    if (session && session.access_token) {
      activeAccessToken = session.access_token;
    }
    return { session, user };
  }

  async function checkEmailExists(email) {
    const client = getAuthClient();
    if (!client || !email) {
      return false;
    }
    const { data, error } = await client.rpc("check_email_exists", {
      email_input: String(email).trim().toLowerCase()
    });
    if (error) {
      throw error;
    }
    return Boolean(data);
  }

  // One-time reset tokens issued by verify_otp; kept in memory only (never persisted)
  const resetTokensByEmail = new Map();

  async function invokeEdgeFunction(slug, payload = {}, { timeoutMs = 15000 } = {}) {
    const useLocalProxy = window.__RESTOQR_SHARP_PROXY__ === true;
    const endpoint = useLocalProxy
      ? `/api/edge/${encodeURIComponent(slug)}`
      : `${SUPABASE_URL}/functions/v1/${encodeURIComponent(slug)}`;

    const headers = {
      "Content-Type": "application/json",
      apikey: SUPABASE_PUBLISHABLE_KEY,
      ...(activeAccessToken ? { Authorization: `Bearer ${activeAccessToken}` } : {})
    };

    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timerId = controller
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : null;

    let response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      });
    } finally {
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    }

    const rawText = await response.text();
    let parsed = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = { message: rawText };
    }

    if (!response.ok) {
      const err = new Error(
        (parsed && (parsed.message || parsed.error)) || `Edge function ${slug} failed (HTTP ${response.status})`
      );
      err.status = response.status;
      err.code = parsed && parsed.code ? String(parsed.code) : `EDGE_${response.status}`;
      err.endpoint = `functions/v1/${slug}`;
      err.details = parsed;
      throw err;
    }

    return parsed;
  }

  async function sendOtpEmail(email) {
    return invokeEdgeFunction("send_otp", {
      email: String(email || "").trim().toLowerCase()
    });
  }

  async function verifyOtpCode(email, code) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const result = await invokeEdgeFunction("verify_otp", {
      email: normalizedEmail,
      code: String(code || "").trim()
    });
    const token = result && result.data && typeof result.data.reset_token === "string"
      ? result.data.reset_token
      : null;
    if (token) {
      resetTokensByEmail.set(normalizedEmail, token);
    }
    return result;
  }

  async function changePassword(email, newPassword) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const resetToken = resetTokensByEmail.get(normalizedEmail) || "";
    try {
      return await invokeEdgeFunction("change_password", {
        email: normalizedEmail,
        new_password: String(newPassword || ""),
        reset_token: resetToken
      });
    } finally {
      resetTokensByEmail.delete(normalizedEmail);
    }
  }

  async function deleteUserAccount() {
    const { session } = await getSupabaseSession();
    if (!session || !session.access_token) {
      throw new Error("Please log in again before deleting your account.");
    }
    return invokeEdgeFunction("delete_user", {});
  }

  async function signInWithEmailPassword({ email, password } = {}) {
    const client = getAuthClient();
    if (!client) {
      throw new Error("Supabase Auth SDK is not loaded.");
    }
    const { data, error } = await client.auth.signInWithPassword({
      email: String(email || "").trim().toLowerCase(),
      password: String(password || "")
    });
    if (error) {
      throw error;
    }
    const session = data && data.session ? data.session : null;
    const user = data && data.user ? data.user : (session ? session.user : null);
    activeAccessToken = session && session.access_token ? session.access_token : null;
    return { session, user };
  }

  async function getAccountProvidersByEmail(email) {
    const client = getAuthClient();
    if (!client || !email) {
      return null;
    }
    try {
      const { data, error } = await client.rpc("get_account_providers", {
        user_email: String(email).trim().toLowerCase()
      });
      if (error || !data || typeof data !== "object") {
        return null;
      }
      const providers = Array.isArray(data.providers)
        ? data.providers.map((p) => String(p).toLowerCase())
        : (data.provider ? [String(data.provider).toLowerCase()] : []);
      return {
        exists: true,
        provider: data.provider ? String(data.provider).toLowerCase() : null,
        providers,
        hasPassword: Boolean(data.has_password)
      };
    } catch {
      return null;
    }
  }

  async function signInWithGoogle({ redirectTo } = {}) {
    const client = getAuthClient();
    if (!client) {
      throw new Error("Supabase Auth SDK is not loaded.");
    }
    const targetUrl = redirectTo || `${window.location.origin}${window.location.pathname}`;
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: targetUrl
      }
    });
    if (error) {
      throw error;
    }
    return data;
  }

  async function signOutSupabase() {
    const client = getAuthClient();
    activeAccessToken = null;
    if (!client) {
      return;
    }
    const { error } = await client.auth.signOut();
    if (error) {
      throw error;
    }
  }

  async function loginCustomer() {
    const client = getAuthClient();
    if (!client) {
      throw new Error("Supabase Auth SDK is not loaded.");
    }
    const { data, error } = await client.rpc("login_customer");
    if (error) {
      throw error;
    }
    if (Array.isArray(data)) {
      return data.length > 0 ? data[0] : null;
    }
    return data || null;
  }

  async function signInCustomer({ id, userName, email, phone } = {}) {
    const client = getAuthClient();
    if (!client) {
      throw new Error("Supabase Auth SDK is not loaded.");
    }
    const { data, error } = await client.rpc("sign_in_customer", {
      p_id: id,
      p_user_name: String(userName || "").trim(),
      p_email: String(email || "").trim().toLowerCase(),
      p_phone: String(phone || "").trim()
    });
    if (error) {
      throw error;
    }
    if (Array.isArray(data)) {
      return data.length > 0 ? data[0] : null;
    }
    return data || null;
  }

  function optimizeRemoteImageUrl(rawUrl, options = 800) {
    let trimmed = typeof rawUrl === "string" ? rawUrl.trim() : "";
    if (!trimmed) {
      return "";
    }
    // Unwrap an already-proxied /api/image URL so slot-specific resizes never double-proxy
    if (trimmed.startsWith("/api/image?")) {
      try {
        const parsed = new URL(trimmed, window.location.origin);
        const original = parsed.searchParams.get("url");
        if (original) {
          trimmed = original.trim();
        }
      } catch {
        // Keep trimmed as-is
      }
    }

    const config = typeof options === "number"
      ? { width: options, height: 0, fit: "inside", quality: 80 }
      : {
          width: options.width || 800,
          height: options.height || 0,
          fit: options.fit || "inside",
          quality: options.quality || 80
        };

    // Route remote URLs & local raster assets through the Node.js sharp proxy when served via server.mjs
    const isRemote = /^https?:\/\//i.test(trimmed);
    const isLocalRaster = trimmed.startsWith("assets/") && !trimmed.toLowerCase().endsWith(".svg");
    if (window.__RESTOQR_SHARP_PROXY__ === true && (isRemote || isLocalRaster)) {
      const params = new URLSearchParams({
        url: trimmed,
        w: String(config.width),
        fit: config.fit,
        q: String(config.quality)
      });
      if (config.height > 0) {
        params.set("h", String(config.height));
      }
      return `/api/image?${params.toString()}`;
    }

    // Static fallback: apply Cloudinary auto-format/quality optimization directly on the URL
    if (/^https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(trimmed)) {
      const marker = "/image/upload/";
      const idx = trimmed.indexOf(marker);
      const after = trimmed.slice(idx + marker.length);
      if (!after.startsWith("f_auto") && !after.startsWith("q_auto")) {
        return `${trimmed.slice(0, idx + marker.length)}f_auto,q_auto,c_limit,w_${config.width}/${after}`;
      }
    }
    return trimmed;
  }

  function isUuid(value) {
    return typeof value === "string" && UUID_PATTERN.test(value.trim());
  }

  function dedupeById(items) {
    const seen = new Set();
    const result = [];
    for (const item of items) {
      if (!item || item.id === null || item.id === undefined || seen.has(item.id)) {
        continue;
      }
      seen.add(item.id);
      result.push(item);
    }
    return result;
  }

  function computeRatingFromComments(commentsList) {
    if (!Array.isArray(commentsList) || commentsList.length === 0) {
      return { rating: 0, ratingCount: 0 };
    }
    let sum = 0;
    let count = 0;
    for (const entry of commentsList) {
      const value = entry && entry.rating !== null && entry.rating !== undefined ? Number(entry.rating) : NaN;
      if (Number.isFinite(value) && value >= 1 && value <= 5) {
        sum += value;
        count += 1;
      }
    }
    if (count === 0) {
      return { rating: 0, ratingCount: 0 };
    }
    return {
      rating: Math.round((sum / count) * 10) / 10,
      ratingCount: count
    };
  }

  function mapSupabaseRestaurantRow(row) {
    if (!row || typeof row.id !== "string" || !row.id.trim()) {
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: "INVALID_ROW",
        userMessage: uiStrings().restaurantsLoadErrorGeneric,
        developerMessage: `Supabase restaurants row is missing a valid UUID "id": ${JSON.stringify(row)}`,
        details: row
      });
    }

    const { rating, ratingCount } = computeRatingFromComments(row.comments);
    const name = typeof row.restaurant_name === "string" && row.restaurant_name.trim()
      ? row.restaurant_name.trim()
      : "Restaurant";
    const rawLogoUrl = typeof row.restaurant_logo_url === "string" && row.restaurant_logo_url.trim()
      ? row.restaurant_logo_url.trim()
      : "";
    const imageUrl = rawLogoUrl
      ? optimizeRemoteImageUrl(rawLogoUrl, { width: 640, height: 480, fit: "cover", quality: 80 })
      : FALLBACK_RESTAURANT_IMAGE;
    const logoUrl = rawLogoUrl
      ? optimizeRemoteImageUrl(rawLogoUrl, { width: 320, height: 320, fit: "cover", quality: 82 })
      : FALLBACK_RESTAURANT_IMAGE;

    const address = typeof row.restaurant_address === "string" ? row.restaurant_address.trim() : "";
    const description = typeof row.restaurant_description === "string" ? row.restaurant_description.trim() : "";
    const opensAt = typeof row.opens_at === "string" && row.opens_at.trim() ? row.opens_at.trim() : null;
    const closesAt = typeof row.closes_at === "string" && row.closes_at.trim() ? row.closes_at.trim() : null;
    const isOpenNow = typeof row.is_open_now === "boolean"
      ? row.is_open_now
      : computeIsRestaurantOpenNow(opensAt, closesAt);

    return {
      id: row.id,
      name,
      address,
      description,
      category: description || address,
      rating,
      ratingCount,
      opensAt,
      closesAt,
      isOpenNow,
      createdAt: row.created_at || new Date().toISOString(),
      imageUrl,
      logoUrl,
      imageAlt: name
    };
  }

  function mapSupabaseMenuItemRow(row, categoryLabelById) {
    if (!row || typeof row.id !== "string" || !row.id.trim()) {
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: "INVALID_ROW",
        userMessage: uiStrings().menuLoadErrorGeneric,
        developerMessage: `Supabase menu_items row is missing a valid UUID "id": ${JSON.stringify(row)}`,
        details: row
      });
    }

    const parsedBasePrice = Number.parseFloat(String(row.price ?? "0").replace(/[^0-9.]/g, ""));
    const basePrice = Number.isFinite(parsedBasePrice) && parsedBasePrice >= 0 ? parsedBasePrice : 0;
    const isDiscountExpired = isTimestampExpired(row.expires_at);
    const parsedDiscount = !isDiscountExpired && row.discount
      ? Number.parseFloat(String(row.discount).replace(/[^0-9.]/g, ""))
      : NaN;
    const parsedDiscountPercent = !isDiscountExpired && row.discount_percent
      ? Number.parseFloat(String(row.discount_percent).replace(/[^0-9.]/g, ""))
      : NaN;
    const hasDiscountPrice = Number.isFinite(parsedDiscount) && parsedDiscount > 0 && parsedDiscount < basePrice;
    const hasDiscountPercent = Number.isFinite(parsedDiscountPercent) && parsedDiscountPercent > 0 && parsedDiscountPercent < 100;

    let price = basePrice;
    let oldPrice = null;
    let discountPercent = null;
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
    const imageUrl = Array.isArray(row.image_urls) && row.image_urls.length > 0 && row.image_urls[0]
      ? optimizeRemoteImageUrl(String(row.image_urls[0]), { width: 800, height: 600, fit: "cover", quality: 80 })
      : FALLBACK_DISH_IMAGE;
    const ingredients = Array.isArray(row.ingredients)
      ? row.ingredients
          .filter((entry) => typeof entry === "string" && entry.trim())
          .map((entry, idx) => ({ id: `${row.id}-ing-${idx}`, name: entry.trim() }))
      : [];
    const categoryLabel = (categoryLabelById && categoryLabelById.get(row.category_id)) || "Menu";

    return {
      id: row.id,
      name,
      description: typeof row.description === "string" ? row.description : "",
      category: row.category_id || "all",
      price,
      oldPrice,
      discountPercent,
      createdAt: row.created_at || new Date().toISOString(),
      expiresAt: !isDiscountExpired && row.expires_at ? row.expires_at : null,
      imageUrl,
      imageAlt: name,
      isOffer: Boolean(hasDiscountPrice || hasDiscountPercent),
      details: {
        categoryLabel,
        prepTimeMinutes: { min: 10, max: 15 },
        calories: 480,
        ingredients
      }
    };
  }

  function mapSupabaseOfferRow(row) {
    if (!row || row.id === null || row.id === undefined) {
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: "INVALID_ROW",
        userMessage: uiStrings().menuLoadErrorGeneric,
        developerMessage: `Supabase offers row is missing a valid "id": ${JSON.stringify(row)}`,
        details: row
      });
    }

    const parsedOfferPrice = Number.parseFloat(String(row.price ?? "0").replace(/[^0-9.]/g, ""));
    const price = Number.isFinite(parsedOfferPrice) && parsedOfferPrice >= 0 ? parsedOfferPrice : 0;

    const linkedItems = Array.isArray(row.offer_items)
      ? row.offer_items.map((entry) => entry && entry.menu_items).filter(Boolean)
      : Array.isArray(row.items)
        ? row.items.filter(Boolean)
        : [];

    const linkedTotal = linkedItems.reduce((sum, item) => {
      const p = Number.parseFloat(String(item.price ?? "0").replace(/[^0-9.]/g, ""));
      return sum + (Number.isFinite(p) && p > 0 ? p : 0);
    }, 0);

    const oldPrice = linkedTotal > price
      ? Math.round((linkedTotal + Number.EPSILON) * 100) / 100
      : null;
    const discountPercent = oldPrice && oldPrice > price
      ? Math.max(1, Math.min(99, Math.round(((oldPrice - price) / oldPrice) * 100)))
      : null;

    const name = typeof row.name === "string" && row.name.trim() ? row.name.trim() : "Special Offer";
    const imageUrl = typeof row.image_url === "string" && row.image_url.trim()
      ? optimizeRemoteImageUrl(row.image_url, { width: 800, height: 600, fit: "cover", quality: 80 })
      : FALLBACK_DISH_IMAGE;
    const ingredients = linkedItems
      .filter((item) => typeof item.name === "string" && item.name.trim())
      .map((item, idx) => ({ id: `offer-${row.id}-item-${idx}`, name: item.name.trim() }));

    return {
      id: `offer-${row.id}`,
      offerId: row.id,
      name,
      description: typeof row.description === "string" ? row.description : "",
      category: "offers",
      price,
      oldPrice,
      discountPercent,
      createdAt: row.created_at || new Date().toISOString(),
      startsAt: row.starts_at || null,
      endsAt: row.ends_at || null,
      imageUrl,
      imageAlt: name,
      isOffer: true,
      details: {
        categoryLabel: uiStrings().filterOffers,
        prepTimeMinutes: { min: 12, max: 18 },
        calories: 640,
        ingredients
      }
    };
  }

  function mapSupabaseCommentRow(row) {
    if (!row || row.id === null || row.id === undefined) {
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: "INVALID_ROW",
        userMessage: uiStrings().commentsLoadErrorGeneric,
        developerMessage: `Supabase comments row is missing a valid "id": ${JSON.stringify(row)}`,
        details: row
      });
    }
    const rawRating = row.rating === null || row.rating === undefined ? null : Number(row.rating);
    const rating = Number.isFinite(rawRating) && rawRating >= 1 && rawRating <= 5 ? Math.round(rawRating) : null;
    const userName = typeof row.user_name === "string" && row.user_name.trim()
      ? row.user_name.trim()
      : "Anonymous";
    const userPhone = typeof row.user_phone === "string" && row.user_phone.trim()
      ? row.user_phone.trim()
      : null;

    return {
      id: String(row.id),
      restaurantId: row.restaurant_id,
      userName,
      userPhone,
      rating,
      comment: typeof row.comment === "string" ? row.comment.trim() : "",
      createdAt: row.created_at || new Date().toISOString(),
      isOwner: Boolean(row.is_owner)
    };
  }

  async function fetchSupabaseJson(
    endpoint,
    { method = "GET", body = null, timeoutMs = 10000, signal = null, userErrorMessage, headers = {} } = {}
  ) {
    const { RestoQRFetchError } = window.RestoQRErrorReporter;
    const ui = uiStrings();
    const friendlyGeneric = userErrorMessage || ui.restaurantsLoadErrorGeneric;

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new RestoQRFetchError({
        code: "NETWORK_OFFLINE",
        userMessage: ui.restaurantsLoadErrorOffline,
        developerMessage: `Browser reports navigator.onLine === false before ${method} ${endpoint}`,
        endpoint
      });
    }

    const controller = typeof AbortController === "function" ? new AbortController() : null;
    let didTimeout = false;
    const timerId = controller
      ? window.setTimeout(() => {
          didTimeout = true;
          controller.abort();
        }, timeoutMs)
      : null;

    const handleExternalAbort = () => {
      if (controller && !controller.signal.aborted) {
        controller.abort();
      }
    };
    if (signal) {
      if (signal.aborted) {
        handleExternalAbort();
      } else {
        signal.addEventListener("abort", handleExternalAbort, { once: true });
      }
    }

    const requestHeaders = {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Accept: "application/json",
      ...(activeAccessToken ? { Authorization: `Bearer ${activeAccessToken}` } : {}),
      ...headers
    };
    if (body !== null) {
      requestHeaders["Content-Type"] = "application/json";
    }

    let response;
    try {
      response = await fetch(endpoint, {
        method,
        headers: requestHeaders,
        body: body !== null ? JSON.stringify(body) : undefined,
        signal: controller ? controller.signal : undefined
      });
    } catch (networkError) {
      if (networkError && networkError.name === "AbortError") {
        if (!didTimeout && signal && signal.aborted) {
          const cancelError = new Error("Request cancelled");
          cancelError.name = "AbortError";
          cancelError.isCancelled = true;
          throw cancelError;
        }
        throw new RestoQRFetchError({
          code: "REQUEST_TIMEOUT",
          userMessage: ui.restaurantsLoadErrorTimeout,
          developerMessage: `Supabase ${method} request timed out after ${timeoutMs}ms: ${endpoint}`,
          endpoint,
          cause: networkError
        });
      }
      throw new RestoQRFetchError({
        code: "NETWORK_ERROR",
        userMessage: ui.restaurantsLoadErrorOffline,
        developerMessage: `Network or CORS error during ${method} ${endpoint}: ${networkError?.message || String(networkError)}`,
        endpoint,
        cause: networkError
      });
    } finally {
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      if (signal) {
        signal.removeEventListener("abort", handleExternalAbort);
      }
    }

    if (!response.ok) {
      let errorBody = null;
      try {
        errorBody = await response.json();
      } catch {
        try {
          errorBody = await response.text();
        } catch {
          errorBody = null;
        }
      }
      const pgCode = errorBody && typeof errorBody === "object" ? errorBody.code : null;
      const pgMessage = errorBody && typeof errorBody === "object" ? errorBody.message : String(errorBody || response.statusText);
      const pgHint = errorBody && typeof errorBody === "object" ? errorBody.hint : null;

      throw new RestoQRFetchError({
        code: pgCode ? `SUPABASE_${pgCode}` : `HTTP_${response.status}`,
        userMessage: friendlyGeneric,
        developerMessage: `Supabase REST ${method} failed with HTTP ${response.status} (${pgCode || "no code"}): ${pgMessage}${pgHint ? ` | Hint: ${pgHint}` : ""}`,
        status: response.status,
        endpoint,
        details: errorBody
      });
    }

    let data;
    try {
      data = await response.json();
    } catch (parseError) {
      throw new RestoQRFetchError({
        code: "INVALID_JSON",
        userMessage: friendlyGeneric,
        developerMessage: `Failed to parse JSON from ${endpoint}: ${parseError?.message || String(parseError)}`,
        status: response.status,
        endpoint,
        cause: parseError
      });
    }

    return { data, headers: response.headers, status: response.status };
  }

  async function fetchTopRatedRestaurants({ limit = 10, timeoutMs = 10000, forceRefresh = false } = {}) {
    const cacheKey = `top_restaurants_v2:limit=${limit}`;
    if (!forceRefresh && window.RestoQRCache) {
      const cached = window.RestoQRCache.get(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const ui = uiStrings();
    const params = new URLSearchParams({
      select: "id,restaurant_name,restaurant_address,restaurant_logo_url,restaurant_description,opens_at,closes_at,created_at,comments(rating)",
      order: "created_at.desc,id.asc"
    });
    const endpoint = `${SUPABASE_URL}/rest/v1/restaurants?${params.toString()}`;
    const { data: rows, status } = await fetchSupabaseJson(endpoint, {
      timeoutMs,
      userErrorMessage: ui.restaurantsLoadErrorGeneric
    });

    if (!Array.isArray(rows)) {
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: "INVALID_PAYLOAD",
        userMessage: ui.restaurantsLoadErrorGeneric,
        developerMessage: `Expected an array from Supabase restaurants endpoint, received ${typeof rows}.`,
        status,
        endpoint,
        details: rows
      });
    }

    const mapped = dedupeById(rows.map(mapSupabaseRestaurantRow))
      .sort((a, b) =>
        (b.rating - a.rating) ||
        (b.ratingCount - a.ratingCount) ||
        (Date.parse(b.createdAt) - Date.parse(a.createdAt)) ||
        a.id.localeCompare(b.id)
      )
      .slice(0, limit);

    if (typeof window.refreshFavoriteRestaurantsFromData === "function") {
      window.refreshFavoriteRestaurantsFromData(mapped);
    }
    if (window.RestoQRCache) {
      window.RestoQRCache.set(cacheKey, mapped, window.RestoQRCache.FEATURED_RESTAURANTS_TTL_MS);
    }
    return mapped;
  }

  async function fetchRestaurantsPage({
    page = 1,
    pageSize = 20,
    sort = "name",
    order = "asc",
    search = "",
    snapshotAt = null,
    timeoutMs = 10000,
    signal = null,
    forceRefresh = false
  } = {}) {
    const ui = uiStrings();
    const safePage = Math.max(1, Math.floor(Number(page) || 1));
    const safePageSize = Math.max(1, Math.floor(Number(pageSize) || 20));
    const dir = order === "desc" ? "desc" : "asc";
    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    const cacheKey = `restaurants_page_v2:p=${safePage}:s=${safePageSize}:sort=${sort}:dir=${dir}:q=${trimmedSearch.toLowerCase()}`;

    if (!forceRefresh && window.RestoQRCache) {
      const cached = window.RestoQRCache.get(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const offset = (safePage - 1) * safePageSize;

    // Rating is aggregated from public.comments(rating); sort in-memory with deterministic id tie-breaker
    if (sort === "rating") {
      const params = new URLSearchParams({
        select: "id,restaurant_name,restaurant_address,restaurant_logo_url,restaurant_description,opens_at,closes_at,created_at,comments(rating)",
        order: "restaurant_name.asc,id.asc"
      });
      if (trimmedSearch) {
        const sanitized = trimmedSearch.replace(/[*%]/g, "");
        if (sanitized) {
          params.set("restaurant_name", `ilike.*${sanitized}*`);
        }
      }
      const endpoint = `${SUPABASE_URL}/rest/v1/restaurants?${params.toString()}`;
      const { data: rows, status } = await fetchSupabaseJson(endpoint, {
        timeoutMs,
        signal,
        userErrorMessage: ui.restaurantsLoadErrorGeneric
      });
      if (!Array.isArray(rows)) {
        throw new window.RestoQRErrorReporter.RestoQRFetchError({
          code: "INVALID_PAYLOAD",
          userMessage: ui.restaurantsLoadErrorGeneric,
          developerMessage: `Expected an array from Supabase restaurants endpoint, received ${typeof rows}.`,
          status,
          endpoint,
          details: rows
        });
      }
      const mul = dir === "desc" ? -1 : 1;
      const sorted = dedupeById(rows.map(mapSupabaseRestaurantRow)).sort((a, b) =>
        ((a.rating - b.rating) * mul) ||
        a.name.localeCompare(b.name) ||
        a.id.localeCompare(b.id)
      );
      const totalCount = sorted.length;
      const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
      const pageResult = {
        items: sorted.slice(offset, offset + safePageSize),
        totalCount,
        page: safePage,
        pageSize: safePageSize,
        totalPages
      };
      if (typeof window.refreshFavoriteRestaurantsFromData === "function") {
        window.refreshFavoriteRestaurantsFromData(sorted);
      }
      if (window.RestoQRCache) {
        window.RestoQRCache.set(cacheKey, pageResult);
      }
      return pageResult;
    }

    // Deterministic unique tie-breaker (id.asc) prevents duplicate/skipped rows across offset pages
    const orderClause = sort === "recent"
      ? `created_at.${dir}.nullslast,id.asc`
      : `restaurant_name.${dir},id.asc`;

    const params = new URLSearchParams({
      select: "id,restaurant_name,restaurant_address,restaurant_logo_url,restaurant_description,opens_at,closes_at,created_at,comments(rating)",
      order: orderClause,
      limit: String(safePageSize),
      offset: String(offset)
    });

    if (sort === "recent" && typeof snapshotAt === "string" && snapshotAt) {
      params.set("created_at", `lte.${snapshotAt}`);
    }

    if (trimmedSearch) {
      const sanitized = trimmedSearch.replace(/[*%]/g, "");
      if (sanitized) {
        params.set("restaurant_name", `ilike.*${sanitized}*`);
      }
    }

    const endpoint = `${SUPABASE_URL}/rest/v1/restaurants?${params.toString()}`;
    const { data: rows, headers, status } = await fetchSupabaseJson(endpoint, {
      timeoutMs,
      signal,
      userErrorMessage: ui.restaurantsLoadErrorGeneric,
      headers: { Prefer: "count=exact" }
    });

    if (!Array.isArray(rows)) {
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: "INVALID_PAYLOAD",
        userMessage: ui.restaurantsLoadErrorGeneric,
        developerMessage: `Expected an array from Supabase directory restaurants endpoint, received ${typeof rows}.`,
        status,
        endpoint,
        details: rows
      });
    }

    const contentRange = headers.get("content-range");
    const countMatch = contentRange && contentRange.match(/\/(\d+)$/);
    const totalCount = countMatch ? Number(countMatch[1]) : offset + rows.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));

    const pageResult = {
      items: dedupeById(rows.map(mapSupabaseRestaurantRow)),
      totalCount,
      page: safePage,
      pageSize: safePageSize,
      totalPages
    };
    if (typeof window.refreshFavoriteRestaurantsFromData === "function") {
      window.refreshFavoriteRestaurantsFromData(pageResult.items);
    }
    if (window.RestoQRCache) {
      window.RestoQRCache.set(cacheKey, pageResult);
    }
    return pageResult;
  }

  async function fetchRestaurantMenuBundle(restaurantId, { timeoutMs = 10000, signal = null, forceRefresh = false } = {}) {
    if (!forceRefresh && window.RestoQRRestaurantCache) {
      const cachedEntry = window.RestoQRRestaurantCache.getRestaurant(restaurantId);
      if (cachedEntry && cachedEntry.details && Array.isArray(cachedEntry.categories)) {
        const activeBanners = Array.isArray(cachedEntry.banners)
          ? pruneExpiredBannerList(cachedEntry.banners)
          : [];
        if (Array.isArray(cachedEntry.banners) && activeBanners.length !== cachedEntry.banners.length) {
          window.RestoQRRestaurantCache.patchRestaurant(restaurantId, { banners: activeBanners });
        }
        return {
          ...cachedEntry.details,
          categories: cachedEntry.categories,
          banners: activeBanners,
          items: []
        };
      }
    }

    const ui = uiStrings();
    if (!isUuid(restaurantId)) {
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: "INVALID_RESTAURANT_ID",
        userMessage: ui.menuNotFoundDescription || ui.menuLoadErrorGeneric,
        developerMessage: `fetchRestaurantMenuBundle called with non-UUID restaurantId="${String(restaurantId)}".`,
        endpoint: `${SUPABASE_URL}/rest/v1/rpc/get_restaurant_details`,
        details: { restaurantId }
      });
    }

    const rpcEndpoint = `${SUPABASE_URL}/rest/v1/rpc/get_restaurant_details`;
    const authUser = typeof getAuthUser === "function" ? getAuthUser() : null;
    const guestIdParam = !activeAccessToken && authUser && authUser.isGuest && isUuid(authUser.id)
      ? authUser.id
      : null;
    const rpcRes = await fetchSupabaseJson(rpcEndpoint, {
      method: "POST",
      body: {
        p_restaurant_id: restaurantId,
        p_comments_limit: 20,
        ...(guestIdParam ? { p_guest_id: guestIdParam } : {})
      },
      timeoutMs,
      signal,
      userErrorMessage: ui.menuLoadErrorGeneric
    });

    const envelope = rpcRes.data && typeof rpcRes.data === "object" && !Array.isArray(rpcRes.data)
      ? rpcRes.data
      : null;

    if (!envelope) {
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: "INVALID_PAYLOAD",
        userMessage: ui.menuLoadErrorGeneric,
        developerMessage: `Expected JSON object from get_restaurant_details for restaurantId="${restaurantId}", received ${typeof rpcRes.data}.`,
        status: rpcRes.status,
        endpoint: rpcEndpoint,
        details: rpcRes.data
      });
    }

    if (envelope.ok === false) {
      const rpcErr = envelope.error && typeof envelope.error === "object" ? envelope.error : {};
      if (rpcErr.code === "RESTAURANT_NOT_FOUND") {
        return null;
      }
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: rpcErr.code || "RPC_ERROR",
        userMessage: ui.menuLoadErrorGeneric || rpcErr.user_message || "Could not load this restaurant menu.",
        developerMessage: rpcErr.developer_message || `get_restaurant_details returned error for restaurantId="${restaurantId}".`,
        status: rpcRes.status,
        endpoint: rpcEndpoint,
        details: rpcErr
      });
    }

    const payload = envelope.ok === true && envelope.data && typeof envelope.data === "object"
      ? envelope.data
      : envelope;
    if (!payload || !payload.restaurant) {
      return null;
    }
    if (payload.server_now) {
      syncServerClock(payload.server_now);
    }

    const restRow = payload.restaurant;
    const menuRow = payload.menu || null;
    const menuTheme = menuRow && menuRow.theme && typeof menuRow.theme === "object"
      ? {
          id: menuRow.theme.id || null,
          primaryColor: menuRow.theme.primary_color || null,
          backgroundColor: menuRow.theme.background_color || null,
          fontFamily: menuRow.theme.font_family || null,
          cardRadius: Number.isFinite(Number(menuRow.theme.card_radius)) ? Number(menuRow.theme.card_radius) : null,
          cardElevation: Number.isFinite(Number(menuRow.theme.card_elevation)) ? Number(menuRow.theme.card_elevation) : null
        }
      : null;

    const ratingSummary = payload.rating_summary && typeof payload.rating_summary === "object"
      ? payload.rating_summary
      : {};
    const avgRating = Number(ratingSummary.average_rating);
    const ratingCount = Number(ratingSummary.rating_count) || 0;
    const totalComments = Number(ratingSummary.total_comments) || 0;

    const mappedRestaurant = mapSupabaseRestaurantRow({
      ...restRow,
      comments: []
    });
    if (Number.isFinite(avgRating) && avgRating > 0) {
      mappedRestaurant.rating = Math.round((avgRating + Number.EPSILON) * 10) / 10;
    }
    mappedRestaurant.ratingCount = ratingCount;

    const rawCategories = Array.isArray(payload.categories) ? payload.categories : [];
    const categoryLabelById = new Map();
    const categories = dedupeById(rawCategories.map((cat) => {
      const label = typeof cat.name === "string" && cat.name.trim() ? cat.name.trim() : "Menu";
      categoryLabelById.set(cat.id, label);
      return {
        id: cat.id,
        label,
        icon: "restaurant_menu",
        imageUrl: optimizeRemoteImageUrl(cat.image_url, { width: 120, height: 120, fit: "cover", quality: 80 })
      };
    }));

    const rawBanners = Array.isArray(payload.banners) ? payload.banners : [];
    const banners = dedupeById(
      rawBanners
        .filter((b) => b && b.image_url)
        .map((b, idx) => ({
          id: b.id,
          imageUrl: optimizeRemoteImageUrl(b.image_url, { width: 1280, fit: "inside", quality: 82 }),
          imageAlt: `${mappedRestaurant.name} highlight ${idx + 1}`,
          href: typeof b.redirect_url === "string" && b.redirect_url.trim() ? b.redirect_url.trim() : null,
          expiresAt: b.expires_at || null
        }))
    );

    const allItems = [];
    const itemsByCategoryId = new Map();
    rawCategories.forEach((cat) => {
      const catItems = Array.isArray(cat.items) ? cat.items : [];
      const mappedCatItems = catItems.map((item) =>
        mapSupabaseMenuItemRow(
          { ...item, category_id: cat.id, restaurant_id: restRow.id },
          categoryLabelById
        )
      );
      itemsByCategoryId.set(cat.id, mappedCatItems);
      allItems.push(...mappedCatItems);
    });

    const rawOffers = Array.isArray(payload.offers) ? payload.offers : [];
    const allOffers = dedupeById(rawOffers.map(mapSupabaseOfferRow));

    const rawComments = Array.isArray(payload.recent_comments) ? payload.recent_comments : [];
    const recentComments = rawComments.map((c) =>
      mapSupabaseCommentRow({ ...c, restaurant_id: restRow.id })
    );

    const address = typeof restRow.restaurant_address === "string" && restRow.restaurant_address.trim()
      ? restRow.restaurant_address.trim()
      : "";
    const latitude = Number.isFinite(Number(restRow.latitude)) && restRow.latitude !== null
      ? Number(restRow.latitude)
      : null;
    const longitude = Number.isFinite(Number(restRow.longitude)) && restRow.longitude !== null
      ? Number(restRow.longitude)
      : null;
    const phone = typeof restRow.phone === "string" ? restRow.phone.trim() : "";
    const normalizedPhone = phone.replace(/[^\d+]/g, "");
    const phoneHref = normalizedPhone ? `tel:${normalizedPhone}` : "";
    const directionsQuery = (latitude !== null && longitude !== null)
      ? `${latitude},${longitude}`
      : address;

    const details = {
      restaurantId: restRow.id,
      menuId: menuRow ? menuRow.id : null,
      menuTheme,
      pageTitle: `${mappedRestaurant.name} Menu — RestoQR`,
      pageDescription: restRow.restaurant_description || `Browse menu items from ${mappedRestaurant.name}.`,
      restaurant: {
        name: mappedRestaurant.name,
        cuisine: mappedRestaurant.category,
        rating: mappedRestaurant.rating,
        ratingCount: mappedRestaurant.ratingCount,
        phone,
        phoneHref,
        address,
        shortAddress: address,
        latitude,
        longitude,
        directionsUrl: directionsQuery
          ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(directionsQuery)}`
          : "https://www.google.com/maps",
        imageUrl: mappedRestaurant.imageUrl,
        imageAlt: mappedRestaurant.name,
        logoUrl: mappedRestaurant.logoUrl || mappedRestaurant.imageUrl,
        logoAlt: mappedRestaurant.name,
        opensAt: mappedRestaurant.opensAt,
        closesAt: mappedRestaurant.closesAt,
        isOpenNow: mappedRestaurant.isOpenNow,
        isOpen: mappedRestaurant.isOpenNow !== false
      }
    };

    const bundle = {
      ...details,
      banners,
      categories,
      items: allItems
    };

    if (typeof window.refreshFavoriteRestaurantsFromData === "function") {
      window.refreshFavoriteRestaurantsFromData([mappedRestaurant]);
    }
    if (typeof window.refreshFavoriteDishesFromData === "function" && (allItems.length > 0 || allOffers.length > 0)) {
      window.refreshFavoriteDishesFromData([...allItems, ...allOffers], {
        restaurantId: restRow.id,
        restaurantName: mappedRestaurant.name
      });
    }

    if (window.RestoQRRestaurantCache) {
      window.RestoQRRestaurantCache.patchRestaurant(restaurantId, {
        details,
        categories,
        banners
      });

      const sortByNameAsc = (list) => list.slice().sort((a, b) => (a.name || "").localeCompare(b.name || ""));
      const sortedAllItems = sortByNameAsc(allItems);
      const pageSize = 20;
      const pricesTtlMs = window.RestoQRRestaurantCache.PRICES_TTL_MS || 60 * 1000;

      window.RestoQRRestaurantCache.setSectionPage(
        restaurantId,
        "items",
        `c=all:o=0:p=1:s=${pageSize}:sort=name:dir=asc:q=`,
        {
          items: sortedAllItems.slice(0, pageSize),
          totalCount: sortedAllItems.length,
          page: 1,
          pageSize,
          totalPages: Math.max(1, Math.ceil(sortedAllItems.length / pageSize))
        },
        pricesTtlMs
      );

      itemsByCategoryId.forEach((catItems, catId) => {
        const sortedCat = sortByNameAsc(catItems);
        window.RestoQRRestaurantCache.setSectionPage(
          restaurantId,
          "items",
          `c=${catId}:o=0:p=1:s=${pageSize}:sort=name:dir=asc:q=`,
          {
            items: sortedCat.slice(0, pageSize),
            totalCount: sortedCat.length,
            page: 1,
            pageSize,
            totalPages: Math.max(1, Math.ceil(sortedCat.length / pageSize))
          },
          pricesTtlMs
        );
      });

      const sortedOffers = sortByNameAsc(allOffers);
      window.RestoQRRestaurantCache.setSectionPage(
        restaurantId,
        "offers",
        `p=1:s=${pageSize}:sort=name:dir=asc:q=`,
        {
          items: sortedOffers.slice(0, pageSize),
          totalCount: sortedOffers.length,
          page: 1,
          pageSize,
          totalPages: Math.max(1, Math.ceil(sortedOffers.length / pageSize))
        },
        pricesTtlMs
      );

      window.RestoQRRestaurantCache.setSectionPage(
        restaurantId,
        "comments",
        `p=1:s=${pageSize}`,
        {
          items: recentComments,
          totalCount: totalComments,
          page: 1,
          pageSize,
          totalPages: Math.max(1, Math.ceil(totalComments / pageSize))
        }
      );
    }

    return bundle;
  }

  async function fetchRestaurantBanners(menuId, restaurantName, { restaurantId = null, timeoutMs = 10000, signal = null, forceRefresh = false } = {}) {
    if (!menuId) {
      return [];
    }
    if (!forceRefresh && restaurantId && window.RestoQRRestaurantCache) {
      const cachedEntry = window.RestoQRRestaurantCache.getRestaurant(restaurantId);
      if (cachedEntry && Array.isArray(cachedEntry.banners)) {
        const activeBanners = pruneExpiredBannerList(cachedEntry.banners);
        if (activeBanners.length !== cachedEntry.banners.length) {
          window.RestoQRRestaurantCache.patchRestaurant(restaurantId, { banners: activeBanners });
        }
        return activeBanners;
      }
    }

    const ui = uiStrings();
    const endpoint = `${SUPABASE_URL}/rest/v1/banners?select=id,image_url,redirect_url,is_live,expires_at,created_at&menu_id=eq.${encodeURIComponent(menuId)}&is_live=eq.true&order=created_at.desc,id.asc`;
    const { data: rows, status } = await fetchSupabaseJson(endpoint, {
      timeoutMs,
      signal,
      userErrorMessage: ui.bannersLoadErrorGeneric
    });

    if (!Array.isArray(rows)) {
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: "INVALID_PAYLOAD",
        userMessage: ui.bannersLoadErrorGeneric,
        developerMessage: `Expected an array from Supabase banners endpoint, received ${typeof rows}.`,
        status,
        endpoint,
        details: rows
      });
    }

    const nowMs = getServerNowMs();
    const banners = dedupeById(
      rows
        .filter((b) => b && b.image_url && (!b.expires_at || Date.parse(b.expires_at) > nowMs))
        .map((b, idx) => ({
          id: b.id,
          imageUrl: optimizeRemoteImageUrl(b.image_url, { width: 1280, fit: "inside", quality: 82 }),
          redirectUrl: b.redirect_url || null,
          imageAlt: `${restaurantName || "Restaurant"} banner ${idx + 1}`,
          expiresAt: b.expires_at || null
        }))
    );

    if (restaurantId && window.RestoQRRestaurantCache) {
      window.RestoQRRestaurantCache.patchRestaurant(restaurantId, { banners });
    }
    return banners;
  }

  async function fetchRestaurantOffersPage({
    restaurantId,
    search = "",
    sort = "recent",
    order = "desc",
    page = 1,
    pageSize = 20,
    snapshotAt = null,
    timeoutMs = 10000,
    signal = null,
    forceRefresh = false
  } = {}) {
    const safePage = Math.max(1, Math.floor(Number(page) || 1));
    const safePageSize = Math.max(1, Math.floor(Number(pageSize) || 20));
    const dir = order === "asc" ? "asc" : "desc";
    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    const offerQueryKey = `p=${safePage}:s=${safePageSize}:sort=${sort}:dir=${dir}:q=${trimmedSearch.toLowerCase()}`;

    if (!forceRefresh && window.RestoQRRestaurantCache) {
      const cached = window.RestoQRRestaurantCache.getSectionPage(restaurantId, "offers", offerQueryKey);
      if (cached && Array.isArray(cached.items)) {
        const activeOffers = pruneExpiredOfferList(cached.items);
        if (activeOffers.length !== cached.items.length) {
          const updated = {
            ...cached,
            items: activeOffers,
            totalCount: Math.max(activeOffers.length, (cached.totalCount || activeOffers.length) - (cached.items.length - activeOffers.length))
          };
          window.RestoQRRestaurantCache.setSectionPage(restaurantId, "offers", offerQueryKey, updated);
          return updated;
        }
        return cached;
      }
    }

    const ui = uiStrings();
    const offset = (safePage - 1) * safePageSize;

    // Price is stored as text in Postgres; sort numerically in-memory when sort === "price"
    if (sort === "price") {
      const params = new URLSearchParams({
        select: "id,menu_id,restaurant_id,name,description,price,image_url,is_visible,starts_at,ends_at,created_at,offer_items(menu_items(id,name,price))",
        restaurant_id: `eq.${restaurantId}`,
        is_visible: "eq.true",
        order: "created_at.desc.nullslast,id.asc"
      });
      if (trimmedSearch) {
        const sanitized = trimmedSearch.replace(/[*%]/g, "");
        if (sanitized) {
          params.set("name", `ilike.*${sanitized}*`);
        }
      }
      const endpoint = `${SUPABASE_URL}/rest/v1/offers?${params.toString()}`;
      const { data: rows, status } = await fetchSupabaseJson(endpoint, {
        timeoutMs,
        signal,
        userErrorMessage: ui.menuLoadErrorGeneric
      });
      if (!Array.isArray(rows)) {
        throw new window.RestoQRErrorReporter.RestoQRFetchError({
          code: "INVALID_PAYLOAD",
          userMessage: ui.menuLoadErrorGeneric,
          developerMessage: `Expected an array from Supabase offers endpoint, received ${typeof rows}.`,
          status,
          endpoint,
          details: rows
        });
      }
      const mul = dir === "desc" ? -1 : 1;
      const sorted = pruneExpiredOfferList(dedupeById(rows.map(mapSupabaseOfferRow))).sort((a, b) =>
        ((a.price - b.price) * mul) || a.name.localeCompare(b.name) || String(a.id).localeCompare(String(b.id))
      );
      const totalCount = sorted.length;
      const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
      const result = {
        items: sorted.slice(offset, offset + safePageSize),
        totalCount,
        page: safePage,
        pageSize: safePageSize,
        totalPages
      };
      if (typeof window.refreshFavoriteDishesFromData === "function") {
        window.refreshFavoriteDishesFromData(sorted, restaurantId);
      }
      if (window.RestoQRRestaurantCache) {
        window.RestoQRRestaurantCache.setSectionPage(restaurantId, "offers", offerQueryKey, result);
      }
      return result;
    }

    const orderClause = sort === "name"
      ? `name.${dir},id.asc`
      : `created_at.${dir}.nullslast,id.asc`;

    const params = new URLSearchParams({
      select: "id,menu_id,restaurant_id,name,description,price,image_url,is_visible,starts_at,ends_at,created_at,offer_items(menu_items(id,name,price))",
      restaurant_id: `eq.${restaurantId}`,
      is_visible: "eq.true",
      order: orderClause,
      limit: String(safePageSize),
      offset: String(offset)
    });

    if (sort === "recent" && typeof snapshotAt === "string" && snapshotAt) {
      params.set("created_at", `lte.${snapshotAt}`);
    }
    if (trimmedSearch) {
      const sanitized = trimmedSearch.replace(/[*%]/g, "");
      if (sanitized) {
        params.set("name", `ilike.*${sanitized}*`);
      }
    }

    const endpoint = `${SUPABASE_URL}/rest/v1/offers?${params.toString()}`;
    const { data: rows, headers, status } = await fetchSupabaseJson(endpoint, {
      timeoutMs,
      signal,
      userErrorMessage: ui.menuLoadErrorGeneric,
      headers: { Prefer: "count=exact" }
    });

    if (!Array.isArray(rows)) {
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: "INVALID_PAYLOAD",
        userMessage: ui.menuLoadErrorGeneric,
        developerMessage: `Expected an array from Supabase offers endpoint, received ${typeof rows}.`,
        status,
        endpoint,
        details: rows
      });
    }

    const activeItems = pruneExpiredOfferList(dedupeById(rows.map(mapSupabaseOfferRow)));
    const contentRange = headers.get("content-range");
    const countMatch = contentRange && contentRange.match(/\/(\d+)$/);
    const rawTotal = countMatch ? Number(countMatch[1]) : offset + rows.length;
    const totalCount = Math.max(activeItems.length, rawTotal - (rows.length - activeItems.length));
    const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));

    const result = {
      items: activeItems,
      totalCount,
      page: safePage,
      pageSize: safePageSize,
      totalPages
    };

    if (typeof window.refreshFavoriteDishesFromData === "function") {
      window.refreshFavoriteDishesFromData(result.items, restaurantId);
    }
    if (window.RestoQRRestaurantCache) {
      window.RestoQRRestaurantCache.setSectionPage(restaurantId, "offers", offerQueryKey, result);
    }
    return result;
  }

  async function fetchMenuItemsPage({
    restaurantId,
    categoryId = "all",
    offersOnly = false,
    search = "",
    sort = "name",
    order = "asc",
    page = 1,
    pageSize = 20,
    snapshotAt = null,
    categoryLabelById = null,
    timeoutMs = 10000,
    signal = null,
    forceRefresh = false
  } = {}) {
    const safePage = Math.max(1, Math.floor(Number(page) || 1));
    const safePageSize = Math.max(1, Math.floor(Number(pageSize) || 20));
    const dir = order === "desc" ? "desc" : "asc";
    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    const itemQueryKey = `c=${categoryId}:o=${offersOnly ? 1 : 0}:p=${safePage}:s=${safePageSize}:sort=${sort}:dir=${dir}:q=${trimmedSearch.toLowerCase()}`;

    if (!forceRefresh && window.RestoQRRestaurantCache) {
      const cached = window.RestoQRRestaurantCache.getSectionPage(restaurantId, "items", itemQueryKey);
      if (cached && Array.isArray(cached.items)) {
        const prunedItems = pruneExpiredDishList(cached.items);
        const changed = prunedItems.some((item, idx) => item !== cached.items[idx]);
        if (changed) {
          const updated = { ...cached, items: prunedItems };
          window.RestoQRRestaurantCache.setSectionPage(restaurantId, "items", itemQueryKey, updated);
          return updated;
        }
        return cached;
      }
    }

    const ui = uiStrings();
    const offset = (safePage - 1) * safePageSize;

    // Price is stored as text in Postgres; sort numerically in-memory when sort === "price"
    if (sort === "price") {
      const params = new URLSearchParams({
        select: "id,category_id,restaurant_id,name,description,price,image_urls,is_visible,discount,discount_percent,expires_at,ingredients,created_at",
        restaurant_id: `eq.${restaurantId}`,
        is_visible: "eq.true",
        order: "name.asc,id.asc"
      });
      if (categoryId && categoryId !== "all") {
        params.set("category_id", `eq.${categoryId}`);
      }
      if (offersOnly) {
        params.set("discount", "not.is.null");
      }
      if (trimmedSearch) {
        const sanitized = trimmedSearch.replace(/[*%]/g, "");
        if (sanitized) {
          params.set("name", `ilike.*${sanitized}*`);
        }
      }
      const endpoint = `${SUPABASE_URL}/rest/v1/menu_items?${params.toString()}`;
      const { data: rows, status } = await fetchSupabaseJson(endpoint, {
        timeoutMs,
        signal,
        userErrorMessage: ui.menuLoadErrorGeneric
      });
      if (!Array.isArray(rows)) {
        throw new window.RestoQRErrorReporter.RestoQRFetchError({
          code: "INVALID_PAYLOAD",
          userMessage: ui.menuLoadErrorGeneric,
          developerMessage: `Expected an array from Supabase menu_items endpoint, received ${typeof rows}.`,
          status,
          endpoint,
          details: rows
        });
      }
      const mul = dir === "desc" ? -1 : 1;
      const sorted = dedupeById(rows.map((row) => mapSupabaseMenuItemRow(row, categoryLabelById))).sort((a, b) =>
        ((a.price - b.price) * mul) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
      );
      const totalCount = sorted.length;
      const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
      const result = {
        items: sorted.slice(offset, offset + safePageSize),
        totalCount,
        page: safePage,
        pageSize: safePageSize,
        totalPages
      };
      if (typeof window.refreshFavoriteDishesFromData === "function") {
        window.refreshFavoriteDishesFromData(sorted, restaurantId);
      }
      if (window.RestoQRRestaurantCache) {
        window.RestoQRRestaurantCache.setSectionPage(restaurantId, "items", itemQueryKey, result);
      }
      return result;
    }

    // Deterministic unique tie-breaker (id.asc) + snapshotAt prevents duplicates across pages
    const orderClause = sort === "recent"
      ? `created_at.${dir}.nullslast,id.asc`
      : `name.${dir},id.asc`;

    const params = new URLSearchParams({
      select: "id,category_id,restaurant_id,name,description,price,image_urls,is_visible,discount,discount_percent,expires_at,ingredients,created_at",
      restaurant_id: `eq.${restaurantId}`,
      is_visible: "eq.true",
      order: orderClause,
      limit: String(safePageSize),
      offset: String(offset)
    });

    if (categoryId && categoryId !== "all") {
      params.set("category_id", `eq.${categoryId}`);
    }
    if (offersOnly) {
      params.set("discount", "not.is.null");
    }
    if (sort === "recent" && typeof snapshotAt === "string" && snapshotAt) {
      params.set("created_at", `lte.${snapshotAt}`);
    }
    if (trimmedSearch) {
      const sanitized = trimmedSearch.replace(/[*%]/g, "");
      if (sanitized) {
        params.set("name", `ilike.*${sanitized}*`);
      }
    }

    const endpoint = `${SUPABASE_URL}/rest/v1/menu_items?${params.toString()}`;
    const { data: rows, headers, status } = await fetchSupabaseJson(endpoint, {
      timeoutMs,
      signal,
      userErrorMessage: ui.menuLoadErrorGeneric,
      headers: { Prefer: "count=exact" }
    });

    if (!Array.isArray(rows)) {
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: "INVALID_PAYLOAD",
        userMessage: ui.menuLoadErrorGeneric,
        developerMessage: `Expected an array from Supabase menu_items endpoint, received ${typeof rows}.`,
        status,
        endpoint,
        details: rows
      });
    }

    const contentRange = headers.get("content-range");
    const countMatch = contentRange && contentRange.match(/\/(\d+)$/);
    const totalCount = countMatch ? Number(countMatch[1]) : offset + rows.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));

    const result = {
      items: dedupeById(rows.map((row) => mapSupabaseMenuItemRow(row, categoryLabelById))),
      totalCount,
      page: safePage,
      pageSize: safePageSize,
      totalPages
    };

    if (typeof window.refreshFavoriteDishesFromData === "function") {
      window.refreshFavoriteDishesFromData(result.items, restaurantId);
    }
    if (window.RestoQRRestaurantCache) {
      window.RestoQRRestaurantCache.setSectionPage(restaurantId, "items", itemQueryKey, result);
    }
    return result;
  }

  async function fetchRestaurantCommentsPage({
    restaurantId,
    guestId = null,
    page = 1,
    pageSize = 20,
    timeoutMs = 10000,
    signal = null,
    forceRefresh = false
  } = {}) {
    const safePage = Math.max(1, Math.floor(Number(page) || 1));
    const safePageSize = Math.max(1, Math.min(100, Math.floor(Number(pageSize) || 20)));
    const commentQueryKey = `p=${safePage}:s=${safePageSize}`;

    if (!forceRefresh && window.RestoQRRestaurantCache) {
      const cached = window.RestoQRRestaurantCache.getSectionPage(restaurantId, "comments", commentQueryKey);
      if (cached) {
        return cached;
      }
    }

    const ui = uiStrings();
    const offset = (safePage - 1) * safePageSize;
    const rpcEndpoint = `${SUPABASE_URL}/rest/v1/rpc/get_comments`;
    const endpointBase = `${SUPABASE_URL}/rest/v1`;

    const [rpcResult, exactTotal] = await Promise.all([
      fetchSupabaseJson(rpcEndpoint, {
        method: "POST",
        body: {
          p_restaurant_id: restaurantId,
          p_limit: safePageSize,
          p_offset: offset,
          p_guest_id: guestId || null
        },
        timeoutMs,
        signal,
        userErrorMessage: ui.commentsLoadErrorGeneric
      }),
      fetchTableExactCount("comments", {
        signal,
        endpointBase,
        ui,
        extraQuery: `restaurant_id=eq.${encodeURIComponent(restaurantId)}`
      }).catch(() => null)
    ]);

    const { data: rows, status } = rpcResult;

    if (!Array.isArray(rows)) {
      throw new window.RestoQRErrorReporter.RestoQRFetchError({
        code: "INVALID_PAYLOAD",
        userMessage: ui.commentsLoadErrorGeneric,
        developerMessage: `Expected an array from Supabase rpc/get_comments endpoint, received ${typeof rows}.`,
        status,
        endpoint: rpcEndpoint,
        details: rows
      });
    }

    const totalCount = Number.isInteger(exactTotal)
      ? exactTotal
      : (rows.length < safePageSize ? offset + rows.length : offset + rows.length + 1);
    const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));

    const result = {
      items: dedupeById(rows.map(mapSupabaseCommentRow)),
      totalCount,
      page: safePage,
      pageSize: safePageSize,
      totalPages
    };

    if (window.RestoQRRestaurantCache) {
      window.RestoQRRestaurantCache.setSectionPage(restaurantId, "comments", commentQueryKey, result);
    }
    return result;
  }

  async function submitRestaurantComment({
    restaurantId,
    userName,
    userPhone = null,
    guestId = null,
    rating,
    comment,
    timeoutMs = 10000
  } = {}) {
    const ui = uiStrings();
    const endpoint = `${SUPABASE_URL}/rest/v1/rpc/add_comment`;
    const payload = {
      p_restaurant_id: restaurantId,
      p_comment: String(comment || "").trim() || null,
      p_rating: Number(rating),
      p_user_name: String(userName || "").trim() || null,
      p_guest_id: guestId || null,
      p_user_phone: String(userPhone || "").trim() || null
    };

    const { data: rows } = await fetchSupabaseJson(endpoint, {
      method: "POST",
      body: payload,
      timeoutMs,
      userErrorMessage: ui.commentSubmitErrorGeneric
    });

    const createdRow = Array.isArray(rows) ? rows[0] : rows;
    const mapped = mapSupabaseCommentRow(createdRow);

    if (window.RestoQRRestaurantCache) {
      window.RestoQRRestaurantCache.invalidateComments(restaurantId);
    }
    if (window.RestoQRCache) {
      window.RestoQRCache.invalidatePrefix("top_restaurants_v2:");
      window.RestoQRCache.invalidatePrefix("restaurants_page_v2:");
    }

    return mapped;
  }

  async function updateRestaurantComment({
    commentId,
    restaurantId,
    guestId = null,
    rating,
    comment,
    timeoutMs = 10000
  } = {}) {
    const ui = uiStrings();
    const endpoint = `${SUPABASE_URL}/rest/v1/rpc/update_comment`;
    const payload = {
      p_comment_id: Number(commentId),
      p_comment: String(comment || "").trim(),
      p_rating: Number(rating),
      p_guest_id: guestId || null
    };

    const { data: rows } = await fetchSupabaseJson(endpoint, {
      method: "POST",
      body: payload,
      timeoutMs,
      userErrorMessage: ui.commentUpdateErrorGeneric
    });

    const updatedRow = Array.isArray(rows) ? rows[0] : rows;
    const mapped = mapSupabaseCommentRow(updatedRow);

    if (restaurantId && window.RestoQRRestaurantCache) {
      window.RestoQRRestaurantCache.invalidateComments(restaurantId);
    }
    if (window.RestoQRCache && restaurantId) {
      window.RestoQRCache.invalidatePrefix("top_restaurants_v2:");
      window.RestoQRCache.invalidatePrefix("restaurants_page_v2:");
    }

    return mapped;
  }

  async function deleteRestaurantComment({
    commentId,
    restaurantId,
    guestId = null,
    timeoutMs = 10000
  } = {}) {
    const ui = uiStrings();
    const endpoint = `${SUPABASE_URL}/rest/v1/rpc/remove_comment`;
    const payload = {
      p_comment_id: Number(commentId),
      p_guest_id: guestId || null
    };

    const { data } = await fetchSupabaseJson(endpoint, {
      method: "POST",
      body: payload,
      timeoutMs,
      userErrorMessage: ui.commentDeleteErrorGeneric
    });

    if (restaurantId && window.RestoQRRestaurantCache) {
      window.RestoQRRestaurantCache.invalidateComments(restaurantId);
    }
    if (window.RestoQRCache && restaurantId) {
      window.RestoQRCache.invalidatePrefix("top_restaurants_v2:");
      window.RestoQRCache.invalidatePrefix("restaurants_page_v2:");
    }

    return Boolean(data);
  }

  async function fetchTableExactCount(tableName, { signal, endpointBase, ui, extraQuery = "" }) {
    const { RestoQRFetchError } = window.RestoQRErrorReporter;
    const endpoint = `${endpointBase}/${tableName}?select=id${extraQuery ? `&${extraQuery}` : ""}`;
    const response = await fetch(endpoint, {
      method: "HEAD",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Prefer: "count=exact"
      },
      signal
    });

    if (!response.ok) {
      throw new RestoQRFetchError({
        code: `HTTP_${response.status}`,
        userMessage: ui.statsLoadErrorGeneric,
        developerMessage: `Supabase HEAD count query on "${tableName}" failed with HTTP ${response.status} (${response.statusText}).`,
        status: response.status,
        endpoint
      });
    }

    const contentRange = response.headers.get("content-range");
    const match = contentRange && contentRange.match(/\/(\d+)$/);
    if (!match) {
      throw new RestoQRFetchError({
        code: "INVALID_COUNT_HEADER",
        userMessage: ui.statsLoadErrorGeneric,
        developerMessage: `Missing or unparseable Content-Range header for "${tableName}" count query. Received: ${JSON.stringify(contentRange)}`,
        status: response.status,
        endpoint,
        details: { tableName, contentRange }
      });
    }

    return Number(match[1]);
  }

  async function fetchHomeStats({ timeoutMs = 10000, forceRefresh = false } = {}) {
    const cacheKey = "home_stats";
    if (!forceRefresh && window.RestoQRCache) {
      const cached = window.RestoQRCache.get(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const { RestoQRFetchError } = window.RestoQRErrorReporter;
    const ui = uiStrings();
    const endpointBase = `${SUPABASE_URL}/rest/v1`;

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new RestoQRFetchError({
        code: "NETWORK_OFFLINE",
        userMessage: ui.statsLoadErrorOffline,
        developerMessage: "Browser reports navigator.onLine === false before fetching home stats from Supabase.",
        endpoint: endpointBase
      });
    }

    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timerId = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
    const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();

    try {
      const [restaurantsCount, menuItemsCount] = await Promise.all([
        fetchTableExactCount("restaurants", { signal: controller?.signal, endpointBase, ui }),
        fetchTableExactCount("menu_items", { signal: controller?.signal, endpointBase, ui, extraQuery: "is_visible=eq.true" })
      ]);
      const endedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
      const loadTimeSeconds = Math.max(0.01, (endedAt - startedAt) / 1000);

      const statsResult = {
        restaurantsCount,
        menuItemsCount,
        loadTimeSeconds
      };
      if (window.RestoQRCache) {
        window.RestoQRCache.set(cacheKey, statsResult);
      }
      return statsResult;
    } catch (error) {
      if (error instanceof RestoQRFetchError) {
        throw error;
      }
      if (error && error.name === "AbortError") {
        throw new RestoQRFetchError({
          code: "REQUEST_TIMEOUT",
          userMessage: ui.statsLoadErrorTimeout,
          developerMessage: `Supabase home stats request timed out after ${timeoutMs}ms.`,
          endpoint: endpointBase,
          cause: error
        });
      }
      throw new RestoQRFetchError({
        code: "NETWORK_ERROR",
        userMessage: ui.statsLoadErrorOffline,
        developerMessage: `Network or CORS error while fetching home stats from Supabase: ${error?.message || String(error)}`,
        endpoint: endpointBase,
        cause: error
      });
    } finally {
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    }
  }

  async function fetchUserFavorites(userId, { timeoutMs = 10000 } = {}) {
    if (!isUuid(userId)) {
      return { restaurants: [], dishes: [] };
    }
    const restEndpoint =
      `${SUPABASE_URL}/rest/v1/favorite_restaurants` +
      `?select=restaurant_id,created_at,restaurants(id,restaurant_name,restaurant_address,restaurant_logo_url,restaurant_description,opens_at,closes_at,created_at,comments(rating))` +
      `&user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc`;
    const dishEndpoint =
      `${SUPABASE_URL}/rest/v1/favorite_menu_items` +
      `?select=menu_item_id,created_at,menu_items(id,category_id,restaurant_id,name,description,price,image_urls,is_visible,discount,discount_percent,expires_at,ingredients,created_at,categories(name),restaurants(id,restaurant_name))` +
      `&user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc`;

    const [restRes, dishRes] = await Promise.all([
      fetchSupabaseJson(restEndpoint, { timeoutMs, userErrorMessage: "Could not load favorite restaurants." }),
      fetchSupabaseJson(dishEndpoint, { timeoutMs, userErrorMessage: "Could not load favorite dishes." })
    ]);

    const restaurants = (Array.isArray(restRes.data) ? restRes.data : [])
      .map((row) => {
        const restRow = row && row.restaurants ? (Array.isArray(row.restaurants) ? row.restaurants[0] : row.restaurants) : null;
        if (!restRow || !restRow.id) {
          return null;
        }
        const mapped = mapSupabaseRestaurantRow(restRow);
        return {
          id: mapped.id,
          imageUrl: mapped.imageUrl,
          name: mapped.name,
          link: `#menu/${encodeURIComponent(mapped.id)}`,
          address: mapped.address || "",
          description: mapped.description || mapped.category || "",
          category: mapped.category || "",
          rating: mapped.rating
        };
      })
      .filter(Boolean);

    const dishes = (Array.isArray(dishRes.data) ? dishRes.data : [])
      .map((row) => {
        const itemRow = row && row.menu_items ? (Array.isArray(row.menu_items) ? row.menu_items[0] : row.menu_items) : null;
        if (!itemRow || !itemRow.id) {
          return null;
        }
        const catObj = itemRow.categories ? (Array.isArray(itemRow.categories) ? itemRow.categories[0] : itemRow.categories) : null;
        const restObj = itemRow.restaurants ? (Array.isArray(itemRow.restaurants) ? itemRow.restaurants[0] : itemRow.restaurants) : null;
        const categoryMap = catObj && itemRow.category_id && catObj.name
          ? new Map([[itemRow.category_id, catObj.name]])
          : null;
        const mapped = mapSupabaseMenuItemRow(itemRow, categoryMap);
        const restaurantId = itemRow.restaurant_id || (restObj && restObj.id) || "";
        const restaurantName = (restObj && typeof restObj.restaurant_name === "string" ? restObj.restaurant_name.trim() : "") || "";
        return {
          id: mapped.id,
          restaurantId,
          imageUrl: mapped.imageUrl,
          title: mapped.name,
          price: mapped.price,
          oldPrice: mapped.oldPrice ?? null,
          restaurantName,
          description: mapped.description || "",
          category: (catObj && catObj.name) || mapped.category || "",
          detailsLink: restaurantId
            ? `#dish/${encodeURIComponent(restaurantId)}/${encodeURIComponent(mapped.id)}`
            : "#restaurants"
        };
      })
      .filter(Boolean);

    return { restaurants, dishes };
  }

  async function addUserFavoriteRestaurant(userId, restaurantId) {
    if (!isUuid(userId) || !isUuid(restaurantId)) {
      return false;
    }
    const endpoint = `${SUPABASE_URL}/rest/v1/favorite_restaurants`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${activeAccessToken || SUPABASE_PUBLISHABLE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify({ user_id: userId, restaurant_id: restaurantId })
    });
    return response.ok;
  }

  async function removeUserFavoriteRestaurant(userId, restaurantId) {
    if (!isUuid(userId) || !isUuid(restaurantId)) {
      return false;
    }
    const endpoint =
      `${SUPABASE_URL}/rest/v1/favorite_restaurants` +
      `?user_id=eq.${encodeURIComponent(userId)}&restaurant_id=eq.${encodeURIComponent(restaurantId)}`;
    const response = await fetch(endpoint, {
      method: "DELETE",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${activeAccessToken || SUPABASE_PUBLISHABLE_KEY}`,
        Prefer: "return=minimal"
      }
    });
    return response.ok;
  }

  async function addUserFavoriteMenuItem(userId, menuItemId) {
    if (!isUuid(userId) || !isUuid(menuItemId)) {
      return false;
    }
    const endpoint = `${SUPABASE_URL}/rest/v1/favorite_menu_items`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${activeAccessToken || SUPABASE_PUBLISHABLE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify({ user_id: userId, menu_item_id: menuItemId })
    });
    return response.ok;
  }

  async function removeUserFavoriteMenuItem(userId, menuItemId) {
    if (!isUuid(userId) || !isUuid(menuItemId)) {
      return false;
    }
    const endpoint =
      `${SUPABASE_URL}/rest/v1/favorite_menu_items` +
      `?user_id=eq.${encodeURIComponent(userId)}&menu_item_id=eq.${encodeURIComponent(menuItemId)}`;
    const response = await fetch(endpoint, {
      method: "DELETE",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${activeAccessToken || SUPABASE_PUBLISHABLE_KEY}`,
        Prefer: "return=minimal"
      }
    });
    return response.ok;
  }

  window.RestoQRSupabase = Object.freeze({
    SUPABASE_URL,
    isUuid,
    dedupeById,
    getServerNowMs,
    computeIsRestaurantOpenNow,
    getNextRestaurantHoursTransitionMs,
    formatRestaurantTime,
    formatRestaurantHours,
    pruneExpiredBannerList,
    pruneExpiredOfferList,
    pruneExpiredDishList,
    optimizeImageUrl: optimizeRemoteImageUrl,
    getAuthClient,
    getSupabaseSession,
    signUpWithEmailPassword,
    checkEmailExists,
    sendOtpEmail,
    verifyOtpCode,
    changePassword,
    deleteUserAccount,
    signInWithEmailPassword,
    getAccountProvidersByEmail,
    signInWithGoogle,
    signOutSupabase,
    loginCustomer,
    signInCustomer,
    fetchTopRatedRestaurants,
    fetchRestaurantsPage,
    fetchRestaurantMenuBundle,
    fetchRestaurantBanners,
    fetchRestaurantOffersPage,
    fetchMenuItemsPage,
    fetchRestaurantCommentsPage,
    submitRestaurantComment,
    updateRestaurantComment,
    deleteRestaurantComment,
    fetchHomeStats,
    fetchUserFavorites,
    addUserFavoriteRestaurant,
    removeUserFavoriteRestaurant,
    addUserFavoriteMenuItem,
    removeUserFavoriteMenuItem
  });
})();
