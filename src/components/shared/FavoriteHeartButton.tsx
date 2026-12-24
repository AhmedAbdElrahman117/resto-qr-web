"use client";

import { useRef } from "react";
import { useFavorites } from "@/providers/FavoritesProvider";
import { useI18n } from "@/providers/I18nProvider";
import { animateHeartPop } from "@/lib/animations";
import type { FavoriteDish, FavoriteRestaurant } from "@/types/favorites";

interface FavoriteHeartButtonProps {
  type: "restaurant" | "item";
  payload: FavoriteRestaurant | FavoriteDish;
  name: string;
  compact?: boolean;
  className?: string;
  id?: string;
}

export function FavoriteHeartButton({
  type,
  payload,
  name,
  compact = false,
  className = "",
  id
}: FavoriteHeartButtonProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { ui } = useI18n();
  const btnRef = useRef<HTMLButtonElement | null>(null);

  const active = isFavorite(type, payload.id);
  const ariaLabel = active
    ? typeof ui.favoritesRemoveAria === "function"
      ? ui.favoritesRemoveAria(name)
      : `Remove ${name} from favorites`
    : typeof ui.favoritesAddAria === "function"
      ? ui.favoritesAddAria(name)
      : `Add ${name} to favorites`;

  return (
    <button
      ref={btnRef}
      id={id}
      type="button"
      className={`${className || `card-favorite-btn${compact ? " card-favorite-btn-sm" : ""}`}${active ? " is-favorited" : ""}`}
      aria-pressed={active}
      aria-label={ariaLabel}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const toggled = toggleFavorite(type, payload);
        if (toggled || active) {
          animateHeartPop(btnRef.current);
        }
      }}
    >
      <svg className="heart-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M12 20.65l-1.35-1.23C5.4 14.66 2 11.57 2 7.8 2 4.72 4.42 2.3 7.5 2.3c1.74 0 3.41.81 4.5 2.09 1.09-1.28 2.76-2.09 4.5-2.09 3.08 0 5.5 2.42 5.5 5.5 0 3.77-3.4 6.86-8.65 11.63L12 20.65z" />
      </svg>
    </button>
  );
}
