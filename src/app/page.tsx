"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/providers/I18nProvider";
import { useFavorites } from "@/providers/FavoritesProvider";
import { RestoQRCache } from "@/lib/cache";
import { fetchHomeStats, fetchTopRatedRestaurants } from "@/lib/supabase/restaurants";
import { RestoQRAnalytics } from "@/lib/analytics";
import { reportError, RestoQRFetchError } from "@/lib/error-reporter";
import { formatNumber, formatRating } from "@/lib/formatters";
import { animateListEntrance } from "@/lib/animations";
import { RestaurantStatusBadge } from "@/components/shared/RestaurantStatusBadge";
import { FavoriteHeartButton } from "@/components/shared/FavoriteHeartButton";
import type { Restaurant } from "@/types/domain";

interface StatsData {
  restaurantCount: number;
  dishCount: number;
  loadTimeSeconds: number;
}

export default function HomePage() {
  const { ui, page, meta, language } = useI18n();
  const { refreshFavoriteRestaurantsFromData } = useFavorites();

  const [statsStatus, setStatsStatus] = useState<"loading" | "ready" | "error">("loading");
  const [stats, setStats] = useState<StatsData | null>(null);
  const [statsError, setStatsError] = useState("");

  const [restStatus, setRestStatus] = useState<"loading" | "ready" | "error">("loading");
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [restError, setRestError] = useState("");

  const statsListRef = useRef<HTMLDivElement | null>(null);
  const restGridRef = useRef<HTMLDivElement | null>(null);
  const uiRef = useRef({
    language,
    statsLoadErrorGeneric: ui.statsLoadErrorGeneric || "Could not load stats.",
    restaurantsLoadErrorGeneric: ui.restaurantsLoadErrorGeneric || "Could not load restaurants."
  });
  useEffect(() => {
    uiRef.current = {
      language,
      statsLoadErrorGeneric: ui.statsLoadErrorGeneric || "Could not load stats.",
      restaurantsLoadErrorGeneric: ui.restaurantsLoadErrorGeneric || "Could not load restaurants."
    };
  }, [language, ui.restaurantsLoadErrorGeneric, ui.statsLoadErrorGeneric]);

  useEffect(() => {
    document.title = page.pageTitle;
  }, [page.pageTitle]);

  const loadStats = useCallback(async (forceRefresh = false) => {
    const hasCached = !forceRefresh && Boolean(RestoQRCache.get("home_stats"));
    if (!hasCached) setStatsStatus("loading");
    setStatsError("");
    try {
      const data = await fetchHomeStats({ forceRefresh });
      setStats(data);
      setStatsStatus("ready");
    } catch (error) {
      const msg =
        error instanceof RestoQRFetchError
          ? error.userMessage
          : uiRef.current.statsLoadErrorGeneric;
      reportError(error, { feature: "home-stats", language: uiRef.current.language });
      setStatsError(msg);
      setStatsStatus("error");
    }
  }, []);

  const loadRestaurants = useCallback(
    async (forceRefresh = false) => {
      const hasCached = !forceRefresh && Boolean(RestoQRCache.get("top_restaurants_v2:limit=10"));
      if (!hasCached) setRestStatus("loading");
      setRestError("");
      try {
        const data = await fetchTopRatedRestaurants({ limit: 10, forceRefresh });
        setRestaurants(data);
        refreshFavoriteRestaurantsFromData(data);
        setRestStatus("ready");
      } catch (error) {
        const msg =
          error instanceof RestoQRFetchError
            ? error.userMessage
            : uiRef.current.restaurantsLoadErrorGeneric;
        reportError(error, { feature: "home-featured-restaurants", language: uiRef.current.language });
        setRestError(msg);
        setRestStatus("error");
      }
    },
    [refreshFavoriteRestaurantsFromData]
  );

  useEffect(() => {
    void loadStats(false);
    void loadRestaurants(false);
  }, [loadStats, loadRestaurants]);

  useEffect(() => {
    if (statsStatus === "ready") animateListEntrance(statsListRef.current);
  }, [statsStatus]);

  useEffect(() => {
    if (restStatus === "ready" && restaurants.length > 0) animateListEntrance(restGridRef.current);
  }, [restStatus, restaurants.length]);

  const statCards = stats
    ? [
        {
          id: "restaurants",
          value: formatNumber(stats.restaurantCount, meta.locale),
          label: page.statistics.restaurants || "Local Restaurants",
          icon: "storefront"
        },
        {
          id: "food-items",
          value: formatNumber(stats.dishCount, meta.locale),
          label: page.statistics["food-items"] || "Dishes to Explore",
          icon: "restaurant_menu"
        },
        {
          id: "load-time",
          value: page.statisticsValues?.["load-time"] || "Instant",
          label: page.statistics["load-time"] || "Menu Opening",
          icon: "speed"
        }
      ]
    : [];

  return (
    <main id="top">
      <section className="hero-section" aria-labelledby="hero-title">
        <div className="hero-inner">
          <div className="hero-copy">
            <h1 className="hero-title" id="hero-title">
              {page.hero.titleLines.map((line, i) => (
                <React.Fragment key={i}>
                  {line}
                  {i < page.hero.titleLines.length - 1 && <br />}
                </React.Fragment>
              ))}
            </h1>
            <p className="hero-description" id="hero-description">
              {page.hero.description}
            </p>
            <Link className="primary-action" id="hero-action" href="/restaurants">
              <span id="hero-action-label">{page.hero.actionLabel}</span>
              <img src="/assets/figma/icon-1.svg" width={16} height={16} alt="" />
            </Link>
          </div>
          <div className="hero-frame">
            <div className="hero-frame-inner">
              <img
                id="hero-image"
                src="/assets/figma/hero.webp"
                alt="Overhead view of restaurant dishes and a smartphone showing a digital menu"
                fetchPriority="high"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="stats-section" aria-label="RestoQR at a glance">
        <div ref={statsListRef} className="stats-inner" id="statistics-list">
          {statsStatus === "loading" &&
            Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="stat-card stat-card-shimmer" aria-hidden="true">
                <span className="stat-icon shimmer-block shimmer-stat-icon" />
                <div className="stat-shimmer-content">
                  <span className="shimmer-block shimmer-line shimmer-line-stat-value" />
                  <span className="shimmer-block shimmer-line shimmer-line-stat-label" />
                </div>
              </div>
            ))}

          {statsStatus === "error" && (
            <div className="restaurants-feedback-card stats-feedback-card is-error" role="alert">
              <div className="restaurants-feedback-icon" aria-hidden="true">
                <span className="material-symbols-outlined">cloud_off</span>
              </div>
              <h3 className="restaurants-feedback-title">{ui.statsLoadErrorTitle}</h3>
              <p className="restaurants-feedback-message">{statsError}</p>
              <button
                type="button"
                className="restaurants-feedback-retry"
                onClick={() => void loadStats(true)}
              >
                {ui.retryLabel}
              </button>
            </div>
          )}

          {statsStatus === "ready" &&
            statCards.map((stat) => (
              <article key={stat.id} className="stat-card" data-stat-id={stat.id}>
                <span className="stat-icon" aria-hidden="true">
                  <span className="material-symbols-outlined">{stat.icon}</span>
                </span>
                <div className="stat-copy">
                  <p className="stat-value">{stat.value}</p>
                  <p className="stat-label">{stat.label}</p>
                </div>
              </article>
            ))}
        </div>
      </section>

      <section className="featured-section" id="featured-restaurants" aria-labelledby="restaurants-title">
        <div className="featured-inner">
          <div className="section-heading">
            <div>
              <h2 className="section-title" id="restaurants-title">
                {page.restaurantsSection.title}
              </h2>
              <p className="section-description" id="restaurants-description">
                {page.restaurantsSection.description}
              </p>
            </div>
            <Link className="view-all" id="restaurants-view-all" href="/restaurants">
              <span id="restaurants-view-all-label">{page.restaurantsSection.viewAllLabel}</span>
              <img src="/assets/figma/icon-4.svg" width={12} height={12} alt="" />
            </Link>
          </div>

          <div ref={restGridRef} className="restaurant-grid" id="restaurant-list">
            {restStatus === "loading" &&
              Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="restaurant-card restaurant-card-shimmer" aria-hidden="true">
                  <div className="restaurant-image shimmer-block" />
                  <div className="restaurant-meta">
                    <span className="shimmer-block shimmer-line shimmer-line-name" />
                    <span className="shimmer-block shimmer-line shimmer-line-rating" />
                  </div>
                </div>
              ))}

            {restStatus === "error" && (
              <div className="restaurants-feedback-card is-error" role="alert">
                <div className="restaurants-feedback-icon" aria-hidden="true">
                  <span className="material-symbols-outlined">cloud_off</span>
                </div>
                <h3 className="restaurants-feedback-title">{ui.restaurantsLoadErrorTitle}</h3>
                <p className="restaurants-feedback-message">{restError}</p>
                <button
                  type="button"
                  className="restaurants-feedback-retry"
                  onClick={() => void loadRestaurants(true)}
                >
                  {ui.retryLabel}
                </button>
              </div>
            )}

            {restStatus === "ready" && restaurants.length === 0 && (
              <div className="restaurants-feedback-card" role="status">
                <div className="restaurants-feedback-icon" aria-hidden="true">
                  <span className="material-symbols-outlined">storefront</span>
                </div>
                <h3 className="restaurants-feedback-title">{ui.restaurantsEmptyTitle}</h3>
                <p className="restaurants-feedback-message">{ui.restaurantsEmptyDescription}</p>
              </div>
            )}

            {restStatus === "ready" &&
              restaurants.map((restaurant) => (
                <Link
                  key={restaurant.id}
                  href={`/menu/${encodeURIComponent(restaurant.id)}`}
                  className="restaurant-card"
                  aria-label={
                    typeof ui.viewRestaurantMenuAria === "function"
                      ? ui.viewRestaurantMenuAria(restaurant.name)
                      : `View ${restaurant.name} menu`
                  }
                  onClick={() => {
                    RestoQRAnalytics.trackRestaurantInteraction(restaurant.id, {
                      metadata: { source: "home" }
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
                  <div className="restaurant-meta">
                    <span className="restaurant-name" dir="auto">
                      {restaurant.name}
                    </span>
                    <span className="rating">
                      <span className="material-symbols-outlined" aria-hidden="true">star</span>
                      {formatRating(restaurant.rating ?? 0, meta.locale)}
                    </span>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      </section>
    </main>
  );
}
