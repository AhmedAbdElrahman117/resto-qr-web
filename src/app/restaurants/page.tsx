"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/providers/I18nProvider";
import { useFavorites } from "@/providers/FavoritesProvider";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { RestoQRCache } from "@/lib/cache";
import { fetchRestaurantsPage } from "@/lib/supabase/restaurants";
import { RestoQRAnalytics } from "@/lib/analytics";
import { reportError, RestoQRFetchError } from "@/lib/error-reporter";
import { formatNumber, formatRating } from "@/lib/formatters";
import { animateListEntrance } from "@/lib/animations";
import { RestaurantStatusBadge } from "@/components/shared/RestaurantStatusBadge";
import { FavoriteHeartButton } from "@/components/shared/FavoriteHeartButton";
import { Pagination } from "@/components/shared/Pagination";
import type { DirectorySortBy, Restaurant, SortOrder } from "@/types/domain";

const SORT_OPTIONS: ReadonlyArray<{ id: DirectorySortBy; icon: string }> = [
  { id: "name", icon: "sort_by_alpha" },
  { id: "rating", icon: "star" },
  { id: "recent", icon: "schedule" }
];

export default function RestaurantsDirectoryPage() {
  const { ui, page, meta, language } = useI18n();
  const { refreshFavoriteRestaurantsFromData } = useFavorites();

  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 600);
  const [sort, setSort] = useState<DirectorySortBy>("name");
  const [order, setOrder] = useState<SortOrder>("asc");
  const [currentPage, setCurrentPage] = useState(1);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [items, setItems] = useState<Restaurant[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [errorMessage, setErrorMessage] = useState("");

  const gridRef = useRef<HTMLDivElement | null>(null);
  const reqSeqRef = useRef(0);
  const snapshotRef = useRef<string | null>(null);
  const uiRef = useRef({
    language,
    restaurantsLoadErrorGeneric: ui.restaurantsLoadErrorGeneric || "Could not load restaurants."
  });
  useEffect(() => {
    uiRef.current = {
      language,
      restaurantsLoadErrorGeneric: ui.restaurantsLoadErrorGeneric || "Could not load restaurants."
    };
  }, [language, ui.restaurantsLoadErrorGeneric]);

  useEffect(() => {
    document.title = `${page.directory.title} — RestoQR`;
  }, [page.directory.title]);

  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1);
    snapshotRef.current = null;
  }, [debouncedSearch]);

  const loadDirectory = useCallback(
    async (opts: { forceRefresh?: boolean; signal?: AbortSignal } = {}) => {
      const seq = ++reqSeqRef.current;
      const cacheKey = `restaurants_page_v2:p=${currentPage}:s=20:sort=${sort}:dir=${order}:q=${debouncedSearch.trim().toLowerCase()}`;
      const hasCached = !opts.forceRefresh && Boolean(RestoQRCache.get(cacheKey));
      if (!hasCached) setStatus("loading");
      setErrorMessage("");
      try {
        if (sort === "recent" && currentPage === 1 && !snapshotRef.current) {
          snapshotRef.current = new Date().toISOString();
        }
        const res = await fetchRestaurantsPage({
          page: currentPage,
          pageSize: 20,
          sort,
          order,
          search: debouncedSearch,
          snapshotAt: sort === "recent" ? snapshotRef.current : null,
          signal: opts.signal ?? null,
          forceRefresh: opts.forceRefresh
        });
        if (seq !== reqSeqRef.current) return;
        setItems(res.items);
        setTotalCount(res.totalCount);
        setTotalPages(res.totalPages);
        refreshFavoriteRestaurantsFromData(res.items);
        setStatus("ready");
      } catch (error) {
        if ((error as { isCancelled?: boolean })?.isCancelled || (error as Error)?.name === "AbortError") {
          return;
        }
        if (seq !== reqSeqRef.current) return;
        const msg =
          error instanceof RestoQRFetchError
            ? error.userMessage
            : uiRef.current.restaurantsLoadErrorGeneric;
        reportError(error, { feature: "directory-list", language: uiRef.current.language });
        setErrorMessage(msg);
        setStatus("error");
      }
    },
    [currentPage, debouncedSearch, order, refreshFavoriteRestaurantsFromData, sort]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDirectory({ signal: controller.signal });
    return () => controller.abort();
  }, [loadDirectory]);

  useEffect(() => {
    if (status === "ready" && items.length > 0) {
      animateListEntrance(gridRef.current);
    }
  }, [status, items]);

  const handleSortClick = (nextSort: DirectorySortBy) => {
    if (nextSort === sort) {
      setOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSort(nextSort);
      setOrder(nextSort === "name" ? "asc" : "desc");
    }
    setCurrentPage(1);
    snapshotRef.current = null;
  };

  const resultCountLabel =
    status === "ready"
      ? typeof ui.restaurantCount === "function"
        ? ui.restaurantCount(formatNumber(totalCount, meta.locale))
        : `${totalCount} restaurants`
      : "";

  return (
    <main className="restaurants-page" id="restaurants-page">
      <section className="directory-section" aria-labelledby="directory-title">
        <div className="directory-inner">
          <div className="directory-heading">
            <h1 className="directory-title" id="directory-title">
              {page.directory.title}
            </h1>
            <p className="directory-description" id="directory-description">
              {page.directory.description}
            </p>
          </div>

          <div className="directory-controls">
            <label className="directory-search">
              <span className="material-symbols-outlined" aria-hidden="true">search</span>
              <input
                id="restaurant-search"
                type="search"
                autoComplete="off"
                dir="auto"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={page.directory.searchPlaceholder}
                aria-label={ui.searchRestaurantsAriaLabel || "Search restaurants by name"}
              />
            </label>

            <div className="directory-sort" id="directory-sort-group" role="group" aria-label={ui.sortRestaurantsAriaLabel || "Sort restaurants"}>
              <span className="directory-sort-label">
                <span className="directory-sort-label-desktop">{ui.sortByDesktop || "Sort by:"}</span>
                <span className="directory-sort-label-mobile">{ui.sortByMobile || "Sort:"}</span>
              </span>
              <div className="directory-sort-options" id="restaurant-sort-options">
                {SORT_OPTIONS.map((opt) => (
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
                    <span>{page.directory.sortOptions[opt.id] || opt.id}</span>
                  </button>
                ))}
              </div>
              <button
                className="sort-order-toggle"
                id="directory-sort-order"
                type="button"
                data-sort-order={order}
                aria-label="Toggle sort order"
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

          {resultCountLabel && (
            <p className="directory-result-count" id="directory-result-count" aria-live="polite">
              {resultCountLabel}
            </p>
          )}

          {status === "ready" && items.length === 0 ? (
            <section className="directory-empty-state" id="directory-empty-state" aria-labelledby="empty-state-title">
              <div className="empty-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">search_off</span>
              </div>
              <h2 className="empty-state-title" id="empty-state-title">
                {page.directory.emptyTitle}
              </h2>
              <p className="empty-state-description" id="empty-state-description">
                {page.directory.emptyDescription}
              </p>
              {searchInput.trim() && (
                <button
                  className="clear-search"
                  id="clear-restaurant-search"
                  type="button"
                  onClick={() => setSearchInput("")}
                >
                  {page.directory.clearSearchLabel}
                </button>
              )}
            </section>
          ) : (
            <div ref={gridRef} className="directory-grid" id="directory-restaurant-list">
              {status === "loading" &&
                Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="restaurant-card directory-card directory-card-shimmer" aria-hidden="true">
                    <div className="restaurant-image shimmer-block" />
                    <div className="directory-card-content">
                      <div className="directory-restaurant-copy directory-shimmer-copy">
                        <span className="shimmer-block shimmer-line shimmer-line-dir-name" />
                        <span className="shimmer-block shimmer-line shimmer-line-dir-cat" />
                      </div>
                      <span className="shimmer-block shimmer-line shimmer-line-rating" />
                    </div>
                  </div>
                ))}

              {status === "error" && (
                <div className="restaurants-feedback-card is-error" role="alert">
                  <div className="restaurants-feedback-icon" aria-hidden="true">
                    <span className="material-symbols-outlined">cloud_off</span>
                  </div>
                  <h3 className="restaurants-feedback-title">{ui.restaurantsLoadErrorTitle}</h3>
                  <p className="restaurants-feedback-message">{errorMessage}</p>
                  <button
                    type="button"
                    className="restaurants-feedback-retry"
                    onClick={() => void loadDirectory({ forceRefresh: true })}
                  >
                    {ui.retryLabel}
                  </button>
                </div>
              )}

              {status === "ready" &&
                items.map((restaurant) => (
                  <Link
                    key={restaurant.id}
                    href={`/menu/${encodeURIComponent(restaurant.id)}`}
                    className="restaurant-card directory-card"
                    data-restaurant-id={restaurant.id}
                    aria-label={
                      typeof ui.viewRestaurantMenuAria === "function"
                        ? ui.viewRestaurantMenuAria(restaurant.name)
                        : `View ${restaurant.name} menu`
                    }
                    onClick={() => {
                      RestoQRAnalytics.trackRestaurantInteraction(restaurant.id, {
                        metadata: { source: "directory" }
                      });
                    }}
                  >
                    <div className="restaurant-card-media">
                      <img
                        className="restaurant-image"
                        src={restaurant.imageUrl}
                        alt={restaurant.imageAlt}
                        loading="lazy"
                      />
                      <RestaurantStatusBadge
                        opensAt={restaurant.opensAt}
                        closesAt={restaurant.closesAt}
                        initialOpen={restaurant.isOpenNow}
                        overlay
                      />
                      <FavoriteHeartButton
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
                    </div>
                    <div className="directory-card-content">
                      <div className="directory-restaurant-copy">
                        <h2 className="directory-restaurant-name" dir="auto">
                          {restaurant.name}
                        </h2>
                        <p className="directory-restaurant-category" dir="auto">
                          {restaurant.category || restaurant.description || restaurant.address}
                        </p>
                      </div>
                      <span className="directory-rating">
                        <span className="material-symbols-outlined" aria-hidden="true">star</span>
                        {formatRating(restaurant.rating ?? 0, meta.locale)}
                      </span>
                    </div>
                  </Link>
                ))}
            </div>
          )}

          {status === "ready" && (
            <Pagination
              page={currentPage}
              totalPages={totalPages}
              ariaLabel={ui.paginationAriaLabel || "Restaurants pagination"}
              onPageChange={(next) => {
                setCurrentPage(next);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}
        </div>
      </section>
    </main>
  );
}
