import {
  fetchSupabaseJson,
  getActiveAccessToken,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL
} from "@/lib/supabase/client";
import { mapSupabaseMenuItemRow, mapSupabaseRestaurantRow } from "@/lib/supabase/mappers";
import { isUuid } from "@/lib/url-safety";
import type { FavoriteDish, FavoriteRestaurant } from "@/types/favorites";

export async function fetchUserFavorites(
  userId: string,
  { timeoutMs = 10000 }: { timeoutMs?: number } = {}
): Promise<{ restaurants: FavoriteRestaurant[]; dishes: FavoriteDish[] }> {
  if (!isUuid(userId)) return { restaurants: [], dishes: [] };

  const restEndpoint =
    `${SUPABASE_URL}/rest/v1/favorite_restaurants` +
    `?select=restaurant_id,created_at,restaurants(id,restaurant_name,restaurant_address,restaurant_logo_url,restaurant_description,opens_at,closes_at,created_at,comments(rating))` +
    `&user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc`;
  const dishEndpoint =
    `${SUPABASE_URL}/rest/v1/favorite_menu_items` +
    `?select=menu_item_id,created_at,menu_items(id,category_id,restaurant_id,name,description,price,image_urls,is_visible,discount,discount_percent,expires_at,ingredients,created_at,categories(name),restaurants(id,restaurant_name))` +
    `&user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc`;

  const [restRes, dishRes] = await Promise.all([
    fetchSupabaseJson<Record<string, unknown>[]>(restEndpoint, { timeoutMs }),
    fetchSupabaseJson<Record<string, unknown>[]>(dishEndpoint, { timeoutMs })
  ]);

  const restaurants: FavoriteRestaurant[] = (Array.isArray(restRes.data) ? restRes.data : [])
    .map((row): FavoriteRestaurant | null => {
      const raw = row?.restaurants;
      const restRow = (Array.isArray(raw) ? raw[0] : raw) as Record<string, unknown> | undefined;
      if (!restRow || !restRow.id) return null;
      const mapped = mapSupabaseRestaurantRow(restRow);
      return {
        id: mapped.id,
        imageUrl: mapped.imageUrl,
        name: mapped.name,
        link: `/menu/${encodeURIComponent(mapped.id)}`,
        address: mapped.address || "",
        description: mapped.description || mapped.category || "",
        category: mapped.category || "",
        rating: mapped.rating
      };
    })
    .filter((x): x is FavoriteRestaurant => x !== null);

  const dishes: FavoriteDish[] = (Array.isArray(dishRes.data) ? dishRes.data : [])
    .map((row): FavoriteDish | null => {
      const raw = row?.menu_items;
      const itemRow = (Array.isArray(raw) ? raw[0] : raw) as Record<string, unknown> | undefined;
      if (!itemRow || !itemRow.id) return null;
      const catRaw = itemRow.categories;
      const catObj = (Array.isArray(catRaw) ? catRaw[0] : catRaw) as Record<string, unknown> | undefined;
      const restRaw = itemRow.restaurants;
      const restObj = (Array.isArray(restRaw) ? restRaw[0] : restRaw) as Record<string, unknown> | undefined;
      const catMap =
        catObj?.name && typeof itemRow.category_id === "string"
          ? new Map([[itemRow.category_id, String(catObj.name)]])
          : undefined;
      const mapped = mapSupabaseMenuItemRow(itemRow, catMap);
      const restaurantId = String(itemRow.restaurant_id || restObj?.id || "");
      const restaurantName = typeof restObj?.restaurant_name === "string" ? restObj.restaurant_name.trim() : "";
      return {
        id: mapped.id,
        restaurantId,
        imageUrl: mapped.imageUrl,
        title: mapped.name,
        price: mapped.price,
        oldPrice: mapped.oldPrice ?? null,
        restaurantName,
        description: mapped.description || "",
        category: (typeof catObj?.name === "string" ? catObj.name : "") || mapped.category || "",
        detailsLink: restaurantId
          ? `/dish/${encodeURIComponent(restaurantId)}/${encodeURIComponent(mapped.id)}`
          : "/restaurants"
      };
    })
    .filter((x): x is FavoriteDish => x !== null);

  return { restaurants, dishes };
}

export async function addUserFavoriteRestaurant(userId: string, restaurantId: string): Promise<boolean> {
  if (!isUuid(userId) || !isUuid(restaurantId)) return false;
  const response = await fetch(`${SUPABASE_URL}/rest/v1/favorite_restaurants`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${getActiveAccessToken() || SUPABASE_PUBLISHABLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify({ user_id: userId, restaurant_id: restaurantId })
  });
  return response.ok;
}

export async function removeUserFavoriteRestaurant(userId: string, restaurantId: string): Promise<boolean> {
  if (!isUuid(userId) || !isUuid(restaurantId)) return false;
  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/favorite_restaurants?user_id=eq.${encodeURIComponent(userId)}&restaurant_id=eq.${encodeURIComponent(restaurantId)}`,
    {
      method: "DELETE",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${getActiveAccessToken() || SUPABASE_PUBLISHABLE_KEY}`,
        Prefer: "return=minimal"
      }
    }
  );
  return response.ok;
}

export async function addUserFavoriteMenuItem(userId: string, menuItemId: string): Promise<boolean> {
  if (!isUuid(userId) || !isUuid(menuItemId)) return false;
  const response = await fetch(`${SUPABASE_URL}/rest/v1/favorite_menu_items`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${getActiveAccessToken() || SUPABASE_PUBLISHABLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify({ user_id: userId, menu_item_id: menuItemId })
  });
  return response.ok;
}

export async function removeUserFavoriteMenuItem(userId: string, menuItemId: string): Promise<boolean> {
  if (!isUuid(userId) || !isUuid(menuItemId)) return false;
  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/favorite_menu_items?user_id=eq.${encodeURIComponent(userId)}&menu_item_id=eq.${encodeURIComponent(menuItemId)}`,
    {
      method: "DELETE",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${getActiveAccessToken() || SUPABASE_PUBLISHABLE_KEY}`,
        Prefer: "return=minimal"
      }
    }
  );
  return response.ok;
}
