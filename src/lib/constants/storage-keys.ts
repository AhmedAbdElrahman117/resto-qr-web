export const STORAGE_KEYS = {
  theme: "restoqr_theme",
  language: "restoqr_language",
  authUser: "restoqr_auth_user",
  cart: "restoqr_cart_v1",
  favoriteRestaurants: "restoqr_favorite_restaurants_v1",
  favoriteDishes: "restoqr_favorite_dishes_v1",
  menuLayout: "restoqr_menu_layout",
  cachePrefix: "restoqr_cache_v1:",
  restaurantsCacheMap: "restoqr_restaurants_cache_v1",
  guestProfile: "restoqr_guest_profile",
  authReturnRoute: "restoqr_auth_return_route",
  pendingReviewDraft: "restoqr_pending_review_draft",
  oauthOrigin: "restoqr_oauth_origin",
  oauthPending: "restoqr_oauth_pending",
  analytics: {
    itemCounts: "restoqr_analytics_item_counts",
    offerCounts: "restoqr_analytics_offer_counts",
    bannerCounts: "restoqr_analytics_banner_counts",
    restaurantCounts: "restoqr_analytics_restaurant_counts",
    favoriteRestaurantCounts: "restoqr_analytics_favorite_restaurant_counts",
    favoriteItemCounts: "restoqr_analytics_favorite_item_counts",
    eventQueue: "restoqr_analytics_event_queue",
    pendingBatchId: "restoqr_analytics_pending_batch_id",
    sessionId: "restoqr_analytics_session_id"
  }
} as const;
