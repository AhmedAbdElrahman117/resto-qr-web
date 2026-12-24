import { RestoQRCache, RestoQRRestaurantCache } from "@/lib/cache";
import { RestoQRFetchError } from "@/lib/error-reporter";
import { fetchSupabaseJson, SUPABASE_URL } from "@/lib/supabase/client";
import { syncServerClock } from "@/lib/supabase/clock";
import { pruneExpiredBannerList, pruneExpiredDishList, pruneExpiredOfferList } from "@/lib/supabase/expiry";
import {
  dedupeById,
  mapSupabaseBannerRow,
  mapSupabaseCommentRow,
  mapSupabaseMenuItemRow,
  mapSupabaseOfferRow,
  mapSupabaseRestaurantRow,
  normalizeAssetUrl
} from "@/lib/supabase/mappers";
import { fetchTableExactCount } from "@/lib/supabase/restaurants";
import { isUuid } from "@/lib/url-safety";
import type {
  MenuBanner,
  MenuCategory,
  MenuItem,
  MenuSortBy,
  MenuTheme,
  RestaurantComment,
  RestaurantMenuBundle,
  SortOrder
} from "@/types/domain";
import type { PaginatedResult, RpcEnvelope } from "@/types/rpc";

export async function fetchRestaurantMenuBundle(
  restaurantId: string,
  {
    timeoutMs = 10000,
    signal = null,
    forceRefresh = false,
    guestId = null,
    offersLabel = "Offers"
  }: {
    timeoutMs?: number;
    signal?: AbortSignal | null;
    forceRefresh?: boolean;
    guestId?: string | null;
    offersLabel?: string;
  } = {}
): Promise<RestaurantMenuBundle | null> {
  if (!isUuid(restaurantId)) return null;

  if (!forceRefresh) {
    const cached = RestoQRRestaurantCache.getRestaurant(restaurantId);
    if (cached?.details) {
      return {
        ...cached.details,
        banners: pruneExpiredBannerList(cached.details.banners),
        offers: pruneExpiredOfferList(cached.details.offers),
        items: pruneExpiredDishList(cached.details.items)
      };
    }
  }

  const endpoint = `${SUPABASE_URL}/rest/v1/rpc/get_restaurant_details`;
  const { data: envelope } = await fetchSupabaseJson<RpcEnvelope<Record<string, unknown>>>(endpoint, {
    method: "POST",
    body: {
      p_restaurant_id: restaurantId,
      p_comments_limit: 20,
      ...(guestId && isUuid(guestId) ? { p_guest_id: guestId } : {})
    },
    timeoutMs,
    signal
  });

  if (!envelope || typeof envelope !== "object") {
    throw new RestoQRFetchError({
      code: "INVALID_PAYLOAD",
      developerMessage: `Invalid response from get_restaurant_details for ${restaurantId}`,
      endpoint
    });
  }

  if (envelope.ok === false) {
    if (envelope.error?.code === "RESTAURANT_NOT_FOUND") {
      return null;
    }
    throw new RestoQRFetchError({
      code: envelope.error?.code || "RPC_ERROR",
      userMessage: envelope.error?.user_message || "Could not load this restaurant menu right now.",
      developerMessage: envelope.error?.developer_message || "get_restaurant_details returned ok=false",
      endpoint,
      details: envelope.error
    });
  }

  const payload = envelope.data;
  if (!payload || !payload.restaurant) return null;

  const serverNow = typeof payload.server_now === "string" ? payload.server_now : null;
  if (serverNow) syncServerClock(serverNow);

  const rawRest = payload.restaurant as Record<string, unknown>;
  const ratingSummary = (payload.rating_summary as Record<string, unknown> | undefined) ?? {};
  const restaurant = mapSupabaseRestaurantRow({
    ...rawRest,
    average_rating: ratingSummary.average_rating,
    rating_count: ratingSummary.rating_count
  });

  const rawMenu = payload.menu as Record<string, unknown> | null;
  const menuId = rawMenu && typeof rawMenu.id === "string" ? rawMenu.id : null;
  const theme = (rawMenu?.theme as MenuTheme | null) ?? null;

  const rawCategories = Array.isArray(payload.categories) ? (payload.categories as Record<string, unknown>[]) : [];
  const categoryLabelById = new Map<string, string>();
  const categories: MenuCategory[] = [];
  const allItems: MenuItem[] = [];

  for (const cat of rawCategories) {
    const id = String(cat.id || "");
    const label = typeof cat.name === "string" && cat.name.trim() ? cat.name.trim() : "Category";
    if (id) {
      categoryLabelById.set(id, label);
      categories.push({
        id,
        label,
        imageUrl: cat.image_url ? normalizeAssetUrl(String(cat.image_url), "") : null,
        itemsCount: Number(cat.items_count || 0)
      });
    }
    const catItems = Array.isArray(cat.items) ? (cat.items as Record<string, unknown>[]) : [];
    for (const rawItem of catItems) {
      allItems.push(mapSupabaseMenuItemRow({ ...rawItem, category_id: id }, categoryLabelById));
    }
  }

  const rawBanners = Array.isArray(payload.banners) ? (payload.banners as Record<string, unknown>[]) : [];
  const banners = pruneExpiredBannerList(dedupeById(rawBanners.map(mapSupabaseBannerRow)));

  const rawOffers = Array.isArray(payload.offers) ? (payload.offers as Record<string, unknown>[]) : [];
  const offers = pruneExpiredOfferList(
    dedupeById(rawOffers.map((row) => mapSupabaseOfferRow(row, offersLabel)))
  );

  const items = pruneExpiredDishList(dedupeById(allItems));

  const rawComments = Array.isArray(payload.recent_comments)
    ? (payload.recent_comments as Record<string, unknown>[])
    : [];
  const comments = dedupeById(
    rawComments.map((row) => mapSupabaseCommentRow({ ...row, restaurant_id: restaurantId }))
  );
  const totalComments = Number(ratingSummary.total_comments ?? comments.length);

  const bundle: RestaurantMenuBundle = {
    restaurantId,
    menuId,
    serverNow,
    restaurant,
    theme,
    categories,
    banners,
    offers,
    items,
    comments,
    totalComments
  };

  RestoQRRestaurantCache.patchRestaurant(restaurantId, {
    details: bundle,
    categories,
    banners
  });

  return bundle;
}

