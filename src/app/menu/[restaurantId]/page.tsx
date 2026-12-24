"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useI18n } from "@/providers/I18nProvider";
import { useTheme } from "@/providers/ThemeProvider";
import { useAuth } from "@/providers/AuthProvider";
import { useFavorites } from "@/providers/FavoritesProvider";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { RestoQRLayoutPrefs, RestoQRRestaurantCache } from "@/lib/cache";
import {
  fetchMenuItemsPage,
  fetchRestaurantMenuBundle,
  fetchRestaurantOffersPage
} from "@/lib/supabase/menu";
import { formatRestaurantHours, getServerNowMs } from "@/lib/supabase/clock";
import { pruneExpiredBannerList, pruneExpiredDishList, pruneExpiredOfferList } from "@/lib/supabase/expiry";
import { RestoQRAnalytics } from "@/lib/analytics";
import { reportError, RestoQRFetchError } from "@/lib/error-reporter";
import { formatNumber, formatRating } from "@/lib/formatters";
import { animateListEntrance, animateMenuPageEntrance } from "@/lib/animations";
import { getSafeHref } from "@/lib/url-safety";
import { RestaurantStatusBadge } from "@/components/shared/RestaurantStatusBadge";
import { FavoriteHeartButton } from "@/components/shared/FavoriteHeartButton";
import { Pagination } from "@/components/shared/Pagination";
import { BannerCarousel } from "@/components/menu/BannerCarousel";
import { DishGridCard, DishListCard } from "@/components/menu/DishCards";
import { ReviewsSection } from "@/components/menu/ReviewsSection";
import type {
  MenuItem,
  MenuSortBy,
  MenuViewMode,
  RestaurantMenuBundle,
  SortOrder
} from "@/types/domain";

const MENU_SORT_OPTIONS: ReadonlyArray<{ id: MenuSortBy; icon: string }> = [
  { id: "name", icon: "sort_by_alpha" },
  { id: "price", icon: "payments" },
  { id: "recent", icon: "schedule" }
];

