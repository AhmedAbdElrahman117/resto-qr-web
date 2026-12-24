import { RestoQRCache } from "@/lib/cache";
import { RestoQRFetchError } from "@/lib/error-reporter";
import { fetchSupabaseJson, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/client";
import { dedupeById, mapSupabaseRestaurantRow } from "@/lib/supabase/mappers";
import type { DirectorySortBy, HomeStats, Restaurant, SortOrder } from "@/types/domain";
import type { PaginatedResult } from "@/types/rpc";

export async function fetchTableExactCount(
  tableName: string,
  { signal, extraQuery }: { signal?: AbortSignal | null; extraQuery?: string } = {}
): Promise<number> {
  const query = `select=id${extraQuery ? `&${extraQuery}` : ""}`;
  const endpoint = `${SUPABASE_URL}/rest/v1/${tableName}?${query}`;
  const response = await fetch(endpoint, {
    method: "HEAD",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Prefer: "count=exact"
    },
    signal: signal ?? undefined
  });

  if (!response.ok) {
    throw new RestoQRFetchError({
      code: `HTTP_${response.status}`,
      developerMessage: `HEAD count failed for ${tableName} (${response.status})`,
      status: response.status,
      endpoint
    });
  }

  const contentRange = response.headers.get("content-range") || "";
  const match = contentRange.match(/\/(\d+)$/);
  if (!match) {
    throw new RestoQRFetchError({
      code: "INVALID_COUNT_HEADER",
      developerMessage: `Unparseable Content-Range header for "${tableName}": ${contentRange}`,
      status: response.status,
      endpoint
    });
  }
  return Number(match[1]);
}

export async function fetchHomeStats({
  timeoutMs = 10000,
  forceRefresh = false
}: { timeoutMs?: number; forceRefresh?: boolean } = {}): Promise<HomeStats & { loadTimeSeconds: number }> {
  const cacheKey = "home_stats";
  if (!forceRefresh) {
    const cached = RestoQRCache.get<{ restaurantsCount: number; menuItemsCount: number; loadTimeSeconds: number }>(
      cacheKey
    );
    if (cached) {
      return {
        restaurantCount: cached.restaurantsCount,
        dishCount: cached.menuItemsCount,
        loadTimeSeconds: cached.loadTimeSeconds
      };
    }
  }

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timerId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();

  try {
    const [restaurantsCount, menuItemsCount] = await Promise.all([
      fetchTableExactCount("restaurants", { signal: controller?.signal }),
      fetchTableExactCount("menu_items", { signal: controller?.signal, extraQuery: "is_visible=eq.true" })
    ]);
    const endedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    const loadTimeSeconds = Math.max(0.01, (endedAt - startedAt) / 1000);
    RestoQRCache.set(cacheKey, { restaurantsCount, menuItemsCount, loadTimeSeconds });
    return {
      restaurantCount: restaurantsCount,
      dishCount: menuItemsCount,
      loadTimeSeconds
    };
  } finally {
    if (timerId !== null) clearTimeout(timerId);
  }
}

export async function fetchTopRatedRestaurants({
  limit = 10,
  timeoutMs = 10000,
  forceRefresh = false
}: { limit?: number; timeoutMs?: number; forceRefresh?: boolean } = {}): Promise<Restaurant[]> {
  const cacheKey = `top_restaurants_v2:limit=${limit}`;
  if (!forceRefresh) {
    const cached = RestoQRCache.get<Restaurant[]>(cacheKey);
    if (cached) return cached;
  }

  const params = new URLSearchParams({
    select: "id,restaurant_name,restaurant_address,restaurant_logo_url,restaurant_description,opens_at,closes_at,created_at,comments(rating)",
    order: "created_at.desc,id.asc"
  });
  const endpoint = `${SUPABASE_URL}/rest/v1/restaurants?${params.toString()}`;
  const { data: rows, status } = await fetchSupabaseJson<Record<string, unknown>[]>(endpoint, { timeoutMs });

  if (!Array.isArray(rows)) {
    throw new RestoQRFetchError({
      code: "INVALID_PAYLOAD",
      developerMessage: `Expected array from restaurants endpoint, received ${typeof rows}`,
      status,
      endpoint
    });
  }

  const mapped = dedupeById(rows.map(mapSupabaseRestaurantRow))
    .sort(
      (a, b) =>
        (b.rating ?? 0) - (a.rating ?? 0) ||
        b.ratingCount - a.ratingCount ||
        Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
        a.id.localeCompare(b.id)
    )
    .slice(0, limit);

  RestoQRCache.set(cacheKey, mapped, RestoQRCache.FEATURED_RESTAURANTS_TTL_MS);
  return mapped;
}