export async function fetchRestaurantOffersPage({
  restaurantId,
  page = 1,
  pageSize = 20,
  sort = "name",
  order = "asc",
  search = "",
  snapshotAt = null,
  timeoutMs = 10000,
  signal = null,
  forceRefresh = false,
  offersLabel = "Offers"
}: {
  restaurantId: string;
  page?: number;
  pageSize?: number;
  sort?: MenuSortBy;
  order?: SortOrder;
  search?: string;
  snapshotAt?: string | null;
  timeoutMs?: number;
  signal?: AbortSignal | null;
  forceRefresh?: boolean;
  offersLabel?: string;
}): Promise<PaginatedResult<MenuItem>> {
  const safePage = Math.max(1, Math.floor(page));
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const dir: SortOrder = order === "desc" ? "desc" : "asc";
  const trimmedSearch = search.trim();
  const queryKey = `p=${safePage}:s=${safePageSize}:sort=${sort}:dir=${dir}:q=${trimmedSearch.toLowerCase()}`;

  if (!forceRefresh) {
    const cached = RestoQRRestaurantCache.getSectionPage<PaginatedResult<MenuItem>>(restaurantId, "offers", queryKey);
    if (cached) {
      return { ...cached, items: pruneExpiredOfferList(cached.items) };
    }
  }

  const offset = (safePage - 1) * safePageSize;

  if (sort === "price") {
    const params = new URLSearchParams({
      select: "id,menu_id,restaurant_id,name,description,price,image_url,is_visible,starts_at,ends_at,created_at,offer_items(menu_items(id,name,price))",
      restaurant_id: `eq.${restaurantId}`,
      is_visible: "eq.true",
      order: "created_at.desc.nullslast,id.asc"
    });
    if (trimmedSearch) {
      const sanitized = trimmedSearch.replace(/[*%]/g, "");
      if (sanitized) params.set("name", `ilike.*${sanitized}*`);
    }
    const endpoint = `${SUPABASE_URL}/rest/v1/offers?${params.toString()}`;
    const { data: rows } = await fetchSupabaseJson<Record<string, unknown>[]>(endpoint, { timeoutMs, signal });
    const mul = dir === "desc" ? -1 : 1;
    const sorted = pruneExpiredOfferList(
      dedupeById((Array.isArray(rows) ? rows : []).map((row) => mapSupabaseOfferRow(row, offersLabel)))
    ).sort((a, b) => (a.price - b.price) * mul || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    const totalCount = sorted.length;
    const result: PaginatedResult<MenuItem> = {
      items: sorted.slice(offset, offset + safePageSize),
      totalCount,
      page: safePage,
      pageSize: safePageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / safePageSize))
    };
    RestoQRRestaurantCache.setSectionPage(restaurantId, "offers", queryKey, result);
    return result;
  }

  const orderClause = sort === "name" ? `name.${dir},id.asc` : `created_at.${dir}.nullslast,id.asc`;
  const params = new URLSearchParams({
    select: "id,menu_id,restaurant_id,name,description,price,image_url,is_visible,starts_at,ends_at,created_at,offer_items(menu_items(id,name,price))",
    restaurant_id: `eq.${restaurantId}`,
    is_visible: "eq.true",
    order: orderClause,
    limit: String(safePageSize),
    offset: String(offset)
  });
  if (sort === "recent" && snapshotAt) params.set("created_at", `lte.${snapshotAt}`);
  if (trimmedSearch) {
    const sanitized = trimmedSearch.replace(/[*%]/g, "");
    if (sanitized) params.set("name", `ilike.*${sanitized}*`);
  }

  const endpoint = `${SUPABASE_URL}/rest/v1/offers?${params.toString()}`;
  const { data: rows, headers } = await fetchSupabaseJson<Record<string, unknown>[]>(endpoint, {
    timeoutMs,
    signal,
    headers: { Prefer: "count=exact" }
  });
  const rawList = Array.isArray(rows) ? rows : [];
  const activeItems = pruneExpiredOfferList(
    dedupeById(rawList.map((row) => mapSupabaseOfferRow(row, offersLabel)))
  );
  const contentRange = headers.get("content-range") || "";
  const match = contentRange.match(/\/(\d+)$/);
  const rawTotal = match ? Number(match[1]) : offset + rawList.length;
  const totalCount = Math.max(activeItems.length, rawTotal - (rawList.length - activeItems.length));
  const result: PaginatedResult<MenuItem> = {
    items: activeItems,
    totalCount,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / safePageSize))
  };
  RestoQRRestaurantCache.setSectionPage(restaurantId, "offers", queryKey, result);
  return result;
}

