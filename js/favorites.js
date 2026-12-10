const FAVORITE_RESTAURANTS_STORAGE_KEY = "restoqr_favorite_restaurants_v1";
const FAVORITE_DISHES_STORAGE_KEY = "restoqr_favorite_dishes_v1";
const HEART_SVG_NS = "http://www.w3.org/2000/svg";
const HEART_SVG_PATH =
  "M12 20.65l-1.35-1.23C5.4 14.66 2 11.57 2 7.8 2 4.72 4.42 2.3 7.5 2.3c1.74 0 3.41.81 4.5 2.09 1.09-1.28 2.76-2.09 4.5-2.09 3.08 0 5.5 2.42 5.5 5.5 0 3.77-3.4 6.86-8.65 11.63L12 20.65z";

let favoriteRestaurants = loadFavoriteRestaurantsFromStorage();
let favoriteDishes = loadFavoriteDishesFromStorage();
let activeFavoritesTab = "restaurants";
let favoritesSyncInFlightUserId = null;

function getSignedInCustomerUser() {
  if (typeof getAuthUser !== "function") {
    return null;
  }
  const user = getAuthUser();
  if (!user || user.isGuest || !user.id) {
    return null;
  }
  return user;
}

function syncAllVisibleFavoriteButtons() {
  document.querySelectorAll("[data-favorite-type][data-favorite-id]").forEach((button) => {
    const type = button.dataset.favoriteType;
    const id = button.dataset.favoriteId;
    applyFavoriteButtonState(button, isFavorite(type, id));
  });
  syncHeaderFavoritesButton();
}

async function syncUserFavoritesFromSupabase(userId) {
  if (!userId || !window.RestoQRSupabase || typeof window.RestoQRSupabase.fetchUserFavorites !== "function") {
    return;
  }
  if (favoritesSyncInFlightUserId === userId) {
    return;
  }
  favoritesSyncInFlightUserId = userId;
  try {
    const { restaurants, dishes } = await window.RestoQRSupabase.fetchUserFavorites(userId);
    const currentUser = getSignedInCustomerUser();
    if (!currentUser || currentUser.id !== userId) {
      return;
    }
    favoriteRestaurants = Array.isArray(restaurants)
      ? restaurants.map(normalizeFavoriteRestaurant).filter(Boolean)
      : [];
    favoriteDishes = Array.isArray(dishes)
      ? dishes.map(normalizeFavoriteDish).filter(Boolean)
      : [];
    saveFavoriteRestaurantsToStorage();
    saveFavoriteDishesToStorage();
    syncAllVisibleFavoriteButtons();
    if (window.location.hash === "#favorites") {
      renderFavoritesPage();
    }
  } catch {
    // Keep existing localStorage cache if network fetch fails
  } finally {
    if (favoritesSyncInFlightUserId === userId) {
      favoritesSyncInFlightUserId = null;
    }
  }
}