export async function fetchRestaurantsPage({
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
  page?: number;
  pageSize?: number;
  sort?: DirectorySortBy;
  order?: SortOrder;
  search?: string;
  snapshotAt?: string | null;
  timeoutMs?: number;
  signal?: AbortSignal | null;
  forceRefresh?: boolean;
} = {}): Promise<PaginatedResult<Restaurant>> {
  const safePage = Math.max(1, Math.floor(page));
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const dir: SortOrder = order === "desc" ? "desc" : "asc";
  const trimmedSearch = search.trim();
  const cacheKey = `restaurants_page_v2:p=${safePage}:s=${safePageSize}:sort=${sort}:dir=${dir}:q=${trimmedSearch.toLowerCase()}`;

  if (!forceRefresh) {
    const cached = RestoQRCache.get<PaginatedResult<Restaurant>>(cacheKey);
    if (cached) return cached;
  }

  const offset = (safePage - 1) * safePageSize;

  if (sort === "rating") {
    const params = new URLSearchParams({
      select: "id,restaurant_name,restaurant_address,restaurant_logo_url,restaurant_description,opens_at,closes_at,created_at,comments(rating)",
      order: "restaurant_name.asc,id.asc"
    });
    if (trimmedSearch) {
      const sanitized = trimmedSearch.replace(/[*%]/g, "");
      if (sanitized) params.set("restaurant_name", `ilike.*${sanitized}*`);
    }
    const endpoint = `${SUPABASE_URL}/rest/v1/restaurants?${params.toString()}`;
    const { data: rows } = await fetchSupabaseJson<Record<string, unknown>[]>(endpoint, { timeoutMs, signal });
    const mul = dir === "desc" ? -1 : 1;
    const sorted = dedupeById((Array.isArray(rows) ? rows : []).map(mapSupabaseRestaurantRow)).sort(
      (a, b) =>
        ((a.rating ?? 0) - (b.rating ?? 0)) * mul ||
        a.name.localeCompare(b.name) ||
        a.id.localeCompare(b.id)
    );
    const totalCount = sorted.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
    const result: PaginatedResult<Restaurant> = {
      items: sorted.slice(offset, offset + safePageSize),
      totalCount,
      page: safePage,
      pageSize: safePageSize,
      totalPages
    };
    RestoQRCache.set(cacheKey, result);
    return result;
  }

  const orderClause = sort === "recent" ? `created_at.${dir}.nullslast,id.asc` : `restaurant_name.${dir},id.asc`;
  const params = new URLSearchParams({
    select: "id,restaurant_name,restaurant_address,restaurant_logo_url,restaurant_description,opens_at,closes_at,created_at,comments(rating)",
    order: orderClause,
    limit: String(safePageSize),
    offset: String(offset)
  });
  if (sort === "recent" && snapshotAt) {
    params.set("created_at", `lte.${snapshotAt}`);
  }
  if (trimmedSearch) {
    const sanitized = trimmedSearch.replace(/[*%]/g, "");
    if (sanitized) params.set("restaurant_name", `ilike.*${sanitized}*`);
  }

  const endpoint = `${SUPABASE_URL}/rest/v1/restaurants?${params.toString()}`;
  const { data: rows, headers } = await fetchSupabaseJson<Record<string, unknown>[]>(endpoint, {
    timeoutMs,
    signal,
    headers: { Prefer: "count=exact" }
  });
  const items = dedupeById((Array.isArray(rows) ? rows : []).map(mapSupabaseRestaurantRow));
  const contentRange = headers.get("content-range") || "";
  const match = contentRange.match(/\/(\d+)$/);
  const totalCount = match ? Number(match[1]) : offset + items.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize));
  const result: PaginatedResult<Restaurant> = {
    items,
    totalCount,
    page: safePage,
    pageSize: safePageSize,
    totalPages
  };
  RestoQRCache.set(cacheKey, result);
  return result;
}