export async function fetchMenuItemsPage({
  restaurantId,
  categoryId = "all",
  categories = [],
  page = 1,
  pageSize = 20,
  sort = "name",
  order = "asc",
  search = "",
  snapshotAt = null,
  timeoutMs = 10000,
  signal = null,
  forceRefresh = false
}: {
  restaurantId: string;
  categoryId?: string;
  categories?: MenuCategory[];
  page?: number;
  pageSize?: number;
  sort?: MenuSortBy;
  order?: SortOrder;
  search?: string;
  snapshotAt?: string | null;
  timeoutMs?: number;
  signal?: AbortSignal | null;
  forceRefresh?: boolean;
}): Promise<PaginatedResult<MenuItem>> {
  const safePage = Math.max(1, Math.floor(page));
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const dir: SortOrder = order === "desc" ? "desc" : "asc";
  const trimmedSearch = search.trim();
  const queryKey = `c=${categoryId}:o=0:p=${safePage}:s=${safePageSize}:sort=${sort}:dir=${dir}:q=${trimmedSearch.toLowerCase()}`;

  if (!forceRefresh) {
    const cached = RestoQRRestaurantCache.getSectionPage<PaginatedResult<MenuItem>>(restaurantId, "items", queryKey);
    if (cached) {
      return { ...cached, items: pruneExpiredDishList(cached.items) };
    }
  }

  const categoryLabelById = new Map<string, string>();
  categories.forEach((cat) => categoryLabelById.set(cat.id, cat.label));
  const offset = (safePage - 1) * safePageSize;

  if (sort === "price") {
    const params = new URLSearchParams({
      select: "id,category_id,restaurant_id,name,description,price,image_urls,is_visible,discount,discount_percent,expires_at,ingredients,created_at",
      restaurant_id: `eq.${restaurantId}`,
      is_visible: "eq.true",
      order: "name.asc,id.asc"
    });
    if (categoryId && categoryId !== "all" && isUuid(categoryId)) {
      params.set("category_id", `eq.${categoryId}`);
    }
    if (trimmedSearch) {
      const sanitized = trimmedSearch.replace(/[*%]/g, "");
      if (sanitized) params.set("name", `ilike.*${sanitized}*`);
    }
    const endpoint = `${SUPABASE_URL}/rest/v1/menu_items?${params.toString()}`;
    const { data: rows } = await fetchSupabaseJson<Record<string, unknown>[]>(endpoint, { timeoutMs, signal });
    const mul = dir === "desc" ? -1 : 1;
    const sorted = pruneExpiredDishList(
      dedupeById((Array.isArray(rows) ? rows : []).map((row) => mapSupabaseMenuItemRow(row, categoryLabelById)))
    ).sort((a, b) => (a.price - b.price) * mul || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    const totalCount = sorted.length;
    const result: PaginatedResult<MenuItem> = {
      items: sorted.slice(offset, offset + safePageSize),
      totalCount,
      page: safePage,
      pageSize: safePageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / safePageSize))
    };
    RestoQRRestaurantCache.setSectionPage(restaurantId, "items", queryKey, result);
    return result;
  }

  const orderClause = sort === "recent" ? `created_at.${dir}.nullslast,id.asc` : `name.${dir},id.asc`;
  const params = new URLSearchParams({
    select: "id,category_id,restaurant_id,name,description,price,image_urls,is_visible,discount,discount_percent,expires_at,ingredients,created_at",
    restaurant_id: `eq.${restaurantId}`,
    is_visible: "eq.true",
    order: orderClause,
    limit: String(safePageSize),
    offset: String(offset)
  });
  if (categoryId && categoryId !== "all" && isUuid(categoryId)) {
    params.set("category_id", `eq.${categoryId}`);
  }
  if (sort === "recent" && snapshotAt) params.set("created_at", `lte.${snapshotAt}`);
  if (trimmedSearch) {
    const sanitized = trimmedSearch.replace(/[*%]/g, "");
    if (sanitized) params.set("name", `ilike.*${sanitized}*`);
  }

  const endpoint = `${SUPABASE_URL}/rest/v1/menu_items?${params.toString()}`;
  const { data: rows, headers } = await fetchSupabaseJson<Record<string, unknown>[]>(endpoint, {
    timeoutMs,
    signal,
    headers: { Prefer: "count=exact" }
  });
  const items = pruneExpiredDishList(
    dedupeById((Array.isArray(rows) ? rows : []).map((row) => mapSupabaseMenuItemRow(row, categoryLabelById)))
  );
  const contentRange = headers.get("content-range") || "";
  const match = contentRange.match(/\/(\d+)$/);
  const totalCount = match ? Number(match[1]) : offset + items.length;
  const result: PaginatedResult<MenuItem> = {
    items,
    totalCount,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / safePageSize))
  };
  RestoQRRestaurantCache.setSectionPage(restaurantId, "items", queryKey, result);
  return result;
}

