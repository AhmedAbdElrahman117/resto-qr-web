"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useI18n } from "@/providers/I18nProvider";
import { useTheme } from "@/providers/ThemeProvider";
import { useCart } from "@/providers/CartProvider";
import { useAuth } from "@/providers/AuthProvider";
import { useFavorites } from "@/providers/FavoritesProvider";
import { RestoQRRestaurantCache } from "@/lib/cache";
import { fetchRestaurantMenuBundle } from "@/lib/supabase/menu";
import { getServerNowMs } from "@/lib/supabase/clock";
import { formatCurrency, getItemDiscountPercent } from "@/lib/formatters";
import { DiscountRibbon } from "@/components/shared/DiscountRibbon";
import { FavoriteHeartButton } from "@/components/shared/FavoriteHeartButton";
import { QuantityControl } from "@/components/shared/QuantityControl";
import type { MenuItem, RestaurantMenuBundle } from "@/types/domain";

export default function DishDetailPage() {
  const params = useParams<{ restaurantId: string; itemId: string }>();
  const restaurantId = decodeURIComponent(params.restaurantId || "");
  const itemId = decodeURIComponent(params.itemId || "");

  const { ui } = useI18n();
  const { applyMenuTheme, menuThemeStyle, isMenuThemed } = useTheme();
  const { getItemQuantity, addItem, setItemQuantity } = useCart();
  const { user } = useAuth();
  const { favoriteDishes } = useFavorites();

  const [status, setStatus] = useState<"loading" | "ready" | "not_found">("loading");
  const [bundle, setBundle] = useState<RestaurantMenuBundle | null>(null);
  const [item, setItem] = useState<MenuItem | null>(null);
  const [justAddedQty, setJustAddedQty] = useState<number | null>(null);

  const reviewerId = user?.id ?? null;
  const offersLabelRef = useRef(ui.filterOffers || "Offers");
  const favoriteDishesRef = useRef(favoriteDishes);
  useEffect(() => {
    offersLabelRef.current = ui.filterOffers || "Offers";
  }, [ui.filterOffers]);
  useEffect(() => {
    favoriteDishesRef.current = favoriteDishes;
  }, [favoriteDishes]);

  // Hydrate bundle cleanly even on direct deep-link navigation (zero-flash on cache hit)
  useEffect(() => {
    let active = true;
    const cached = RestoQRRestaurantCache.getRestaurant(restaurantId)?.details;
    if (!cached) {
      setStatus("loading");
    }
    setJustAddedQty(null);

    const resolveFromFavoritesFallback = (fallbackData: RestaurantMenuBundle | null) => {
      const savedDish = favoriteDishesRef.current.find(
        (d) => d.id === itemId && (!restaurantId || d.restaurantId === restaurantId)
      );
      if (!savedDish) return null;
      const syntheticBundle: RestaurantMenuBundle = fallbackData || {
        restaurantId: savedDish.restaurantId || restaurantId,
        menuId: null,
        serverNow: null,
        restaurant: {
          id: savedDish.restaurantId || restaurantId,
          name: savedDish.restaurantName || "Restaurant",
          category: "",
          description: "",
          address: "",
          phone: "",
          phoneHref: "#",
          imageUrl: savedDish.imageUrl || "/assets/figma/hero.webp",
          imageAlt: savedDish.restaurantName || "Restaurant",
          rating: null,
          ratingCount: 0,
          menuUrl: null,
          latitude: null,
          longitude: null,
          directionsUrl: "https://www.google.com/maps",
          opensAt: null,
          closesAt: null,
          isOpenNow: null,
          isOpen: null,
          isFavorite: false,
          createdAt: new Date().toISOString()
        },
        theme: null,
        categories: savedDish.category
          ? [{ id: savedDish.category, label: savedDish.category, imageUrl: null, itemsCount: 1 }]
          : [],
        banners: [],
        offers: [],
        items: [],
        comments: [],
        totalComments: 0
      };
      const syntheticItem: MenuItem = {
        id: savedDish.id,
        name: savedDish.title,
        category: savedDish.category || "",
        price: savedDish.price,
        oldPrice: savedDish.oldPrice ?? null,
        discountPercent: null,
        description: savedDish.description || "",
        createdAt: new Date().toISOString(),
        expiresAt: null,
        imageUrl: savedDish.imageUrl || "/assets/figma/hero.webp",
        imageAlt: savedDish.title,
        isOffer: false,
        details: {
          categoryLabel: savedDish.category || "",
          prepTimeMinutes: { min: 10, max: 15 },
          calories: 480,
          ingredients: []
        }
      };
      return { syntheticBundle, syntheticItem };
    };

    void fetchRestaurantMenuBundle(restaurantId, {
      guestId: reviewerId,
      offersLabel: offersLabelRef.current
    })
      .then((data) => {
        if (!active) return;
        const found =
          data?.items.find((entry) => entry.id === itemId) ||
          data?.offers.find((entry) => entry.id === itemId) ||
          null;
        if (data && found) {
          applyMenuTheme(data.theme);
          setBundle(data);
          setItem(found);
          setStatus("ready");
          return;
        }
        const fallback = resolveFromFavoritesFallback(data);
        if (fallback) {
          applyMenuTheme(fallback.syntheticBundle.theme);
          setBundle(fallback.syntheticBundle);
          setItem(fallback.syntheticItem);
          setStatus("ready");
          return;
        }
        setStatus("not_found");
      })
      .catch(() => {
        if (!active) return;
        const fallback = resolveFromFavoritesFallback(null);
        if (fallback) {
          setBundle(fallback.syntheticBundle);
          setItem(fallback.syntheticItem);
          setStatus("ready");
        } else {
          setStatus("not_found");
        }
      });

    return () => {
      active = false;
    };
  }, [applyMenuTheme, itemId, restaurantId, reviewerId]);

  // Live discount expiry revert while viewing Dish Detail
  useEffect(() => {
    if (!item?.expiresAt) return;
    const expMs = Date.parse(item.expiresAt);
    if (!Number.isFinite(expMs)) return;
    const nowMs = getServerNowMs();
    const delay = expMs - nowMs;
    if (delay <= 0) {
      setItem((prev) =>
        prev
          ? {
              ...prev,
              price: Number.isFinite(prev.oldPrice) && (prev.oldPrice ?? 0) > 0 ? prev.oldPrice! : prev.price,
              oldPrice: null,
              discountPercent: null,
              expiresAt: null,
              isOffer: false
            }
          : prev
      );
      return;
    }
    const timer = setTimeout(() => {
      setItem((prev) =>
        prev
          ? {
              ...prev,
              price: Number.isFinite(prev.oldPrice) && (prev.oldPrice ?? 0) > 0 ? prev.oldPrice! : prev.price,
              oldPrice: null,
              discountPercent: null,
              expiresAt: null,
              isOffer: false
            }
          : prev
      );
    }, Math.min(delay + 150, 60 * 60 * 1000));
    return () => clearTimeout(timer);
  }, [item?.expiresAt]);

  useEffect(() => {
    if (item && bundle) {
      document.title = `${item.name} — ${bundle.restaurant.name} | RestoQR`;
    }
  }, [bundle, item]);

  const qty = item ? getItemQuantity(item.id) : 0;
  const discountPercent = useMemo(() => getItemDiscountPercent(item), [item]);

  if (status === "loading") {
    return (
      <main className="food-detail-page" id="food-detail-page">
        <div className="food-detail-main" aria-busy="true">
          <span
            className="shimmer-block shimmer-line"
            style={{ width: "160px", height: "20px", marginBottom: "24px" }}
            aria-hidden="true"
          />
          <section className="food-detail-layout food-detail-content" aria-hidden="true">
            <div className="food-detail-media">
              <div className="food-detail-media-inner">
                <div className="food-detail-image shimmer-block" style={{ aspectRatio: "4 / 3" }} />
              </div>
            </div>
            <div className="food-detail-copy">
              <div className="food-detail-meta">
                <span className="shimmer-block shimmer-line" style={{ width: "92px", height: "24px", borderRadius: "999px" }} />
              </div>
              <div className="food-detail-title-row">
                <span className="shimmer-block shimmer-line" style={{ width: "62%", height: "32px" }} />
                <span className="shimmer-block shimmer-line" style={{ width: "76px", height: "28px" }} />
              </div>
              <span className="shimmer-block shimmer-line" style={{ width: "100%", height: "16px", marginTop: "8px" }} />
              <span className="shimmer-block shimmer-line" style={{ width: "86%", height: "16px", marginTop: "6px" }} />
              <span className="shimmer-block shimmer-line" style={{ width: "58%", height: "16px", marginTop: "6px" }} />
              <div className="food-detail-order" style={{ marginTop: "24px" }}>
                <span className="shimmer-block" style={{ flex: 1, height: "48px", borderRadius: "12px" }} />
                <span className="shimmer-block" style={{ width: "48px", height: "48px", borderRadius: "12px" }} />
              </div>
            </div>
          </section>
        </div>
      </main>
    );
  }

  if (status === "not_found" || !item || !bundle) {
    return (
      <main className="food-detail-page" id="food-detail-page">
        <div className="food-detail-main">
          <Link className="food-detail-back" href={bundle ? `/menu/${encodeURIComponent(restaurantId)}` : "/restaurants"}>
            <span className="material-symbols-outlined" aria-hidden="true">arrow_back</span>
            <span>{bundle ? ui.dishUnavailableMenuLabel || "Back to Menu" : ui.browseRestaurants}</span>
          </Link>
          <section className="menu-unavailable food-detail-unavailable">
            <h1>{ui.dishNotFoundTitle || "Dish not found"}</h1>
            <p>{ui.dishNotFoundDescription || "We could not find this dish."}</p>
            <Link
              className="primary-action"
              href={bundle ? `/menu/${encodeURIComponent(restaurantId)}` : "/restaurants"}
            >
              {bundle ? ui.dishUnavailableMenuLabel || "Back to Menu" : ui.browseRestaurants}
            </Link>
          </section>
        </div>
      </main>
    );
  }

  const hasOldPrice = Number.isFinite(item.oldPrice) && (item.oldPrice ?? 0) > item.price;
  const categoryLabel =
    item.details?.categoryLabel ||
    bundle.categories.find((c) => c.id === item.category)?.label ||
    item.category;

  const handleAdd = () => {
    const nextQty = addItem({
      id: item.id,
      restaurantId: bundle.restaurantId,
      restaurantName: bundle.restaurant.name,
      name: item.name,
      category: categoryLabel,
      unitPrice: item.price,
      imageUrl: item.imageUrl,
      imageAlt: item.imageAlt,
      menuId: bundle.menuId,
      offerId: item.offerId
    });
    setJustAddedQty(nextQty);
  };

  return (
    <main
      className="food-detail-page"
      id="food-detail-page"
      data-menu-themed={isMenuThemed ? "true" : undefined}
      style={menuThemeStyle}
    >
      <div className="food-detail-main">
        <Link className="food-detail-back" href={`/menu/${encodeURIComponent(bundle.restaurantId)}`}>
          <span className="material-symbols-outlined" aria-hidden="true">arrow_back</span>
          <span>
            {typeof ui.backToRestaurantMenu === "function"
              ? ui.backToRestaurantMenu(bundle.restaurant.name)
              : `Back to ${bundle.restaurant.name} Menu`}
          </span>
        </Link>

        <section className="food-detail-layout food-detail-content" aria-labelledby="food-detail-title">
          <div className="food-detail-media">
            <div className="food-detail-media-inner">
              <img className="food-detail-image" src={item.imageUrl} alt={item.imageAlt} />
              <DiscountRibbon percent={discountPercent} detail />
            </div>
          </div>

          <div className="food-detail-copy">
            <div className="food-detail-meta">
              <span className="food-detail-category">{categoryLabel}</span>
            </div>

            <div className="food-detail-title-row">
              <h1 className="food-detail-title" id="food-detail-title" dir="auto">
                {item.name}
              </h1>
              <span className="food-detail-price" id="food-detail-price">
                {hasOldPrice && <span className="food-detail-old-price">{formatCurrency(item.oldPrice!)}</span>}
                {formatCurrency(item.price)}
              </span>
            </div>

            <p className="food-detail-description" dir="auto">{item.description}</p>

            {item.details?.ingredients && item.details.ingredients.length > 0 && (
              <section className="food-detail-ingredients" aria-labelledby="food-detail-ingredients-title">
                <h2 id="food-detail-ingredients-title">{ui.ingredientsTitle || "Ingredients"}</h2>
                <ul className="food-detail-ingredient-list">
                  {item.details.ingredients.map((ing) => (
                    <li key={ing.id} className="food-detail-ingredient">
                      {ing.name}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="food-detail-order">
              <div className="food-detail-order-control">
                <QuantityControl
                  variant="detail"
                  itemName={item.name}
                  quantity={qty}
                  onAdd={handleAdd}
                  onIncrement={() => {
                    setItemQuantity(item.id, qty + 1);
                    setJustAddedQty(qty + 1);
                  }}
                  onDecrement={() => {
                    setItemQuantity(item.id, qty - 1);
                    if (qty - 1 <= 0) setJustAddedQty(null);
                  }}
                  onRemove={() => {
                    setItemQuantity(item.id, 0);
                    setJustAddedQty(null);
                  }}
                />
              </div>

              <FavoriteHeartButton
                id="food-detail-favorite"
                className="food-detail-favorite"
                type="item"
                name={item.name}
                payload={{
                  id: item.id,
                  restaurantId: bundle.restaurantId,
                  imageUrl: item.imageUrl,
                  title: item.name,
                  price: item.price,
                  oldPrice: item.oldPrice ?? null,
                  restaurantName: bundle.restaurant.name,
                  description: item.description || "",
                  category: categoryLabel,
                  detailsLink: `/dish/${encodeURIComponent(bundle.restaurantId)}/${encodeURIComponent(item.id)}`
                }}
              />
            </div>

            {justAddedQty !== null && qty > 0 && (
              <div className="food-detail-confirmation" role="status" aria-live="polite">
                <span className="food-detail-confirmation-message">
                  <span className="material-symbols-outlined" aria-hidden="true">check_circle</span>
                  <span>
                    {typeof ui.addedToCartBanner === "function"
                      ? ui.addedToCartBanner(item.name, qty)
                      : `Added to cart — ${item.name} (×${qty})`}
                  </span>
                </span>
                <Link href="/cart">{ui.viewCart || "View Cart"}</Link>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
