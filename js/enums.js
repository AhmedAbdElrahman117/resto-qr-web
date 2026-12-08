(() => {
  /**
   * Mirrors the Supabase Postgres enum `public."Event-Type"`.
   */
  const EventType = Object.freeze({
    BANNER_INTERACTION: "banner-interaction",
    MENU_VISIT: "menu-visit",
    ITEM_VISIT: "item-visit",
    ITEM_ADD_TO_CART: "item-add-to-cart",
    OFFER_VISIT: "offer-visit",
    OFFER_ADD_TO_CART: "offer-add-to-cart",
    ADD_TO_FAVORITE: "add-to-favorite",
    ADD_RESTAURANT_TO_FAVORITE: "add-restaurant-to-favorite",
    UNKNOWN: "unknown"
  });

  window.EventType = EventType;
  window.RestoQREnums = Object.freeze({
    EventType
  });
})();