export async function fetchRestaurantCommentsPage({
  restaurantId,
  page = 1,
  pageSize = 20,
  guestId = null,
  timeoutMs = 10000,
  signal = null,
  forceRefresh = false
}: {
  restaurantId: string;
  page?: number;
  pageSize?: number;
  guestId?: string | null;
  timeoutMs?: number;
  signal?: AbortSignal | null;
  forceRefresh?: boolean;
}): Promise<PaginatedResult<RestaurantComment>> {
  const safePage = Math.max(1, Math.floor(page));
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const queryKey = `p=${safePage}:s=${safePageSize}:g=${guestId || ""}`;

  if (!forceRefresh) {
    const cached = RestoQRRestaurantCache.getSectionPage<PaginatedResult<RestaurantComment>>(
      restaurantId,
      "comments",
      queryKey
    );
    if (cached) return cached;
  }

  const offset = (safePage - 1) * safePageSize;
  const rpcEndpoint = `${SUPABASE_URL}/rest/v1/rpc/get_comments`;

  const [rpcResult, exactTotal] = await Promise.all([
    fetchSupabaseJson<Record<string, unknown>[]>(rpcEndpoint, {
      method: "POST",
      body: {
        p_restaurant_id: restaurantId,
        p_limit: safePageSize,
        p_offset: offset,
        p_guest_id: guestId && isUuid(guestId) ? guestId : null
      },
      timeoutMs,
      signal
    }),
    fetchTableExactCount("comments", {
      signal,
      extraQuery: `restaurant_id=eq.${encodeURIComponent(restaurantId)}`
    }).catch(() => null)
  ]);

  const rows = Array.isArray(rpcResult.data) ? rpcResult.data : [];
  const totalCount =
    typeof exactTotal === "number"
      ? exactTotal
      : rows.length < safePageSize
        ? offset + rows.length
        : offset + rows.length + 1;
  const result: PaginatedResult<RestaurantComment> = {
    items: dedupeById(rows.map(mapSupabaseCommentRow)),
    totalCount,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / safePageSize))
  };

  RestoQRRestaurantCache.setSectionPage(restaurantId, "comments", queryKey, result);
  return result;
}

