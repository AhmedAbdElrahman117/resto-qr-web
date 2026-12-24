"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/providers/I18nProvider";
import { useAuth } from "@/providers/AuthProvider";
import { useFavorites } from "@/providers/FavoritesProvider";
import { useCart } from "@/providers/CartProvider";
import { formatCurrency, formatNumber, formatRating, getItemDiscountPercent } from "@/lib/formatters";
import { animateExit, animateListEntrance } from "@/lib/animations";
import { DiscountRibbon } from "@/components/shared/DiscountRibbon";
import { QuantityControl } from "@/components/shared/QuantityControl";

export default function FavoritesPage() {
  const { ui, meta } = useI18n();
  const { user, saveAuthReturnRoute } = useAuth();
  const { favoriteRestaurants, favoriteDishes, toggleFavorite } = useFavorites();
  const { getItemQuantity, addItem, setItemQuantity } = useCart();

  const [activeTab, setActiveTab] = useState<"restaurants" | "dishes">("restaurants");
  const gridRef = useRef<HTMLElement | null>(null);
  const isSignedIn = Boolean(user && !user.isGuest);

  useEffect(() => {
    document.title = `${ui.favoritesTitle || "Your Favorites"} — RestoQR`;
  }, [ui.favoritesTitle]);

  useEffect(() => {
    if (isSignedIn) {
      animateListEntrance(gridRef.current);
    }
  }, [activeTab, isSignedIn]);

  const activeList = activeTab === "restaurants" ? favoriteRestaurants : favoriteDishes;

  return (
    <main className="favorites-page" id="favorites-page">
      <div className="favorites-main">
        <header className="favorites-header">
          <div className="favorites-header-copy">
            <h1 className="favorites-title" id="favorites-title">
              {ui.favoritesTitle || "Your Favorites"}
            </h1>
            <p className="favorites-description" id="favorites-description">
              {ui.favoritesDescription ||
                "Quickly revisit saved restaurants and dishes, add them to your cart, or update your list."}
            </p>
          </div>

          {isSignedIn && (
            <div className="favorites-tabs" role="tablist" aria-label="Favorite categories">
              <button
                className={`favorites-tab${activeTab === "restaurants" ? " is-active" : ""}`}
                type="button"
                role="tab"
                aria-selected={activeTab === "restaurants"}
                onClick={() => setActiveTab("restaurants")}
              >
                <span className="material-symbols-outlined" aria-hidden="true">storefront</span>
                <span>{ui.favoritesTabRestaurants || "Restaurants"}</span>
                <span className="favorites-tab-count">
                  {formatNumber(favoriteRestaurants.length, meta.locale)}
                </span>
              </button>
              <button
                className={`favorites-tab${activeTab === "dishes" ? " is-active" : ""}`}
                type="button"
                role="tab"
                aria-selected={activeTab === "dishes"}
                onClick={() => setActiveTab("dishes")}
              >
                <span className="material-symbols-outlined" aria-hidden="true">ramen_dining</span>
                <span>{ui.favoritesTabDishes || "Dishes"}</span>
                <span className="favorites-tab-count">
                  {formatNumber(favoriteDishes.length, meta.locale)}
                </span>
              </button>
            </div>
          )}
        </header>

        {!isSignedIn ? (
          <section className="favorites-auth-gate" aria-labelledby="favorites-auth-gate-title">
            <div className="favorites-empty-icon favorites-auth-gate-icon" aria-hidden="true">
              <svg className="heart-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M12 20.65l-1.35-1.23C5.4 14.66 2 11.57 2 7.8 2 4.72 4.42 2.3 7.5 2.3c1.74 0 3.41.81 4.5 2.09 1.09-1.28 2.76-2.09 4.5-2.09 3.08 0 5.5 2.42 5.5 5.5 0 3.77-3.4 6.86-8.65 11.63L12 20.65z" />
              </svg>
            </div>
            <h2 className="favorites-empty-title" id="favorites-auth-gate-title">
              {ui.favoritesAuthGateTitle || "Log in to view your favorites"}
            </h2>
            <p className="favorites-empty-description">
              {ui.favoritesAuthGateDescription ||
                "Log in to save your favorite restaurants and dishes and access them anytime."}
            </p>
            <Link
              className="primary-action favorites-auth-gate-action"
              href="/login"
              onClick={() => saveAuthReturnRoute("/favorites")}
            >
              {ui.favoritesGoToLogin || "Go to Login"}
            </Link>
          </section>
        ) : activeList.length === 0 ? (
          <section className="favorites-empty-state" aria-labelledby="favorites-empty-title">
            <div className="favorites-empty-icon" aria-hidden="true">
              <svg className="heart-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M12 20.65l-1.35-1.23C5.4 14.66 2 11.57 2 7.8 2 4.72 4.42 2.3 7.5 2.3c1.74 0 3.41.81 4.5 2.09 1.09-1.28 2.76-2.09 4.5-2.09 3.08 0 5.5 2.42 5.5 5.5 0 3.77-3.4 6.86-8.65 11.63L12 20.65z" />
              </svg>
            </div>
            <h2 className="favorites-empty-title" id="favorites-empty-title">
              {activeTab === "restaurants"
                ? ui.favoritesEmptyRestaurantsTitle || "No favorite restaurants yet"
                : ui.favoritesEmptyDishesTitle || "No favorite dishes yet"}
            </h2>
            <p className="favorites-empty-description">
              {activeTab === "restaurants"
                ? ui.favoritesEmptyRestaurantsDescription ||
                  "Tap the heart icon on any restaurant card to save it here for quick access."
                : ui.favoritesEmptyDishesDescription ||
                  "Tap the heart icon on any dish to keep it handy for your next order."}
            </p>
            <Link className="primary-action favorites-empty-action" href="/restaurants">
              {ui.browseRestaurants || "Browse Restaurants"}
            </Link>
          </section>
        ) : (
          <section ref={gridRef} className="favorites-grid" id="favorites-grid" aria-live="polite">
            {activeTab === "restaurants"
              ? favoriteRestaurants.map((rest) => {
                  const href = `/menu/${encodeURIComponent(rest.id)}`;
                  return (
                    <article key={rest.id} className="favorites-card favorites-restaurant-card" data-favorite-card-id={rest.id}>
                      <Link className="favorites-card-main favorites-card-link" href={href}>
                        <div className="favorites-card-media">
                          <img
                            className="favorites-card-image"
                            src={rest.imageUrl || "/assets/figma/hero.webp"}
                            alt={rest.name}
                            loading="lazy"
                          />
                        </div>
                        <div className="favorites-card-header">
                          <div className="favorites-card-heading">
                            <h2 className="favorites-card-title" dir="auto">{rest.name}</h2>
                            {(rest.address || rest.category) && (
                              <p className="favorites-card-subtitle" dir="auto">
                                {rest.address || rest.category}
                              </p>
                            )}
                          </div>
                          {rest.rating !== null && (
                            <span className="favorites-rating-badge">
                              <span className="material-symbols-outlined" aria-hidden="true">star</span>
                              {formatRating(rest.rating, meta.locale)}
                            </span>
                          )}
                        </div>
                        {(rest.description || rest.address) && (
                          <p className="favorites-card-description" dir="auto">
                            {rest.description || rest.address}
                          </p>
                        )}
                      </Link>
                      <div className="favorites-card-footer favorites-restaurant-footer">
                        <Link className="favorites-visit-btn" href={href}>
                          <span>{ui.favoritesVisit || "Visit"}</span>
                          <span className="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
                        </Link>
                        <button
                          type="button"
                          className="favorites-remove-btn"
                          onClick={(e) => {
                            const card = e.currentTarget.closest(".favorites-card");
                            animateExit(card, () => toggleFavorite("restaurant", rest));
                          }}
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">delete</span>
                          <span>{ui.removeLabel || "Remove"}</span>
                        </button>
                      </div>
                    </article>
                  );
                })
              : favoriteDishes.map((dish) => {
                  const qty = getItemQuantity(dish.id);
                  const discountPct = getItemDiscountPercent({
                    price: dish.price,
                    oldPrice: dish.oldPrice
                  });
                  const detailsHref = dish.restaurantId
                    ? `/dish/${encodeURIComponent(dish.restaurantId)}/${encodeURIComponent(dish.id)}`
                    : "/restaurants";

                  return (
                    <article key={dish.id} className="favorites-card favorites-dish-card" data-favorite-card-id={dish.id}>
                      <div className="favorites-card-main">
                        <div className="favorites-card-media">
                          <img
                            className="favorites-card-image"
                            src={dish.imageUrl || "/assets/figma/hero.webp"}
                            alt={dish.title}
                            loading="lazy"
                          />
                          <DiscountRibbon percent={discountPct} />
                        </div>

                        <div className="favorites-card-header">
                          <div className="favorites-card-heading">
                            <h2 className="favorites-card-title" dir="auto">{dish.title}</h2>
                            {dish.restaurantName && (
                              <p className="favorites-card-restaurant" dir="auto">{dish.restaurantName}</p>
                            )}
                          </div>
                          <span className="favorites-dish-price-group">
                            {Number.isFinite(dish.oldPrice) && (dish.oldPrice ?? 0) > dish.price && (
                              <span className="favorites-dish-old-price">
                                {formatCurrency(dish.oldPrice!)}
                              </span>
                            )}
                            <span className="favorites-dish-price">{formatCurrency(dish.price)}</span>
                          </span>
                        </div>
                        {dish.description && (
                          <p className="favorites-card-description" dir="auto">{dish.description}</p>
                        )}
                      </div>

                      <div className="favorites-card-footer favorites-dish-footer">
                        <div className="favorites-dish-actions-row">
                          <div className="favorites-dish-cart-slot" data-fav-cart-slot={dish.id}>
                            <QuantityControl
                              variant="favorites"
                              itemName={dish.title}
                              quantity={qty}
                              onAdd={() =>
                                addItem({
                                  id: dish.id,
                                  restaurantId: dish.restaurantId,
                                  restaurantName: dish.restaurantName,
                                  name: dish.title,
                                  category: dish.category || "Menu",
                                  unitPrice: dish.price,
                                  imageUrl: dish.imageUrl,
                                  imageAlt: dish.title
                                })
                              }
                              onIncrement={() => setItemQuantity(dish.id, qty + 1)}
                              onDecrement={() => setItemQuantity(dish.id, qty - 1)}
                              onRemove={() => setItemQuantity(dish.id, 0)}
                            />
                          </div>
                          <Link className="favorites-details-btn" href={detailsHref}>
                            <span className="material-symbols-outlined" aria-hidden="true">visibility</span>
                            <span>{ui.showDetails || "Show Details"}</span>
                          </Link>
                        </div>
                        <button
                          type="button"
                          className="favorites-remove-btn favorites-remove-btn-full"
                          onClick={(e) => {
                            const card = e.currentTarget.closest(".favorites-card");
                            animateExit(card, () => toggleFavorite("item", dish));
                          }}
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">delete</span>
                          <span>{ui.removeLabel || "Remove"}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
          </section>
        )}
      </div>
    </main>
  );
}