function handleFavoritesAuthLogout() {
  favoriteRestaurants = [];
  favoriteDishes = [];
  try {
    window.localStorage.removeItem(FAVORITE_RESTAURANTS_STORAGE_KEY);
    window.localStorage.removeItem(FAVORITE_DISHES_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  syncAllVisibleFavoriteButtons();
  if (window.location.hash === "#favorites") {
    renderFavoritesPage();
  }
}

function refreshFavoriteRestaurantsFromData(restaurants) {
  if (!Array.isArray(restaurants) || !restaurants.length || !favoriteRestaurants.length) {
    return;
  }
  const byId = new Map();
  restaurants.forEach((entry) => {
    if (entry && entry.id) {
      byId.set(String(entry.id), entry);
    }
  });
  let changed = false;
  favoriteRestaurants = favoriteRestaurants.map((saved) => {
    const fresh = byId.get(saved.id);
    if (!fresh) {
      return saved;
    }
    const updated = normalizeFavoriteRestaurant({
      id: saved.id,
      imageUrl: fresh.imageUrl || saved.imageUrl,
      name: fresh.name || saved.name,
      link: `#menu/${encodeURIComponent(saved.id)}`,
      address: fresh.address !== undefined ? fresh.address : saved.address,
      description: fresh.description || fresh.category || saved.description,
      category: fresh.category || saved.category,
      rating: Number.isFinite(Number(fresh.rating)) ? Number(fresh.rating) : saved.rating
    });
    if (updated && JSON.stringify(updated) !== JSON.stringify(saved)) {
      changed = true;
      return updated;
    }
    return saved;
  });
  if (changed) {
    saveFavoriteRestaurantsToStorage();
    if (window.location.hash === "#favorites") {
      renderFavoritesPage();
    }
  }
}

function refreshFavoriteDishesFromData(items, restaurantId = "") {
  if (!Array.isArray(items) || !items.length || !favoriteDishes.length) {
    return;
  }
  const byId = new Map();
  items.forEach((entry) => {
    if (entry && entry.id) {
      byId.set(String(entry.id), entry);
    }
  });
  let changed = false;
  favoriteDishes = favoriteDishes.map((saved) => {
    const fresh = byId.get(saved.id);
    if (!fresh) {
      return saved;
    }
    const resolvedRestaurantId = restaurantId || saved.restaurantId || "";
    const updated = normalizeFavoriteDish({
      id: saved.id,
      restaurantId: resolvedRestaurantId,
      imageUrl: fresh.imageUrl || saved.imageUrl,
      title: fresh.name || fresh.title || saved.title,
      price: Number.isFinite(Number(fresh.price)) ? Number(fresh.price) : saved.price,
      oldPrice: fresh.oldPrice !== undefined ? fresh.oldPrice : null,
      restaurantName: saved.restaurantName,
      description: fresh.description !== undefined ? fresh.description : saved.description,
      category: fresh.category || saved.category,
      detailsLink: resolvedRestaurantId
        ? `#dish/${encodeURIComponent(resolvedRestaurantId)}/${encodeURIComponent(saved.id)}`
        : saved.detailsLink
    });
    if (updated && JSON.stringify(updated) !== JSON.stringify(saved)) {
      changed = true;
      return updated;
    }
    return saved;
  });
  if (changed) {
    saveFavoriteDishesToStorage();
    if (window.location.hash === "#favorites") {
      renderFavoritesPage();
    }
  }
}

window.refreshFavoriteRestaurantsFromData = refreshFavoriteRestaurantsFromData;
window.refreshFavoriteDishesFromData = refreshFavoriteDishesFromData;

function normalizeFavoriteRestaurant(entry) {
  if (!entry || !entry.id) {
    return null;
  }
  const id = String(entry.id);
  const name = typeof entry.name === "string" ? entry.name.trim() : "";
  const address = typeof entry.address === "string" ? entry.address.trim() : "";
  const description = typeof entry.description === "string" ? entry.description.trim() : "";
  const category = typeof entry.category === "string" ? entry.category.trim() : "";
  const imageUrl = typeof entry.imageUrl === "string" ? entry.imageUrl : "";
  const link = typeof entry.link === "string" && entry.link.trim()
    ? entry.link.trim()
    : `#menu/${encodeURIComponent(id)}`;
  const ratingNum = Number(entry.rating);
  const rating = Number.isFinite(ratingNum) && ratingNum >= 0 && ratingNum <= 5 ? ratingNum : null;

  return {
    id,
    imageUrl,
    name: name || "Restaurant",
    link,
    address,
    description: description || category,
    category,
    rating
  };
}

function normalizeFavoriteDish(entry) {
  if (!entry || !entry.id) {
    return null;
  }
  const id = String(entry.id);
  const restaurantId = entry.restaurantId ? String(entry.restaurantId) : "";
  const title = typeof entry.title === "string" && entry.title.trim()
    ? entry.title.trim()
    : (typeof entry.name === "string" ? entry.name.trim() : "Dish");
  const priceNum = Number(entry.price);
  const price = Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : 0;
  const oldPriceNum = entry.oldPrice !== null && entry.oldPrice !== undefined ? Number(entry.oldPrice) : NaN;
  const oldPrice = Number.isFinite(oldPriceNum) && oldPriceNum > price ? oldPriceNum : null;
  const restaurantName = typeof entry.restaurantName === "string" ? entry.restaurantName.trim() : "";
  const description = typeof entry.description === "string" ? entry.description.trim() : "";
  const imageUrl = typeof entry.imageUrl === "string" ? entry.imageUrl : "";
  const category = typeof entry.category === "string" ? entry.category.trim() : "";
  const detailsLink = typeof entry.detailsLink === "string" && entry.detailsLink.trim()
    ? entry.detailsLink.trim()
    : (restaurantId ? `#dish/${encodeURIComponent(restaurantId)}/${encodeURIComponent(id)}` : "#restaurants");

  return {
    id,
    restaurantId,
    imageUrl,
    title,
    price,
    oldPrice,
    restaurantName,
    description,
    category,
    detailsLink
  };
}

function loadFavoriteRestaurantsFromStorage() {
  try {
    const raw = window.localStorage.getItem(FAVORITE_RESTAURANTS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.map(normalizeFavoriteRestaurant).filter(Boolean);
  } catch {
    return [];
  }
}

function loadFavoriteDishesFromStorage() {
  try {
    const raw = window.localStorage.getItem(FAVORITE_DISHES_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.map(normalizeFavoriteDish).filter(Boolean);
  } catch {
    return [];
  }
}

function saveFavoriteRestaurantsToStorage() {
  try {
    window.localStorage.setItem(
      FAVORITE_RESTAURANTS_STORAGE_KEY,
      JSON.stringify(favoriteRestaurants)
    );
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

function saveFavoriteDishesToStorage() {
  try {
    window.localStorage.setItem(
      FAVORITE_DISHES_STORAGE_KEY,
      JSON.stringify(favoriteDishes)
    );
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

function isFavorite(type, id) {
  if (!id) {
    return false;
  }
  const key = String(id);
  if (type === "restaurant") {
    return favoriteRestaurants.some((entry) => entry.id === key);
  }
  return favoriteDishes.some((entry) => entry.id === key);
}

function getFavoriteDishById(id) {
  const key = String(id || "");
  return favoriteDishes.find((entry) => entry.id === key) || null;
}

function getTotalFavoritesCount() {
  return favoriteRestaurants.length + favoriteDishes.length;
}

function createHeartSvg(className = "heart-icon") {
  const svg = document.createElementNS(HEART_SVG_NS, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");

  const path = document.createElementNS(HEART_SVG_NS, "path");
  path.setAttribute("d", HEART_SVG_PATH);
  svg.append(path);
  return svg;
}

function getFavoriteAriaLabel(name, active) {
  const ui = typeof uiStrings === "function" ? uiStrings() : null;
  if (active && ui && typeof ui.favoritesRemoveAria === "function") {
    return ui.favoritesRemoveAria(name || "");
  }
  if (!active && ui && typeof ui.favoritesAddAria === "function") {
    return ui.favoritesAddAria(name || "");
  }
  const safeName = name ? ` ${name}` : "";
  return active ? `Remove${safeName} from favorites` : `Add${safeName} to favorites`;
}

function applyFavoriteButtonState(button, active, name = "") {
  if (!button) {
    return;
  }
  button.classList.toggle("is-favorited", active);
  button.setAttribute("aria-pressed", String(active));
  button.setAttribute("aria-label", getFavoriteAriaLabel(name || button.dataset.favoriteName || "", active));
}

function syncHeaderFavoritesButton() {
  const headerBtn = document.getElementById("header-favorites-btn");
  if (!headerBtn) {
    return;
  }
  const ui = typeof uiStrings === "function" ? uiStrings() : null;
  const count = getTotalFavoritesCount();
  headerBtn.classList.toggle("has-favorites", count > 0);
  const label = count > 0
    ? (ui && typeof ui.favoritesCountAria === "function" ? ui.favoritesCountAria(formatNumber(count)) : `Favorites (${count})`)
    : ((ui && ui.favoritesAriaLabel) || "Favorites");
  headerBtn.setAttribute("aria-label", label);
}

function syncFavoriteButtons(type, id) {
  const key = String(id);
  const active = isFavorite(type, key);
  const selector = `[data-favorite-type="${type}"][data-favorite-id="${CSS.escape(key)}"]`;
  document.querySelectorAll(selector).forEach((button) => {
    applyFavoriteButtonState(button, active);
  });
  syncHeaderFavoritesButton();
}

function animateFavoritePop(button) {
  if (typeof animate === "function" && button) {
    const icon = button.querySelector(".heart-icon") || button;
    animate(icon, {
      scale: [1, 1.28, 0.92, 1],
      duration: 280,
      ease: "out(3)"
    });
  }
}

function toggleFavorite(type, payloadOrId, sourceButton = null) {
  const isObject = payloadOrId && typeof payloadOrId === "object";
  const id = isObject ? payloadOrId.id : payloadOrId;
  if (!id) {
    return false;
  }
  const key = String(id);
  const currentlyFavorited = isFavorite(type, key);

  if (!currentlyFavorited && !getSignedInCustomerUser()) {
    if (typeof openAccountLoginDialog === "function") {
      openAccountLoginDialog({
        reason: "favorite",
        returnRoute: window.location.hash || "#top"
      });
    }
    return false;
  }

  let nextActive = false;

  if (type === "restaurant") {
    if (currentlyFavorited) {
      favoriteRestaurants = favoriteRestaurants.filter((entry) => entry.id !== key);
      nextActive = false;
    } else {
      const normalized = normalizeFavoriteRestaurant(isObject ? payloadOrId : { id: key });
      if (normalized) {
        favoriteRestaurants = [normalized, ...favoriteRestaurants.filter((entry) => entry.id !== key)];
        nextActive = true;
      }
    }
    saveFavoriteRestaurantsToStorage();
  } else {
    if (currentlyFavorited) {
      favoriteDishes = favoriteDishes.filter((entry) => entry.id !== key);
      nextActive = false;
    } else {
      const normalized = normalizeFavoriteDish(isObject ? payloadOrId : { id: key });
      if (normalized) {
        favoriteDishes = [normalized, ...favoriteDishes.filter((entry) => entry.id !== key)];
        nextActive = true;
      }
    }
    saveFavoriteDishesToStorage();
  }

  syncFavoriteButtons(type, key);
  if (sourceButton) {
    animateFavoritePop(sourceButton);
  }

  if (nextActive && window.RestoQRAnalytics) {
    const route = window.location.hash || "#top";
    const source = route === "#restaurants"
      ? "directory"
      : route.startsWith("#menu/")
        ? "menu"
        : route.startsWith("#dish/")
          ? "food-detail"
          : route === "#favorites"
            ? "favorites"
            : "home";
    if (type === "restaurant" && typeof window.RestoQRAnalytics.trackRestaurantFavorite === "function") {
      const menuId = typeof activeMenuData !== "undefined" && activeMenuData && activeMenuData.restaurantId === key
        ? (activeMenuData.menuId || null)
        : null;
      window.RestoQRAnalytics.trackRestaurantFavorite(key, {
        menuId,
        metadata: { source }
      });
    } else if (type !== "restaurant" && typeof window.RestoQRAnalytics.trackDishFavorite === "function") {
      const savedDish = getFavoriteDishById(key);
      const restaurantId = (isObject && payloadOrId.restaurantId) ||
        (savedDish && savedDish.restaurantId) ||
        (typeof activeMenuData !== "undefined" && activeMenuData ? activeMenuData.restaurantId : null);
      const menuId = typeof activeMenuData !== "undefined" && activeMenuData &&
        (!restaurantId || activeMenuData.restaurantId === restaurantId)
        ? (activeMenuData.menuId || null)
        : null;
      window.RestoQRAnalytics.trackDishFavorite(key, {
        restaurantId,
        menuId,
        metadata: { source }
      });
    }
  } else if (!nextActive && window.RestoQRAnalytics) {
    if (type === "restaurant" && typeof window.RestoQRAnalytics.cancelRestaurantFavorite === "function") {
      window.RestoQRAnalytics.cancelRestaurantFavorite(key);
    } else if (type !== "restaurant" && typeof window.RestoQRAnalytics.cancelDishFavorite === "function") {
      window.RestoQRAnalytics.cancelDishFavorite(key);
    }
  }

  const customer = getSignedInCustomerUser();
  if (customer && window.RestoQRSupabase) {
    if (type === "restaurant") {
      const fn = nextActive
        ? window.RestoQRSupabase.addUserFavoriteRestaurant
        : window.RestoQRSupabase.removeUserFavoriteRestaurant;
      if (typeof fn === "function") {
        fn(customer.id, key).catch(() => {});
      }
    } else {
      const fn = nextActive
        ? window.RestoQRSupabase.addUserFavoriteMenuItem
        : window.RestoQRSupabase.removeUserFavoriteMenuItem;
      if (typeof fn === "function") {
        fn(customer.id, key).catch(() => {});
      }
    }
  }

  if (window.location.hash === "#favorites") {
    renderFavoritesPage();
  }
  return nextActive;
}

function createCardFavoriteButton({ type, id, name = "", payload = null, compact = false }) {
  const active = isFavorite(type, id);
  const button = document.createElement("button");
  button.className = compact ? "card-favorite-btn card-favorite-btn-sm" : "card-favorite-btn";
  button.type = "button";
  button.dataset.favoriteType = type;
  button.dataset.favoriteId = String(id);
  button.dataset.favoriteName = name;
  applyFavoriteButtonState(button, active, name);
  button.append(createHeartSvg());

  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    toggleFavorite(type, payload || { id, name }, button);
  });

  return button;
}

let activeFoodDetailFavoritePayload = null;

function syncFoodDetailFavoriteButton(menuItem, menuData = null) {
  const button = document.getElementById("food-detail-favorite");
  if (!button || !menuItem) {
    return;
  }
  const restaurantId = menuData?.restaurantId || menuItem.restaurantId || "";
  const restaurantName = menuData?.restaurant?.name || menuItem.restaurantName || "";
  activeFoodDetailFavoritePayload = {
    id: menuItem.id,
    restaurantId,
    imageUrl: menuItem.imageUrl || "",
    title: menuItem.name || menuItem.title || "",
    price: menuItem.price,
    oldPrice: menuItem.oldPrice ?? null,
    restaurantName,
    description: menuItem.description || "",
    category: menuItem.category || "",
    detailsLink: restaurantId
      ? `#dish/${encodeURIComponent(restaurantId)}/${encodeURIComponent(menuItem.id)}`
      : "#restaurants"
  };
  button.dataset.favoriteType = "item";
  button.dataset.favoriteId = String(menuItem.id);
  button.dataset.favoriteName = activeFoodDetailFavoritePayload.title;
  applyFavoriteButtonState(
    button,
    isFavorite("item", menuItem.id),
    activeFoodDetailFavoritePayload.title
  );
}

let activeMenuRestaurantFavoritePayload = null;

function syncMenuRestaurantFavoriteButton(menuData) {
  const button = document.getElementById("menu-restaurant-favorite");
  if (!button || !menuData || !menuData.restaurantId) {
    return;
  }
  const rest = menuData.restaurant || {};
  activeMenuRestaurantFavoritePayload = {
    id: menuData.restaurantId,
    imageUrl: rest.imageUrl || rest.logoUrl || "",
    name: rest.name || "",
    link: `#menu/${encodeURIComponent(menuData.restaurantId)}`,
    rating: rest.rating,
    category: rest.cuisine || ""
  };
  button.dataset.favoriteType = "restaurant";
  button.dataset.favoriteId = String(menuData.restaurantId);
  button.dataset.favoriteName = activeMenuRestaurantFavoritePayload.name;
  applyFavoriteButtonState(
    button,
    isFavorite("restaurant", menuData.restaurantId),
    activeMenuRestaurantFavoritePayload.name
  );
}

/* ==========================================================================
   Favorites Page Rendering & Interactions
   ========================================================================== */

function getFavoriteDishCartQuantity(dish) {
  if (!Array.isArray(cartItems)) {
    return 0;
  }
  const existing = cartItems.find(
    (entry) => entry.id === dish.id && (!dish.restaurantId || entry.restaurantId === dish.restaurantId)
  );
  return existing ? existing.quantity : 0;
}

function buildFavoriteDishCartMenuData(dish) {
  return {
    restaurantId: dish.restaurantId || "saved-restaurant",
    restaurant: { name: dish.restaurantName || "Restaurant" },
    categories: dish.category ? [{ id: dish.category, label: dish.category }] : []
  };
}

function buildFavoriteDishCartItem(dish) {
  return {
    id: dish.id,
    name: dish.title,
    category: dish.category || "Dish",
    price: dish.price,
    imageUrl: dish.imageUrl,
    imageAlt: dish.title
  };
}

function createFavoriteDishCartControl(dish, quantity) {
  const ui = uiStrings();
  if (quantity <= 0) {
    const addButton = document.createElement("button");
    addButton.className = "favorites-dish-add";
    addButton.type = "button";
    addButton.dataset.favCartAction = "add";
    addButton.dataset.favDishId = dish.id;

    const icon = document.createElement("span");
    icon.className = "material-symbols-outlined";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "add_shopping_cart";

    const label = document.createElement("span");
    label.textContent = ui.addToCart;
    addButton.append(icon, label);
    return addButton;
  }

  const controls = document.createElement("div");
  controls.className = "menu-card-cart-controls favorites-dish-cart-controls";
  controls.dataset.favDishId = dish.id;

  const stepper = document.createElement("div");
  stepper.className = "menu-card-stepper";
  stepper.setAttribute("role", "group");
  stepper.setAttribute("aria-label", ui.quantityForAria(dish.title));

  const decrease = document.createElement("button");
  decrease.className = "menu-card-stepper-btn";
  decrease.type = "button";
  decrease.dataset.favCartAction = "decrease";
  decrease.dataset.favDishId = dish.id;
  decrease.disabled = quantity <= 1;
  decrease.setAttribute("aria-label", ui.decreaseQuantityAria(dish.title));
  decrease.append(createCartIcon("remove"));

  const count = document.createElement("span");
  count.className = "menu-card-stepper-count";
  count.setAttribute("aria-live", "polite");
  count.textContent = formatNumber(quantity);

  const increase = document.createElement("button");
  increase.className = "menu-card-stepper-btn";
  increase.type = "button";
  increase.dataset.favCartAction = "increase";
  increase.dataset.favDishId = dish.id;
  increase.setAttribute("aria-label", ui.increaseQuantityAria(dish.title));
  increase.append(createCartIcon("add"));

  stepper.append(decrease, count, increase);

  const remove = document.createElement("button");
  remove.className = "menu-card-delete";
  remove.type = "button";
  remove.dataset.favCartAction = "remove";
  remove.dataset.favDishId = dish.id;
  remove.setAttribute(
    "aria-label",
    typeof ui.removeFromCartAria === "function"
      ? ui.removeFromCartAria(dish.title)
      : `Remove ${dish.title} from cart`
  );
  if (ui.removeButtonTitle) {
    remove.title = ui.removeButtonTitle;
  }
  remove.append(createCartIcon("delete"));

  controls.append(stepper, remove);
  return controls;
}

function createFavoriteRestaurantCard(restaurant) {
  const ui = uiStrings();
  const card = document.createElement("article");
  card.className = "favorites-card favorites-restaurant-card";
  card.dataset.favoriteCardId = restaurant.id;
  card.dataset.favoriteCardType = "restaurant";

  const mainLink = document.createElement("a");
  mainLink.className = "favorites-card-main favorites-card-link";
  setSafeHref(mainLink, restaurant.link || `#menu/${encodeURIComponent(restaurant.id)}`);
  mainLink.setAttribute("aria-label", ui.viewRestaurantMenuAria(restaurant.name));

  const media = document.createElement("div");
  media.className = "favorites-card-media";
  const image = document.createElement("img");
  image.className = "favorites-card-image";
  image.src = restaurant.imageUrl || "assets/figma/hero.webp";
  image.alt = restaurant.name;
  image.loading = "lazy";
  media.append(image);

  const headerRow = document.createElement("div");
  headerRow.className = "favorites-card-header";

  const copy = document.createElement("div");
  copy.className = "favorites-card-heading";
  const title = document.createElement("h2");
  title.className = "favorites-card-title";
  title.textContent = restaurant.name;
  copy.append(title);

  const subtitleText = restaurant.address || restaurant.category;
  if (subtitleText) {
    const subtitle = document.createElement("p");
    subtitle.className = "favorites-card-subtitle";
    subtitle.textContent = subtitleText;
    copy.append(subtitle);
  }

  headerRow.append(copy);

  if (Number.isFinite(restaurant.rating)) {
    const rating = document.createElement("span");
    rating.className = "favorites-rating-badge";
    const star = document.createElement("span");
    star.className = "material-symbols-outlined";
    star.setAttribute("aria-hidden", "true");
    star.textContent = "star";
    rating.append(star, document.createTextNode(formatRating(restaurant.rating)));
    headerRow.append(rating);
  }

  const desc = document.createElement("p");
  desc.className = "favorites-card-description";
  desc.textContent = restaurant.description || restaurant.address || "";

  mainLink.append(media, headerRow);
  if (desc.textContent) {
    mainLink.append(desc);
  }

  const footer = document.createElement("div");
  footer.className = "favorites-card-footer favorites-restaurant-footer";

  const visitLink = document.createElement("a");
  visitLink.className = "favorites-visit-btn";
  setSafeHref(visitLink, restaurant.link || `#menu/${encodeURIComponent(restaurant.id)}`);
  const visitIcon = document.createElement("span");
  visitIcon.className = "material-symbols-outlined";
  visitIcon.setAttribute("aria-hidden", "true");
  visitIcon.textContent = "arrow_forward";
  const visitLabel = document.createElement("span");
  visitLabel.textContent = ui.favoritesVisit || "Visit";
  visitLink.append(visitIcon, visitLabel);

  const removeBtn = document.createElement("button");
  removeBtn.className = "favorites-remove-btn";
  removeBtn.type = "button";
  removeBtn.dataset.favRemoveType = "restaurant";
  removeBtn.dataset.favRemoveId = restaurant.id;
  removeBtn.append(createHeartSvg("heart-icon is-filled"), document.createTextNode(ui.favoritesRemove || "Remove from Favorites"));

  footer.append(visitLink, removeBtn);
  card.append(mainLink, footer);
  return card;
}

function createFavoriteDishCard(dish) {
  const ui = uiStrings();
  const card = document.createElement("article");
  card.className = "favorites-card favorites-dish-card";
  card.dataset.favoriteCardId = dish.id;
  card.dataset.favoriteCardType = "item";

  const main = document.createElement("div");
  main.className = "favorites-card-main";

  const media = document.createElement("div");
  media.className = "favorites-card-media";
  const image = document.createElement("img");
  image.className = "favorites-card-image";
  image.src = dish.imageUrl || "assets/figma/hero.webp";
  image.alt = dish.title;
  image.loading = "lazy";
  media.append(image);
  if (Number.isFinite(dish.oldPrice) && dish.oldPrice > dish.price && dish.oldPrice > 0) {
    const favPct = Math.max(1, Math.min(99, Math.round(((dish.oldPrice - dish.price) / dish.oldPrice) * 100)));
    const ribbon = document.createElement("span");
    ribbon.className = "discount-ribbon";
    ribbon.dir = "ltr";
    ribbon.textContent = `-${favPct}% OFF`;
    ribbon.setAttribute("aria-label", `${favPct}% discount`);
    media.append(ribbon);
  }

  const headerRow = document.createElement("div");
  headerRow.className = "favorites-card-header";

  const copy = document.createElement("div");
  copy.className = "favorites-card-heading";
  const title = document.createElement("h2");
  title.className = "favorites-card-title";
  title.textContent = dish.title;
  copy.append(title);

  if (dish.restaurantName) {
    const restLabel = document.createElement("p");
    restLabel.className = "favorites-card-restaurant";
    restLabel.textContent = dish.restaurantName;
    copy.append(restLabel);
  }

  const priceWrap = document.createElement("span");
  priceWrap.className = "favorites-dish-price-group";
  if (Number.isFinite(dish.oldPrice) && dish.oldPrice > dish.price) {
    const oldEl = document.createElement("span");
    oldEl.className = "favorites-dish-old-price";
    oldEl.textContent = formatCurrency(dish.oldPrice);
    priceWrap.append(oldEl);
  }
  const priceEl = document.createElement("span");
  priceEl.className = "favorites-dish-price";
  priceEl.textContent = formatCurrency(dish.price);
  priceWrap.append(priceEl);

  headerRow.append(copy, priceWrap);

  const desc = document.createElement("p");
  desc.className = "favorites-card-description";
  desc.textContent = dish.description || "";

  main.append(media, headerRow);
  if (desc.textContent) {
    main.append(desc);
  }

  const footer = document.createElement("div");
  footer.className = "favorites-card-footer favorites-dish-footer";

  const primaryRow = document.createElement("div");
  primaryRow.className = "favorites-dish-actions-row";

  const cartSlot = document.createElement("div");
  cartSlot.className = "favorites-dish-cart-slot";
  cartSlot.dataset.favCartSlot = dish.id;
  cartSlot.append(createFavoriteDishCartControl(dish, getFavoriteDishCartQuantity(dish)));

  const detailsLink = document.createElement("a");
  detailsLink.className = "favorites-details-btn";
  setSafeHref(
    detailsLink,
    dish.detailsLink || `#dish/${encodeURIComponent(dish.restaurantId || "")}/${encodeURIComponent(dish.id)}`
  );
  detailsLink.append(
    createCartIcon("visibility"),
    document.createTextNode(ui.showDetails || "Show Details")
  );

  primaryRow.append(cartSlot, detailsLink);

  const removeBtn = document.createElement("button");
  removeBtn.className = "favorites-remove-btn favorites-remove-btn-full";
  removeBtn.type = "button";
  removeBtn.dataset.favRemoveType = "item";
  removeBtn.dataset.favRemoveId = dish.id;
  removeBtn.append(createHeartSvg("heart-icon is-filled"), document.createTextNode(ui.favoritesRemove || "Remove from Favorites"));

  footer.append(primaryRow, removeBtn);
  card.append(main, footer);
  return card;
}

function renderFavoritesPage() {
  const page = document.getElementById("favorites-page");
  if (!page) {
    return;
  }
  const ui = uiStrings();

  const titleEl = document.getElementById("favorites-title");
  const descEl = document.getElementById("favorites-description");
  const tabsWrap = document.getElementById("favorites-tabs");
  const authGate = document.getElementById("favorites-auth-gate");
  const restTab = document.getElementById("favorites-tab-restaurants");
  const dishTab = document.getElementById("favorites-tab-dishes");
  const restTabLabel = document.getElementById("favorites-tab-restaurants-label");
  const dishTabLabel = document.getElementById("favorites-tab-dishes-label");
  const restCountEl = document.getElementById("favorites-restaurants-count");
  const dishCountEl = document.getElementById("favorites-dishes-count");
  const grid = document.getElementById("favorites-grid");
  const emptyState = document.getElementById("favorites-empty-state");
  const emptyTitle = document.getElementById("favorites-empty-title");
  const emptyDesc = document.getElementById("favorites-empty-description");
  const emptyAction = document.getElementById("favorites-empty-action");

  if (titleEl) titleEl.textContent = ui.favoritesTitle || "Your Favorites";
  if (descEl) descEl.textContent = ui.favoritesDescription || "Quickly revisit saved restaurants and dishes, add them to your cart, or update your list.";

  const signedInCustomer = getSignedInCustomerUser();
  if (!signedInCustomer) {
    if (tabsWrap) tabsWrap.hidden = true;
    if (grid) {
      grid.hidden = true;
      grid.replaceChildren();
    }
    if (emptyState) emptyState.hidden = true;
    if (authGate) authGate.hidden = false;
    return;
  }

  if (authGate) authGate.hidden = true;
  if (tabsWrap) tabsWrap.hidden = false;
  if (restTabLabel) restTabLabel.textContent = ui.favoritesTabRestaurants || "Restaurants";
  if (dishTabLabel) dishTabLabel.textContent = ui.favoritesTabDishes || "Dishes";
  if (restCountEl) restCountEl.textContent = formatNumber(favoriteRestaurants.length);
  if (dishCountEl) dishCountEl.textContent = formatNumber(favoriteDishes.length);

  const isRestaurants = activeFavoritesTab === "restaurants";
  if (restTab) {
    restTab.setAttribute("aria-selected", String(isRestaurants));
    restTab.classList.toggle("is-active", isRestaurants);
  }
  if (dishTab) {
    dishTab.setAttribute("aria-selected", String(!isRestaurants));
    dishTab.classList.toggle("is-active", !isRestaurants);
  }

  const list = isRestaurants ? favoriteRestaurants : favoriteDishes;
  if (!list.length) {
    if (grid) {
      grid.hidden = true;
      grid.replaceChildren();
    }
    if (emptyState) {
      emptyState.hidden = false;
    }
    if (emptyTitle) {
      emptyTitle.textContent = isRestaurants
        ? (ui.favoritesEmptyRestaurantsTitle || "No favorite restaurants yet")
        : (ui.favoritesEmptyDishesTitle || "No favorite dishes yet");
    }
    if (emptyDesc) {
      emptyDesc.textContent = isRestaurants
        ? (ui.favoritesEmptyRestaurantsDescription || "Tap the heart icon on any restaurant card to save it here for quick access.")
        : (ui.favoritesEmptyDishesDescription || "Tap the heart icon on any dish to save it here and add it to your cart anytime.");
    }
    if (emptyAction) {
      emptyAction.textContent = ui.browseRestaurants || "Browse Restaurants";
    }
    return;
  }

  if (emptyState) {
    emptyState.hidden = true;
  }
  if (grid) {
    grid.hidden = false;
    const cards = isRestaurants
      ? favoriteRestaurants.map(createFavoriteRestaurantCard)
      : favoriteDishes.map(createFavoriteDishCard);
    grid.replaceChildren(...cards);
  }
}

function bindFavoriteControls() {
  syncHeaderFavoritesButton();

  const initialCustomer = getSignedInCustomerUser();
  if (initialCustomer) {
    syncUserFavoritesFromSupabase(initialCustomer.id);
  }

  const detailBtn = document.getElementById("food-detail-favorite");
  if (detailBtn && !detailBtn.dataset.boundFavorite) {
    detailBtn.dataset.boundFavorite = "true";
    detailBtn.addEventListener("click", () => {
      const id = detailBtn.dataset.favoriteId;
      if (!id) {
        return;
      }
      toggleFavorite("item", activeFoodDetailFavoritePayload || { id }, detailBtn);
    });
  }

  const menuRestBtn = document.getElementById("menu-restaurant-favorite");
  if (menuRestBtn && !menuRestBtn.dataset.boundFavorite) {
    menuRestBtn.dataset.boundFavorite = "true";
    menuRestBtn.addEventListener("click", () => {
      const id = menuRestBtn.dataset.favoriteId;
      if (!id) {
        return;
      }
      toggleFavorite("restaurant", activeMenuRestaurantFavoritePayload || { id }, menuRestBtn);
    });
  }

  const favPage = document.getElementById("favorites-page");
  if (favPage && !favPage.dataset.boundFavoritesPage) {
    favPage.dataset.boundFavoritesPage = "true";

    favPage.addEventListener("click", (event) => {
      const tabBtn = event.target.closest("button[data-favorites-tab]");
      if (tabBtn) {
        const nextTab = tabBtn.dataset.favoritesTab;
        if (nextTab === "restaurants" || nextTab === "dishes") {
          activeFavoritesTab = nextTab;
          renderFavoritesPage();
          if (typeof animateList === "function") {
            animateList(document.getElementById("favorites-grid"));
          }
        }
        return;
      }

      const removeBtn = event.target.closest("button[data-fav-remove-id]");
      if (removeBtn) {
        const type = removeBtn.dataset.favRemoveType;
        const id = removeBtn.dataset.favRemoveId;
        const card = removeBtn.closest(".favorites-card");
        const performRemove = () => {
          toggleFavorite(type, id);
        };
        if (typeof canAnimate !== "undefined" && canAnimate && card && typeof animate === "function") {
          animate(card, {
            opacity: [1, 0],
            scale: [1, 0.94],
            duration: 180,
            ease: "in(2)",
            onComplete: performRemove
          });
        } else {
          performRemove();
        }
        return;
      }

      const cartBtn = event.target.closest("button[data-fav-cart-action]");
      if (cartBtn) {
        const dishId = cartBtn.dataset.favDishId;
        const action = cartBtn.dataset.favCartAction;
        const dish = getFavoriteDishById(dishId);
        const slot = favPage.querySelector(`.favorites-dish-cart-slot[data-fav-cart-slot="${CSS.escape(String(dishId))}"]`);
        if (!dish || !slot) {
          return;
        }

        const menuData = buildFavoriteDishCartMenuData(dish);
        const menuItem = buildFavoriteDishCartItem(dish);

        if (action === "add") {
          addMenuItemToCart(menuData, menuItem, 1);
          const nextQty = getFavoriteDishCartQuantity(dish);
          const controls = createFavoriteDishCartControl(dish, nextQty);
          slot.replaceChildren(controls);
          renderCart();
          if (typeof animate === "function") {
            animate(controls, {
              opacity: [0, 1],
              scale: [0.92, 1],
              duration: 220,
              ease: "out(3)"
            });
            const countEl = controls.querySelector(".menu-card-stepper-count");
            if (countEl) {
              animate(countEl, {
                scale: [0.55, 1.25, 1],
                y: [6, 0],
                duration: 280,
                ease: "out(3)"
              });
            }
          }
          if (typeof animateCartFeedback === "function") {
            animateCartFeedback(document.getElementById("cart-count"));
          }
          return;
        }

        if (action === "increase" || action === "decrease") {
          const currentQty = getFavoriteDishCartQuantity(dish);
          const nextQty = action === "increase" ? currentQty + 1 : Math.max(1, currentQty - 1);
          if (nextQty === currentQty) {
            return;
          }
          setMenuItemCartQuantity(menuData, menuItem, nextQty);
          renderCart();
          const countEl = slot.querySelector(".menu-card-stepper-count");
          if (countEl) {
            countEl.textContent = formatNumber(nextQty);
            if (typeof animate === "function") {
              animate(countEl, {
                y: [action === "increase" ? 7 : -7, 0],
                scale: [0.8, 1.22, 1],
                opacity: [0.45, 1],
                duration: 220,
                ease: "out(3)"
              });
            }
          }
          const decBtn = slot.querySelector('[data-fav-cart-action="decrease"]');
          if (decBtn) {
            decBtn.disabled = nextQty <= 1;
          }
          if (typeof animateCartFeedback === "function") {
            animateCartFeedback(cartBtn);
          }
          return;
        }

        if (action === "remove") {
          removeMenuItemFromCart(menuData, menuItem.id);
          renderCart();
          if (typeof animateCartFeedback === "function") {
            animateCartFeedback(document.getElementById("cart-count"));
          }
          const controls = slot.querySelector(".favorites-dish-cart-controls");
          const swapToAdd = () => {
            if (!slot.isConnected) {
              return;
            }
            const addBtn = createFavoriteDishCartControl(dish, 0);
            slot.replaceChildren(addBtn);
            if (typeof animate === "function") {
              animate(addBtn, {
                opacity: [0, 1],
                scale: [0.94, 1],
                duration: 180,
                ease: "out(3)"
              });
            }
          };
          if (typeof canAnimate !== "undefined" && canAnimate && controls && typeof animate === "function") {
            animate(controls, {
              opacity: [1, 0],
              scale: [1, 0.92],
              duration: 140,
              ease: "in(2)",
              onComplete: swapToAdd
            });
          } else {
            swapToAdd();
          }
        }
      }
    });
  }

  window.addEventListener("storage", (event) => {
    if (event.key === FAVORITE_RESTAURANTS_STORAGE_KEY) {
      favoriteRestaurants = loadFavoriteRestaurantsFromStorage();
      syncHeaderFavoritesButton();
      if (window.location.hash === "#favorites") {
        renderFavoritesPage();
      }
    } else if (event.key === FAVORITE_DISHES_STORAGE_KEY) {
      favoriteDishes = loadFavoriteDishesFromStorage();
      syncHeaderFavoritesButton();
      if (window.location.hash === "#favorites") {
        renderFavoritesPage();
      }
    } else if (event.key === "restoqr_cart_v1" && window.location.hash === "#favorites") {
      renderFavoritesPage();
    }
  });
}

document.addEventListener("DOMContentLoaded", bindFavoriteControls);