export async function submitRestaurantComment({
  restaurantId,
  userName,
  userPhone = null,
  guestId = null,
  rating,
  comment,
  timeoutMs = 10000
}: {
  restaurantId: string;
  userName?: string | null;
  userPhone?: string | null;
  guestId?: string | null;
  rating: number;
  comment?: string;
  timeoutMs?: number;
}): Promise<RestaurantComment> {
  const endpoint = `${SUPABASE_URL}/rest/v1/rpc/add_comment`;
  const { data: rows } = await fetchSupabaseJson<Record<string, unknown> | Record<string, unknown>[]>(endpoint, {
    method: "POST",
    body: {
      p_restaurant_id: restaurantId,
      p_comment: String(comment || "").trim() || null,
      p_rating: Number(rating),
      p_user_name: String(userName || "").trim() || null,
      p_guest_id: guestId && isUuid(guestId) ? guestId : null,
      p_user_phone: String(userPhone || "").trim() || null
    },
    timeoutMs
  });
  const createdRow = Array.isArray(rows) ? rows[0] : rows;
  const mapped = mapSupabaseCommentRow((createdRow ?? {}) as Record<string, unknown>);
  RestoQRRestaurantCache.invalidateComments(restaurantId);
  RestoQRCache.invalidatePrefix("top_restaurants_v2:");
  RestoQRCache.invalidatePrefix("restaurants_page_v2:");
  return mapped;
}

export async function updateRestaurantComment({
  commentId,
  restaurantId,
  guestId = null,
  rating,
  comment,
  timeoutMs = 10000
}: {
  commentId: string | number;
  restaurantId: string;
  guestId?: string | null;
  rating: number;
  comment: string;
  timeoutMs?: number;
}): Promise<RestaurantComment> {
  const endpoint = `${SUPABASE_URL}/rest/v1/rpc/update_comment`;
  const { data: rows } = await fetchSupabaseJson<Record<string, unknown> | Record<string, unknown>[]>(endpoint, {
    method: "POST",
    body: {
      p_comment_id: Number(commentId),
      p_comment: comment.trim(),
      p_rating: Number(rating),
      p_guest_id: guestId && isUuid(guestId) ? guestId : null
    },
    timeoutMs
  });
  const updatedRow = Array.isArray(rows) ? rows[0] : rows;
  const mapped = mapSupabaseCommentRow((updatedRow ?? {}) as Record<string, unknown>);
  RestoQRRestaurantCache.invalidateComments(restaurantId);
  RestoQRCache.invalidatePrefix("top_restaurants_v2:");
  RestoQRCache.invalidatePrefix("restaurants_page_v2:");
  return mapped;
}

export async function deleteRestaurantComment({
  commentId,
  restaurantId,
  guestId = null,
  timeoutMs = 10000
}: {
  commentId: string | number;
  restaurantId: string;
  guestId?: string | null;
  timeoutMs?: number;
}): Promise<boolean> {
  const endpoint = `${SUPABASE_URL}/rest/v1/rpc/remove_comment`;
  await fetchSupabaseJson(endpoint, {
    method: "POST",
    body: {
      p_comment_id: Number(commentId),
      p_guest_id: guestId && isUuid(guestId) ? guestId : null
    },
    timeoutMs
  });
  RestoQRRestaurantCache.invalidateComments(restaurantId);
  RestoQRCache.invalidatePrefix("top_restaurants_v2:");
  RestoQRCache.invalidatePrefix("restaurants_page_v2:");
  return true;
}
