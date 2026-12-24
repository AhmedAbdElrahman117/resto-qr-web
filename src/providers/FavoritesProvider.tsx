"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { STORAGE_KEYS } from "@/lib/constants/storage-keys";
import { RestoQRAnalytics } from "@/lib/analytics";
import {
  addUserFavoriteMenuItem,
  addUserFavoriteRestaurant,
  fetchUserFavorites,
  removeUserFavoriteMenuItem,
  removeUserFavoriteRestaurant
} from "@/lib/supabase/favorites";
import { useAuth } from "@/providers/AuthProvider";
import type { MenuItem, Restaurant } from "@/types/domain";
import type { FavoriteDish, FavoriteRestaurant } from "@/types/favorites";

interface FavoritesContextValue {
  favoriteRestaurants: FavoriteRestaurant[];
  favoriteDishes: FavoriteDish[];
  totalCount: number;
  isFavorite: (type: "restaurant" | "item", id: string) => boolean;
  toggleFavorite: (
    type: "restaurant" | "item",
    payload: FavoriteRestaurant | FavoriteDish
  ) => boolean;
  refreshFavoriteRestaurantsFromData: (restaurants: Restaurant[]) => void;
  refreshFavoriteDishesFromData: (items: MenuItem[], restaurantId?: string) => void;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

function loadStorage<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function saveStorage<T>(key: string, items: T[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore
  }
}

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user, openAccountLoginDialog } = useAuth();
  const pathname = usePathname();
  const [favoriteRestaurants, setFavoriteRestaurants] = useState<FavoriteRestaurant[]>([]);
  const [favoriteDishes, setFavoriteDishes] = useState<FavoriteDish[]>([]);
  const syncedUserIdRef = useRef<string | null>(null);

  const signedInCustomer = user && !user.isGuest && user.id ? user : null;

  useEffect(() => {
    setFavoriteRestaurants(loadStorage<FavoriteRestaurant>(STORAGE_KEYS.favoriteRestaurants));
    setFavoriteDishes(loadStorage<FavoriteDish>(STORAGE_KEYS.favoriteDishes));
  }, []);

  // Sync favorites from Supabase when a signed-in customer logs in; clear on logout
  useEffect(() => {
    if (!signedInCustomer) {
      if (syncedUserIdRef.current !== null) {
        syncedUserIdRef.current = null;
        setFavoriteRestaurants([]);
        setFavoriteDishes([]);
        saveStorage(STORAGE_KEYS.favoriteRestaurants, []);
        saveStorage(STORAGE_KEYS.favoriteDishes, []);
      }
      return;
    }

    const userId = signedInCustomer.id;
    if (syncedUserIdRef.current === userId) return;
    syncedUserIdRef.current = userId;

    void fetchUserFavorites(userId)
      .then(({ restaurants, dishes }) => {
        if (syncedUserIdRef.current !== userId) return;
        setFavoriteRestaurants(restaurants);
        setFavoriteDishes(dishes);
        saveStorage(STORAGE_KEYS.favoriteRestaurants, restaurants);
        saveStorage(STORAGE_KEYS.favoriteDishes, dishes);
      })
      .catch(() => {
        // Keep local cache on network error
      });
  }, [signedInCustomer]);

  const isFavorite = useCallback(
    (type: "restaurant" | "item", id: string): boolean => {
      if (!id) return false;
      return type === "restaurant"
        ? favoriteRestaurants.some((entry) => entry.id === id)
        : favoriteDishes.some((entry) => entry.id === id);
    },
    [favoriteRestaurants, favoriteDishes]
  );

  const toggleFavorite = useCallback(
    (type: "restaurant" | "item", payload: FavoriteRestaurant | FavoriteDish): boolean => {
      const id = payload.id;
      if (!id) return false;
      const currentlyFav = isFavorite(type, id);

      if (!currentlyFav && !signedInCustomer) {
        openAccountLoginDialog({
          reason: "favorite",
          returnRoute: pathname || "/"
        });
        return false;
      }

      const nextActive = !currentlyFav;
      if (type === "restaurant") {
        const restPayload = payload as FavoriteRestaurant;
        setFavoriteRestaurants((prev) => {
          const next = currentlyFav
            ? prev.filter((e) => e.id !== id)
            : [restPayload, ...prev.filter((e) => e.id !== id)];
          saveStorage(STORAGE_KEYS.favoriteRestaurants, next);
          return next;
        });
        if (nextActive) {
          RestoQRAnalytics.trackRestaurantFavorite(id);
          if (signedInCustomer) void addUserFavoriteRestaurant(signedInCustomer.id, id);
        } else {
          RestoQRAnalytics.cancelRestaurantFavorite(id);
          if (signedInCustomer) void removeUserFavoriteRestaurant(signedInCustomer.id, id);
        }
      } else {
        const dishPayload = payload as FavoriteDish;
        setFavoriteDishes((prev) => {
          const next = currentlyFav
            ? prev.filter((e) => e.id !== id)
            : [dishPayload, ...prev.filter((e) => e.id !== id)];
          saveStorage(STORAGE_KEYS.favoriteDishes, next);
          return next;
        });
        if (nextActive) {
          RestoQRAnalytics.trackDishFavorite(id, { restaurantId: dishPayload.restaurantId });
          if (signedInCustomer) void addUserFavoriteMenuItem(signedInCustomer.id, id);
        } else {
          RestoQRAnalytics.cancelDishFavorite(id);
          if (signedInCustomer) void removeUserFavoriteMenuItem(signedInCustomer.id, id);
        }
      }
      return nextActive;
    },
    [isFavorite, openAccountLoginDialog, pathname, signedInCustomer]
  );

  const refreshFavoriteRestaurantsFromData = useCallback((restaurants: Restaurant[]) => {
    if (!restaurants.length) return;
    const byId = new Map(restaurants.map((r) => [r.id, r]));
    setFavoriteRestaurants((prev) => {
      if (!prev.length) return prev;
      let changed = false;
      const next = prev.map((saved) => {
        const fresh = byId.get(saved.id);
        if (!fresh) return saved;
        const updated: FavoriteRestaurant = {
          ...saved,
          imageUrl: fresh.imageUrl || saved.imageUrl,
          name: fresh.name || saved.name,
          link: `/menu/${encodeURIComponent(saved.id)}`,
          address: fresh.address ?? saved.address,
          description: fresh.description || fresh.category || saved.description,
          category: fresh.category || saved.category,
          rating: fresh.rating ?? saved.rating
        };
        if (JSON.stringify(updated) !== JSON.stringify(saved)) {
          changed = true;
          return updated;
        }
        return saved;
      });
      if (changed) saveStorage(STORAGE_KEYS.favoriteRestaurants, next);
      return changed ? next : prev;
    });
  }, []);

  const refreshFavoriteDishesFromData = useCallback((items: MenuItem[], restaurantId = "") => {
    if (!items.length) return;
    const byId = new Map(items.map((i) => [i.id, i]));
    setFavoriteDishes((prev) => {
      if (!prev.length) return prev;
      let changed = false;
      const next = prev.map((saved) => {
        const fresh = byId.get(saved.id);
        if (!fresh) return saved;
        const resolvedRestId = restaurantId || saved.restaurantId;
        const updated: FavoriteDish = {
          ...saved,
          restaurantId: resolvedRestId,
          imageUrl: fresh.imageUrl || saved.imageUrl,
          title: fresh.name || saved.title,
          price: fresh.price,
          oldPrice: fresh.oldPrice ?? null,
          description: fresh.description ?? saved.description,
          detailsLink: resolvedRestId
            ? `/dish/${encodeURIComponent(resolvedRestId)}/${encodeURIComponent(saved.id)}`
            : saved.detailsLink
        };
        if (JSON.stringify(updated) !== JSON.stringify(saved)) {
          changed = true;
          return updated;
        }
        return saved;
      });
      if (changed) saveStorage(STORAGE_KEYS.favoriteDishes, next);
      return changed ? next : prev;
    });
  }, []);

  const value = useMemo<FavoritesContextValue>(
    () => ({
      favoriteRestaurants,
      favoriteDishes,
      totalCount: favoriteRestaurants.length + favoriteDishes.length,
      isFavorite,
      toggleFavorite,
      refreshFavoriteRestaurantsFromData,
      refreshFavoriteDishesFromData
    }),
    [
      favoriteRestaurants,
      favoriteDishes,
      isFavorite,
      toggleFavorite,
      refreshFavoriteRestaurantsFromData,
      refreshFavoriteDishesFromData
    ]
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites(): FavoritesContextValue {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error("useFavorites must be used within a FavoritesProvider");
  return ctx;
}