export default function MenuPage() {
  const params = useParams<{ restaurantId: string }>();
  const restaurantId = decodeURIComponent(params.restaurantId || "");

  const { ui, page, meta, language } = useI18n();
  const { applyMenuTheme, clearMenuTheme, menuThemeStyle, isMenuThemed } = useTheme();
  const { user } = useAuth();
  const { refreshFavoriteDishesFromData } = useFavorites();

  const [bundleStatus, setBundleStatus] = useState<"loading" | "ready" | "not_found" | "error">("loading");
  const [bundle, setBundle] = useState<RestaurantMenuBundle | null>(null);
  const [bundleError, setBundleError] = useState("");

  // Menu filter, sort, search & layout state
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [offersOnly, setOffersOnly] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<MenuViewMode>("grid");
  const [sort, setSort] = useState<MenuSortBy>("name");
  const [order, setOrder] = useState<SortOrder>("asc");
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 600);
  const [currentPage, setCurrentPage] = useState(1);
  const [bannerIndex, setBannerIndex] = useState(0);

  // Active dish/offer items page
  const [itemsStatus, setItemsStatus] = useState<"loading" | "ready" | "error">("ready");
  const [displayedItems, setDisplayedItems] = useState<MenuItem[]>([]);
  const [itemsTotalPages, setItemsTotalPages] = useState(1);
  const [itemsError, setItemsError] = useState("");

  const itemsSeqRef = useRef(0);
  const trackedRestaurantRef = useRef<string | null>(null);
  const initialRestoredRef = useRef(false);
  const pendingScrollYRef = useRef<number | null>(null);
  const itemsGridRef = useRef<HTMLDivElement | null>(null);

  const reviewerId = user?.id ?? null;
  const uiRef = useRef({
    language,
    filterOffers: ui.filterOffers || "Offers",
    menuLoadErrorGeneric: ui.menuLoadErrorGeneric || "Could not load this restaurant menu."
  });
  useEffect(() => {
    uiRef.current = {
      language,
      filterOffers: ui.filterOffers || "Offers",
      menuLoadErrorGeneric: ui.menuLoadErrorGeneric || "Could not load this restaurant menu."
    };
  }, [language, ui.filterOffers, ui.menuLoadErrorGeneric]);

  // Load persisted Grid/List layout preference
  useEffect(() => {
    setViewMode(RestoQRLayoutPrefs.get());
  }, []);

  // Load restaurant bundle (single RPC or instant zero-flash cache fast-path)
  const loadBundle = useCallback(
    async (forceRefresh = false) => {
      if (!restaurantId) {
        setBundleStatus("not_found");
        return;
      }

      const cachedEntry = !forceRefresh ? RestoQRRestaurantCache.getRestaurant(restaurantId) : null;
      if (!cachedEntry?.details) {
        setBundleStatus("loading");
      }
      setBundleError("");

      try {
        const data = await fetchRestaurantMenuBundle(restaurantId, {
          forceRefresh,
          guestId: reviewerId,
          offersLabel: uiRef.current.filterOffers
        });
        if (!data) {
          clearMenuTheme();
          setBundle(null);
          setBundleStatus("not_found");
          return;
        }

        // Always apply/clear custom menu theme (including on fast-path return!)
        applyMenuTheme(data.theme);
        setBundle(data);
        setBundleStatus("ready");

        // Restore cached UI filter/scroll state once per restaurant visit
        if (!initialRestoredRef.current) {
          initialRestoredRef.current = true;
          const cached = RestoQRRestaurantCache.getRestaurant(restaurantId);
          if (cached?.ui) {
            setActiveCategory(cached.ui.category || "all");
            setOffersOnly(Boolean(cached.ui.offersOnly));
            setSort(cached.ui.sort || "name");
            setOrder(cached.ui.order || "asc");
            setSearchInput(cached.ui.search || "");
            setCurrentPage(cached.ui.page || 1);
            setBannerIndex(cached.ui.bannerIndex || 0);
            if (typeof cached.ui.scrollY === "number" && cached.ui.scrollY > 0) {
              pendingScrollYRef.current = cached.ui.scrollY;
            }
          }
        }

        if (trackedRestaurantRef.current !== restaurantId) {
          trackedRestaurantRef.current = restaurantId;
          RestoQRAnalytics.trackRestaurantInteraction(restaurantId, {
            menuId: data.menuId,
            metadata: { source: "menu_page" }
          });
        }
      } catch (err) {
        reportError(err, { feature: "menu-bundle", restaurantId, language: uiRef.current.language });
        const msg =
          err instanceof RestoQRFetchError
            ? err.userMessage
            : uiRef.current.menuLoadErrorGeneric;
        setBundleError(msg);
        setBundleStatus("error");
      }
    },
    [applyMenuTheme, clearMenuTheme, restaurantId, reviewerId]
  );

  useEffect(() => {
    initialRestoredRef.current = false;
    void loadBundle(false);
  }, [loadBundle]);

  // Restore saved scroll position after returning from Dish Detail once items render
  useEffect(() => {
    if (bundleStatus !== "ready" || itemsStatus !== "ready") return;
    if (pendingScrollYRef.current === null) return;
    const targetY = pendingScrollYRef.current;
    pendingScrollYRef.current = null;
    requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, left: 0, behavior: "instant" as ScrollBehavior });
      RestoQRRestaurantCache.saveUiState(restaurantId, { scrollY: 0 });
    });
  }, [bundleStatus, itemsStatus, restaurantId]);

  // Document title sync
  useEffect(() => {
    if (bundle?.restaurant) {
      document.title = page.menuPageTitle(bundle.restaurant.name);
    }
  }, [bundle, page]);

  // Staged Anime.js entrance once menu bundle finishes hydrating
  useEffect(() => {
    if (bundleStatus === "ready") {
      animateMenuPageEntrance();
    }
  }, [bundleStatus, restaurantId]);

  // Staggered Anime.js list entrance whenever dishes change (filter/search/sort/layout/page)
  useEffect(() => {
    if (bundleStatus === "ready" && itemsStatus === "ready" && displayedItems.length > 0) {
      animateListEntrance(itemsGridRef.current);
    }
  }, [bundleStatus, itemsStatus, displayedItems, viewMode]);

  // Persist current UI state & scroll position before navigating to Dish Detail
  const persistUiState = useCallback(() => {
    if (!restaurantId) return;
    RestoQRRestaurantCache.saveUiState(restaurantId, {
      category: activeCategory,
      offersOnly,
      sort,
      order,
      search: searchInput,
      page: currentPage,
      bannerIndex,
      scrollY: typeof window !== "undefined" ? window.scrollY : 0
    });
  }, [activeCategory, bannerIndex, currentPage, offersOnly, order, restaurantId, searchInput, sort]);

  // Load items/offers whenever filters, sort, search, or page change
  useEffect(() => {
    if (!bundle) return;

    // Fast-path: default All + asc name + no search + page 1 -> use already-hydrated bundle items!
    const isDefaultAllView =
      !offersOnly &&
      activeCategory === "all" &&
      sort === "name" &&
      order === "asc" &&
      !debouncedSearch.trim() &&
      currentPage === 1 &&
      bundle.items.length <= 20;

    if (isDefaultAllView) {
      const sorted = [...bundle.items].sort((a, b) => a.name.localeCompare(b.name));
      setDisplayedItems(sorted);
      setItemsTotalPages(1);
      setItemsStatus("ready");
      refreshFavoriteDishesFromData(sorted, restaurantId);
      return;
    }

    const controller = new AbortController();
    const seq = ++itemsSeqRef.current;
    const trimmedSearch = debouncedSearch.trim().toLowerCase();
    const sectionKey = offersOnly
      ? `p=${currentPage}:s=20:sort=${sort}:dir=${order}:q=${trimmedSearch}`
      : `p=${currentPage}:s=20:cat=${activeCategory}:sort=${sort}:dir=${order}:q=${trimmedSearch}`;
    const hasCachedSection = Boolean(
      RestoQRRestaurantCache.getSectionPage(restaurantId, offersOnly ? "offers" : "items", sectionKey)
    );
    if (!hasCachedSection) {
      setItemsStatus("loading");
    }
    setItemsError("");

    const promise = offersOnly
      ? fetchRestaurantOffersPage({
          restaurantId,
          page: currentPage,
          pageSize: 20,
          sort,
          order,
          search: debouncedSearch,
          signal: controller.signal,
          offersLabel: uiRef.current.filterOffers
        })
      : fetchMenuItemsPage({
          restaurantId,
          categoryId: activeCategory,
          categories: bundle.categories,
          page: currentPage,
          pageSize: 20,
          sort,
          order,
          search: debouncedSearch,
          signal: controller.signal
        });

    void promise
      .then((res) => {
        if (seq !== itemsSeqRef.current) return;
        setDisplayedItems(res.items);
        setItemsTotalPages(res.totalPages);
        setItemsStatus("ready");
        refreshFavoriteDishesFromData(res.items, restaurantId);
      })
      .catch((err) => {
        if ((err as { isCancelled?: boolean })?.isCancelled || (err as Error)?.name === "AbortError") {
          return;
        }
        if (seq !== itemsSeqRef.current) return;
        reportError(err, { feature: "menu-items-page", restaurantId, language: uiRef.current.language });
        setItemsError(
          err instanceof RestoQRFetchError
            ? err.userMessage
            : uiRef.current.menuLoadErrorGeneric
        );
        setItemsStatus("error");
      });

    return () => controller.abort();
  }, [
    activeCategory,
    bundle,
    currentPage,
    debouncedSearch,
    offersOnly,
    order,
    refreshFavoriteDishesFromData,
    restaurantId,
    sort
  ]);

  // 4-Layer Live Expiry Scheduler (zero polling — single exact setTimeout + visibilitychange)
  useEffect(() => {
    if (!bundle) return;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const runExpiryCheck = () => {
      const nowMs = getServerNowMs();

      setBundle((prev) => {
        if (!prev) return prev;
        const nextBanners = pruneExpiredBannerList(prev.banners, nowMs);
        const nextOffers = pruneExpiredOfferList(prev.offers, nowMs);
        const nextItems = pruneExpiredDishList(prev.items, nowMs);
        if (
          nextBanners.length === prev.banners.length &&
          nextOffers.length === prev.offers.length &&
          JSON.stringify(nextItems) === JSON.stringify(prev.items)
        ) {
          return prev;
        }
        return { ...prev, banners: nextBanners, offers: nextOffers, items: nextItems };
      });

      setDisplayedItems((prev) => {
        const next = offersOnly ? pruneExpiredOfferList(prev, nowMs) : pruneExpiredDishList(prev, nowMs);
        return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
      });

      // Find earliest future expiry timestamp across banners, offers, and items
      let earliest = Infinity;
      const consider = (iso?: string | null) => {
        if (!iso) return;
        const ts = Date.parse(iso);
        if (Number.isFinite(ts) && ts > nowMs && ts < earliest) earliest = ts;
      };
      bundle.banners.forEach((b) => consider(b.expiresAt));
      bundle.offers.forEach((o) => consider(o.endsAt));
      bundle.items.forEach((i) => consider(i.expiresAt));

      if (Number.isFinite(earliest)) {
        const delayMs = Math.max(100, Math.min(earliest - nowMs + 150, 60 * 60 * 1000));
        timerId = setTimeout(runExpiryCheck, delayMs);
      }
    };

    runExpiryCheck();
    const onVis = () => {
      if (document.visibilityState === "visible") {
        if (timerId !== null) clearTimeout(timerId);
        runExpiryCheck();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      if (timerId !== null) clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [bundle, offersOnly]);

  const hoursLabel = useMemo(() => {
    if (!bundle?.restaurant) return "";
    return formatRestaurantHours(bundle.restaurant.opensAt, bundle.restaurant.closesAt, {
      locale: meta.locale
    });
  }, [bundle, meta.locale]);

  const mapEmbedSrc = useMemo(() => {
    if (!bundle?.restaurant) return "";
    const r = bundle.restaurant;
    const query =
      r.latitude !== null && r.longitude !== null
        ? `${r.latitude},${r.longitude}`
        : r.address || r.name;
    return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=16&output=embed`;
  }, [bundle]);

  const handleSortClick = (nextSort: MenuSortBy) => {
    if (nextSort === sort) {
      setOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSort(nextSort);
      setOrder(nextSort === "recent" ? "desc" : "asc");
    }
    setCurrentPage(1);
  };

  const renderDishShimmers = (count = 6) =>
    Array.from({ length: count }).map((_, idx) =>
      viewMode === "list" ? (
        <div key={idx} className="menu-list-card menu-list-card-shimmer" aria-hidden="true">
          <div className="menu-list-card-image shimmer-block" />
          <div className="menu-list-card-body">
            <div className="menu-list-card-header">
              <span className="shimmer-block shimmer-line shimmer-line-list-title" />
              <span className="shimmer-block shimmer-line shimmer-line-list-price" />
            </div>
            <span className="shimmer-block shimmer-line shimmer-line-list-desc" />
            <span className="shimmer-block shimmer-line shimmer-line-list-desc is-short" />
          </div>
          <div className="menu-list-card-actions">
            <span className="shimmer-block shimmer-list-btn" />
            <span className="shimmer-block shimmer-list-btn" />
          </div>
        </div>
      ) : (
        <div key={idx} className="menu-card menu-card-shimmer" aria-hidden="true">
          <div className="menu-card-image shimmer-block" />
          <div className="menu-card-content">
            <div className="menu-card-title-row">
              <span className="shimmer-block shimmer-line shimmer-line-menu-title" />
              <span className="shimmer-block shimmer-line shimmer-line-menu-price" />
            </div>
            <span className="shimmer-block shimmer-line shimmer-line-menu-desc" />
            <span className="shimmer-block shimmer-line shimmer-line-menu-desc is-short" />
            <div className="menu-card-actions">
              <span className="shimmer-block shimmer-menu-btn" />
              <span className="shimmer-block shimmer-menu-btn" />
            </div>
          </div>
        </div>
      )
    );

  if (bundleStatus === "loading") {
    return (
      <main className="menu-page" id="menu-page">
        <div className="menu-main">
          <div className="menu-content" aria-busy="true">
            {/* Restaurant Header Summary Shimmer */}
            <section className="menu-restaurant-summary" aria-hidden="true">
              <div className="menu-restaurant-image shimmer-block" />
              <div className="menu-restaurant-copy" style={{ gap: "10px" }}>
                <div className="menu-restaurant-title-row">
                  <span className="shimmer-block shimmer-line" style={{ width: "220px", height: "28px" }} />
                  <span className="shimmer-block shimmer-line" style={{ width: "74px", height: "24px", borderRadius: "999px" }} />
                </div>
                <div className="menu-restaurant-meta">
                  <span className="shimmer-block shimmer-line" style={{ width: "110px", height: "16px" }} />
                  <span className="shimmer-block shimmer-line" style={{ width: "120px", height: "16px" }} />
                  <span className="shimmer-block shimmer-line" style={{ width: "180px", height: "16px" }} />
                </div>
              </div>
              <span className="shimmer-block" style={{ width: "44px", height: "44px", borderRadius: "12px", flex: "0 0 auto" }} />
            </section>

            {/* Banner Carousel Shimmer */}
            <section className="menu-banner-gallery" aria-hidden="true">
              <div className="menu-banner-stage" dir="ltr">
                <div className="menu-banner-track">
                  <div className="menu-banner-shimmer-row">
                    <div className="menu-banner-shimmer-side shimmer-block" />
                    <div className="menu-banner-shimmer-main shimmer-block" />
                    <div className="menu-banner-shimmer-side shimmer-block" />
                  </div>
                </div>
              </div>
            </section>

            {/* Menu Toolbar + Search/Sort + Dish Cards Shimmer */}
            <section aria-hidden="true">
              <div className="menu-toolbar">
                <div className="menu-filter-list">
                  {[74, 92, 116, 102, 128, 88].map((w, idx) => (
                    <span key={idx} className="menu-filter-shimmer shimmer-block" style={{ width: `${w}px` }} />
                  ))}
                </div>
                <div className="menu-view-toggle is-loading">
                  <div className="menu-view-shimmer">
                    <span className="menu-view-button-shimmer shimmer-block" />
                    <span className="menu-view-button-shimmer shimmer-block" />
                  </div>
                </div>
              </div>

              <div className="menu-search-sort-bar is-loading">
                <div className="menu-search-sort-shimmer">
                  <div className="menu-search-input-shimmer shimmer-block" />
                  <div className="menu-sort-pills-shimmer">
                    {[76, 72, 112, 68].map((w, idx) => (
                      <span key={idx} className="menu-sort-pill-shimmer shimmer-block" style={{ width: `${w}px` }} />
                    ))}
                  </div>
                </div>
              </div>

              <div className={viewMode === "list" ? "menu-items-grid is-list-layout" : "menu-items-grid"}>
                {renderDishShimmers(6)}
              </div>
            </section>

            {/* Reviews Section Shimmer */}
            <section className="menu-reviews-section is-loading" aria-hidden="true">
              <div className="menu-reviews-header">
                <div>
                  <span className="shimmer-block shimmer-line" style={{ width: "180px", height: "26px" }} />
                  <span className="shimmer-block shimmer-line" style={{ width: "260px", height: "14px", marginTop: "8px" }} />
                </div>
                <div className="menu-reviews-summary-shimmer shimmer-block" />
              </div>
              <div className="menu-review-form-shimmer">
                <span className="shimmer-block shimmer-line shimmer-line-review-form-title" />
                <span className="shimmer-block shimmer-review-stars" />
                <span className="shimmer-block shimmer-review-textarea" />
                <span className="shimmer-block shimmer-review-submit" />
              </div>
              <div className="menu-comments-list">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="comment-card comment-card-shimmer">
                    <div className="comment-avatar shimmer-block" />
                    <div className="comment-card-body">
                      <div className="comment-card-header">
                        <span className="shimmer-block shimmer-line shimmer-line-comment-name" />
                        <span className="shimmer-block shimmer-line shimmer-line-comment-stars" />
                      </div>
                      <span className="shimmer-block shimmer-line shimmer-line-comment-text" />
                      <span className="shimmer-block shimmer-line shimmer-line-comment-text is-short" />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>
    );
  }

  if (bundleStatus === "not_found" || bundleStatus === "error" || !bundle) {
    return (
      <main className="menu-page" id="menu-page">
        <div className="menu-main">
          <section className="menu-unavailable" id="menu-unavailable">
            <h1>{bundleStatus === "error" ? ui.menuLoadErrorTitle : ui.menuNotFoundTitle || "Menu not found"}</h1>
            <p>
              {bundleStatus === "error"
                ? bundleError
                : ui.menuNotFoundDescription || "We could not find this restaurant."}
            </p>
            {bundleStatus === "error" ? (
              <button
                type="button"
                className="primary-action"
                onClick={() => void loadBundle(true)}
              >
                {ui.retryLabel}
              </button>
            ) : (
              <Link className="primary-action" href="/restaurants">
                {ui.browseRestaurants || "Browse Restaurants"}
              </Link>
            )}
          </section>
        </div>
      </main>
    );
  }

  const { restaurant } = bundle;
  const sortLabelMap: Record<MenuSortBy, string> = {
    name: ui.menuSortName || page.directory.sortOptions.name || "Name",
    price: ui.menuSortPrice || "Price",
    recent: ui.menuSortRecent || page.directory.sortOptions.recent || "Recently Added"
  };

  return (
    <main
      className="menu-page"
      id="menu-page"
      data-menu-themed={isMenuThemed ? "true" : undefined}
      style={menuThemeStyle}
    >
      <div className="menu-main">
        <div className="menu-content" id="menu-content">
          {/* Restaurant Header Summary */}
          <section className="menu-restaurant-summary" aria-labelledby="menu-restaurant-name">
            <img
              className="menu-restaurant-image"
              id="menu-restaurant-image"
              src={restaurant.imageUrl}
              alt={restaurant.imageAlt}
            />
            <div className="menu-restaurant-copy">
              <div className="menu-restaurant-title-row">
                <h1 className="menu-restaurant-title" id="menu-restaurant-name" dir="auto">
                  {restaurant.name}
                </h1>
                <RestaurantStatusBadge
                  opensAt={restaurant.opensAt}
                  closesAt={restaurant.closesAt}
                  initialOpen={restaurant.isOpenNow}
                />
              </div>
              <div className="menu-restaurant-meta">
                <button
                  className="menu-restaurant-meta-item menu-restaurant-rating menu-restaurant-rating-trigger"
                  type="button"
                  onClick={() => {
                    document.getElementById("menu-reviews-section")?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">star</span>
                  <span id="menu-restaurant-rating">{formatRating(restaurant.rating ?? 0, meta.locale)}</span>
                  <span id="menu-restaurant-rating-count">
                    {typeof ui.ratingsCount === "function"
                      ? ui.ratingsCount(formatNumber(restaurant.ratingCount, meta.locale))
                      : `(${restaurant.ratingCount} ratings)`}
                  </span>
                </button>

                {restaurant.phone && (
                  <a
                    className="menu-restaurant-meta-item menu-restaurant-meta-trigger"
                    href={getSafeHref(restaurant.phoneHref)}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">call</span>
                    <span id="menu-restaurant-phone-label">{restaurant.phone}</span>
                  </a>
                )}

                {restaurant.address && (
                  <a
                    className="menu-restaurant-meta-item menu-restaurant-meta-item-address menu-restaurant-meta-trigger"
                    href={getSafeHref(restaurant.directionsUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">location_on</span>
                    <span>{restaurant.address}</span>
                  </a>
                )}

                {hoursLabel && (
                  <span className="menu-restaurant-meta-item menu-restaurant-hours">
                    <span className="material-symbols-outlined" aria-hidden="true">schedule</span>
                    <span>{hoursLabel}</span>
                  </span>
                )}
              </div>
            </div>

            <FavoriteHeartButton
              id="menu-restaurant-favorite"
              className="menu-restaurant-favorite"
              type="restaurant"
              name={restaurant.name}
              payload={{
                id: restaurant.id,
                imageUrl: restaurant.imageUrl,
                name: restaurant.name,
                link: `/menu/${encodeURIComponent(restaurant.id)}`,
                address: restaurant.address || "",
                description: restaurant.description || restaurant.category || "",
                category: restaurant.category || "",
                rating: restaurant.rating
              }}
            />
          </section>

          {/* Promotional Banner Carousel */}
          <BannerCarousel
            banners={bundle.banners}
            restaurantId={restaurantId}
            menuId={bundle.menuId}
            initialIndex={bannerIndex}
            onIndexChange={setBannerIndex}
          />

          {/* Menu Toolbar + Filters + Search + Items */}
          <section aria-labelledby="menu-section-title">
            <div className="menu-toolbar">
              <h2 className="menu-section-title" id="menu-section-title">
                {ui.menuSectionTitle || "Menu Items"}
              </h2>

              <div className="menu-filter-list" id="menu-filter-list" role="group" aria-label={ui.filterMenuAria || "Filter menu items"}>
                <button
                  type="button"
                  className="menu-filter"
                  aria-pressed={!offersOnly && activeCategory === "all"}
                  onClick={() => {
                    setOffersOnly(false);
                    setActiveCategory("all");
                    setCurrentPage(1);
                  }}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">grid_view</span>
                  <span>{ui.filterAll || "All"}</span>
                </button>

                <button
                  type="button"
                  className="menu-filter"
                  aria-pressed={offersOnly}
                  onClick={() => {
                    setOffersOnly(true);
                    setActiveCategory("all");
                    setCurrentPage(1);
                  }}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">sell</span>
                  <span>{ui.filterOffers || "Offers"}</span>
                </button>

                {bundle.categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className="menu-filter"
                    aria-pressed={!offersOnly && activeCategory === cat.id}
                    onClick={() => {
                      setOffersOnly(false);
                      setActiveCategory(cat.id);
                      setCurrentPage(1);
                    }}
                  >
                    {cat.imageUrl && (
                      <img className="menu-filter-image" src={cat.imageUrl} alt="" width={24} height={24} />
                    )}
                    <span dir="auto">{cat.label}</span>
                  </button>
                ))}
              </div>

              <div className="menu-view-toggle" id="menu-view-toggle" role="group" aria-label={ui.menuLayoutAria || "Menu layout"}>
                <button
                  className="menu-view-button"
                  type="button"
                  aria-pressed={viewMode === "grid"}
                  onClick={() => {
                    setViewMode("grid");
                    RestoQRLayoutPrefs.set("grid");
                  }}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">grid_view</span>
                  <span>{ui.viewGrid || "Grid"}</span>
                </button>
                <button
                  className="menu-view-button"
                  type="button"
                  aria-pressed={viewMode === "list"}
                  onClick={() => {
                    setViewMode("list");
                    RestoQRLayoutPrefs.set("list");
                  }}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">view_list</span>
                  <span>{ui.viewList || "List"}</span>
                </button>
              </div>
            </div>

            <div className="menu-search-sort-bar">
              <label className="directory-search menu-search">
                <span className="material-symbols-outlined" aria-hidden="true">search</span>
                <input
                  id="menu-item-search"
                  type="search"
                  autoComplete="off"
                  dir="auto"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder={ui.menuSearchPlaceholder || "Search dishes by name..."}
                  aria-label="Search menu items"
                />
              </label>

              <div className="directory-sort menu-sort" id="menu-sort-group" role="group" aria-label="Sort menu items">
                <span className="directory-sort-label">
                  <span className="directory-sort-label-desktop">{ui.sortByDesktop || "Sort by:"}</span>
                  <span className="directory-sort-label-mobile">{ui.sortByMobile || "Sort:"}</span>
                </span>
                <div className="directory-sort-options" id="menu-sort-options">
                  {MENU_SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className="sort-option"
                      aria-pressed={sort === opt.id}
                      onClick={() => handleSortClick(opt.id)}
                    >
                      <span
                        className="material-symbols-outlined sort-option-icon"
                        aria-hidden="true"
                        hidden={sort !== opt.id}
                      >
                        {opt.icon}
                      </span>
                      <span>{sortLabelMap[opt.id]}</span>
                    </button>
                  ))}
                </div>
                <button
                  className="sort-order-toggle"
                  type="button"
                  data-sort-order={order}
                  onClick={() => {
                    setOrder((prev) => (prev === "asc" ? "desc" : "asc"));
                    setCurrentPage(1);
                  }}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {order === "asc" ? "arrow_upward" : "arrow_downward"}
                  </span>
                  <span>{order === "asc" ? ui.sortOrderAsc || "Asc" : ui.sortOrderDesc || "Desc"}</span>
                </button>
              </div>
            </div>

            {itemsStatus === "error" ? (
              <div className="restaurants-feedback-card is-error" role="alert">
                <div className="restaurants-feedback-icon" aria-hidden="true">
                  <span className="material-symbols-outlined">cloud_off</span>
                </div>
                <h3 className="restaurants-feedback-title">{ui.menuLoadErrorTitle}</h3>
                <p className="restaurants-feedback-message">{itemsError}</p>
                <button type="button" className="restaurants-feedback-retry" onClick={() => void loadBundle(true)}>
                  {ui.retryLabel}
                </button>
              </div>
            ) : itemsStatus === "ready" && displayedItems.length === 0 ? (
              <section className="menu-empty-state" id="menu-empty-state">
                <h3>{offersOnly ? ui.menuEmptyOffersTitle : ui.menuEmptyCategoryTitle}</h3>
                <p>{offersOnly ? ui.menuEmptyOffersDescription : ui.menuEmptyCategoryDescription}</p>
                <button
                  className="menu-empty-action"
                  type="button"
                  onClick={() => {
                    setOffersOnly(false);
                    setActiveCategory("all");
                    setSearchInput("");
                    setCurrentPage(1);
                  }}
                >
                  {ui.menuShowAllDishes || "Show all dishes"}
                </button>
              </section>
            ) : (
              <div
                ref={itemsGridRef}
                className={viewMode === "list" ? "menu-items-grid is-list-layout" : "menu-items-grid"}
                id="menu-items"
                aria-live="polite"
                aria-busy={itemsStatus === "loading" ? "true" : undefined}
              >
                {itemsStatus === "loading" && renderDishShimmers(6)}

                {itemsStatus === "ready" &&
                  displayedItems.map((item) =>
                    viewMode === "list" ? (
                      <DishListCard key={item.id} item={item} menuData={bundle} onBeforeNavigate={persistUiState} />
                    ) : (
                      <DishGridCard key={item.id} item={item} menuData={bundle} onBeforeNavigate={persistUiState} />
                    )
                  )}
              </div>
            )}

            {itemsStatus === "ready" && (
              <Pagination
                page={currentPage}
                totalPages={itemsTotalPages}
                ariaLabel={ui.menuPaginationAriaLabel || "Menu items pagination"}
                className="directory-pagination menu-pagination"
                onPageChange={(next) => setCurrentPage(next)}
              />
            )}
          </section>

          {/* Ratings & Reviews */}
          <ReviewsSection
            restaurantId={restaurantId}
            initialComments={bundle.comments}
            initialTotal={bundle.totalComments}
            rating={restaurant.rating}
            ratingCount={restaurant.ratingCount}
            onRatingUpdated={async () => {
              const refreshed = await fetchRestaurantMenuBundle(restaurantId, {
                forceRefresh: true,
                guestId: reviewerId,
                offersLabel: uiRef.current.filterOffers
              }).catch(() => null);
              if (refreshed) {
                setBundle((prev) =>
                  prev
                    ? {
                        ...prev,
                        restaurant: {
                          ...prev.restaurant,
                          rating: refreshed.restaurant.rating,
                          ratingCount: refreshed.restaurant.ratingCount
                        }
                      }
                    : refreshed
                );
              }
            }}
          />

          {/* Location & Google Maps Embed */}
          <section className="menu-location" aria-labelledby="menu-location-title">
            <div className="menu-map-preview" id="menu-map-preview" dir="ltr">
              <iframe
                className="menu-map-frame"
                id="menu-map-frame"
                src={mapEmbedSrc}
                title={
                  typeof ui.mapPreviewAria === "function"
                    ? ui.mapPreviewAria(restaurant.address || restaurant.name)
                    : `${restaurant.name} map`
                }
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
            <div className="menu-location-copy">
              <h2 id="menu-location-title">{ui.locationTitle || "Location"}</h2>
              <p className="menu-location-address">
                <span className="material-symbols-outlined" aria-hidden="true">location_on</span>
                <span>{restaurant.address}</span>
              </p>
              <a
                className="menu-directions"
                id="menu-directions"
                href={getSafeHref(restaurant.directionsUrl)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="material-symbols-outlined" aria-hidden="true">near_me</span>
                <span>{ui.getDirections || "Get Directions"}</span>
              </a>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
