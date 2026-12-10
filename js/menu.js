function createMenuFilter(filter, selected) {
  const button = document.createElement("button");
  button.className = "menu-filter";
  button.type = "button";
  button.dataset.menuFilter = filter.id;
  button.setAttribute("aria-pressed", String(selected));

  if (filter.imageUrl) {
    const image = document.createElement("img");
    image.className = "menu-filter-image";
    image.src = filter.imageUrl;
    image.alt = "";
    image.loading = "lazy";
    button.append(image);
  } else if (filter.icon) {
    const icon = document.createElement("span");
    icon.className = "material-symbols-outlined";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = filter.icon;
    button.append(icon);
  }

  button.append(document.createTextNode(filter.label));
  return button;
}

function getCartItemQuantity(menuData, menuItemId) {
  const existingItem = cartItems.find(
    (item) => item.id === menuItemId && item.restaurantId === menuData.restaurantId
  );
  return existingItem ? existingItem.quantity : 0;
}

function createMenuCartControl(item, menuData, quantity) {
  const ui = uiStrings();
  if (quantity <= 0) {
    const add = document.createElement("button");
    add.className = "menu-card-action menu-card-action-primary";
    add.type = "button";
    add.dataset.menuAction = "add";
    add.dataset.menuItemId = item.id;
    add.append(createCartIcon("add_shopping_cart"), document.createTextNode(ui.addToCart));
    return add;
  }

  const controls = document.createElement("div");
  controls.className = "menu-card-cart-controls";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", ui.cartControlsAria(item.name));

  const stepper = document.createElement("div");
  stepper.className = "menu-card-stepper";

  const decrease = document.createElement("button");
  decrease.className = "menu-card-stepper-btn";
  decrease.type = "button";
  decrease.dataset.menuAction = "decrease";
  decrease.dataset.menuItemId = item.id;
  decrease.disabled = quantity <= 1;
  decrease.setAttribute("aria-label", ui.decreaseQuantityAria(item.name));
  decrease.append(createCartIcon("remove"));

  const count = document.createElement("span");
  count.className = "menu-card-stepper-count";
  count.setAttribute("aria-live", "polite");
  count.textContent = formatNumber(quantity);

  const increase = document.createElement("button");
  increase.className = "menu-card-stepper-btn";
  increase.type = "button";
  increase.dataset.menuAction = "increase";
  increase.dataset.menuItemId = item.id;
  increase.setAttribute("aria-label", ui.increaseQuantityAria(item.name));
  increase.append(createCartIcon("add"));

  stepper.append(decrease, count, increase);

  const remove = document.createElement("button");
  remove.className = "menu-card-delete";
  remove.type = "button";
  remove.dataset.menuAction = "remove";
  remove.dataset.menuItemId = item.id;
  remove.setAttribute("aria-label", ui.removeFromCartAria(item.name));
  remove.title = ui.removeButtonTitle;
  remove.append(createCartIcon("delete"));

  controls.append(stepper, remove);
  return controls;
}

function getItemDiscountPercent(item) {
  if (!item) {
    return null;
  }
  const explicit = Number(item.discountPercent);
  if (Number.isFinite(explicit) && explicit >= 1 && explicit < 100) {
    return Math.round(explicit);
  }
  const price = Number(item.price);
  const oldPrice = Number(item.oldPrice);
  if (Number.isFinite(oldPrice) && Number.isFinite(price) && oldPrice > price && oldPrice > 0) {
    return Math.max(1, Math.min(99, Math.round(((oldPrice - price) / oldPrice) * 100)));
  }
  return null;
}

function createDiscountRibbon(percent, { compact = false, detail = false } = {}) {
  const ribbon = document.createElement("span");
  ribbon.className = "discount-ribbon" + (compact ? " is-compact" : "") + (detail ? " is-detail" : "");
  ribbon.dir = "ltr";
  const label = compact ? `-${percent}%` : `-${percent}% OFF`;
  ribbon.textContent = label;
  ribbon.setAttribute("aria-label", `${percent}% discount`);
  return ribbon;
}

function createMenuItemCard(item, menuData) {
  const ui = uiStrings();
  const card = document.createElement("article");
  card.className = "menu-card";
  card.dataset.menuItemId = item.id;

  const media = document.createElement("div");
  media.className = "menu-card-media";

  const image = document.createElement("img");
  image.className = "menu-card-image";
  image.src = item.imageUrl;
  image.alt = item.imageAlt;
  image.loading = "lazy";
  media.append(image);
  const discountPercent = getItemDiscountPercent(item);
  if (discountPercent) {
    media.append(createDiscountRibbon(discountPercent));
  }
  if (typeof createCardFavoriteButton === "function") {
    media.append(createCardFavoriteButton({
      type: "item",
      id: item.id,
      name: item.name,
      payload: {
        id: item.id,
        restaurantId: menuData.restaurantId,
        imageUrl: item.imageUrl,
        title: item.name,
        price: item.price,
        oldPrice: item.oldPrice ?? null,
        restaurantName: menuData.restaurant ? menuData.restaurant.name : "",
        description: item.description || "",
        category: item.category || "",
        detailsLink: `#dish/${encodeURIComponent(menuData.restaurantId)}/${encodeURIComponent(item.id)}`
      }
    }));
  }
  card.append(media);

  const content = document.createElement("div");
  content.className = "menu-card-content";

  const titleRow = document.createElement("div");
  titleRow.className = "menu-card-title-row";
  const title = document.createElement("h3");
  title.className = "menu-card-title";
  title.dir = "auto";
  title.textContent = item.name;
  const price = document.createElement("span");
  price.className = "menu-card-price";
  price.textContent = formatCurrency(item.price);

  if (Number.isFinite(item.oldPrice) && item.oldPrice > item.price) {
    const priceGroup = document.createElement("span");
    priceGroup.className = "menu-card-price-group";
    const oldPrice = document.createElement("span");
    oldPrice.className = "menu-card-old-price";
    oldPrice.textContent = formatCurrency(item.oldPrice);
    priceGroup.append(oldPrice, price);
    titleRow.append(title, priceGroup);
  } else {
    titleRow.append(title, price);
  }

  const description = document.createElement("p");
  description.className = "menu-card-description";
  description.id = `menu-description-${item.id}`;
  description.dir = "auto";
  description.textContent = item.description;

  const actions = document.createElement("div");
  actions.className = "menu-card-actions";
  const cartSlot = document.createElement("div");
  cartSlot.className = "menu-card-cart-slot";
  cartSlot.append(createMenuCartControl(item, menuData, getCartItemQuantity(menuData, item.id)));

  const details = document.createElement("a");
  details.className = "menu-card-action";
  details.dataset.menuDetailsId = item.id;
  setSafeHref(
    details,
    `#dish/${encodeURIComponent(menuData.restaurantId)}/${encodeURIComponent(item.id)}`
  );
  details.append(createCartIcon("visibility"), document.createTextNode(ui.showDetails));

  actions.append(cartSlot, details);

  content.append(titleRow, description, actions);
  card.append(content);
  return card;
}

function createMenuListCard(item, menuData) {
  const ui = uiStrings();
  const card = document.createElement("article");
  card.className = "menu-list-card";
  card.dataset.menuItemId = item.id;

  const media = document.createElement("div");
  media.className = "menu-list-card-media";

  const image = document.createElement("img");
  image.className = "menu-list-card-image";
  image.src = window.RestoQRSupabase && typeof window.RestoQRSupabase.optimizeImageUrl === "function"
    ? window.RestoQRSupabase.optimizeImageUrl(item.imageUrl, { width: 240, height: 240, fit: "cover", quality: 80 })
    : item.imageUrl;
  image.alt = item.imageAlt;
  image.loading = "lazy";
  media.append(image);
  const listDiscountPercent = getItemDiscountPercent(item);
  if (listDiscountPercent) {
    media.append(createDiscountRibbon(listDiscountPercent, { compact: true }));
  }
  if (typeof createCardFavoriteButton === "function") {
    media.append(createCardFavoriteButton({
      type: "item",
      id: item.id,
      name: item.name,
      compact: true,
      payload: {
        id: item.id,
        restaurantId: menuData.restaurantId,
        imageUrl: item.imageUrl,
        title: item.name,
        price: item.price,
        oldPrice: item.oldPrice ?? null,
        restaurantName: menuData.restaurant ? menuData.restaurant.name : "",
        description: item.description || "",
        category: item.category || "",
        detailsLink: `#dish/${encodeURIComponent(menuData.restaurantId)}/${encodeURIComponent(item.id)}`
      }
    }));
  }

  const body = document.createElement("div");
  body.className = "menu-list-card-body";

  const header = document.createElement("div");
  header.className = "menu-list-card-header";

  const title = document.createElement("h3");
  title.className = "menu-list-card-title";
  title.textContent = item.name;

  const price = document.createElement("span");
  price.className = "menu-list-card-price";
  price.textContent = formatCurrency(item.price);

  if (Number.isFinite(item.oldPrice) && item.oldPrice > item.price) {
    const priceGroup = document.createElement("span");
    priceGroup.className = "menu-list-card-price-group";
    const oldPrice = document.createElement("span");
    oldPrice.className = "menu-list-card-old-price";
    oldPrice.textContent = formatCurrency(item.oldPrice);
    priceGroup.append(oldPrice, price);
    header.append(title, priceGroup);
  } else {
    header.append(title, price);
  }

  const description = document.createElement("p");
  description.className = "menu-list-card-description";
  description.textContent = item.description;

  body.append(header, description);

  const actions = document.createElement("div");
  actions.className = "menu-list-card-actions";

  const cartSlot = document.createElement("div");
  cartSlot.className = "menu-card-cart-slot";
  cartSlot.append(createMenuCartControl(item, menuData, getCartItemQuantity(menuData, item.id)));

  const details = document.createElement("a");
  details.className = "menu-card-action menu-list-card-details";
  details.dataset.menuDetailsId = item.id;
  setSafeHref(
    details,
    `#dish/${encodeURIComponent(menuData.restaurantId)}/${encodeURIComponent(item.id)}`
  );
  details.append(createCartIcon("visibility"), document.createTextNode(ui.showDetails));

  actions.append(cartSlot, details);
  card.append(media, body, actions);
  return card;
}

function createFoodIngredient(ingredient) {
  const item = document.createElement("li");
  item.className = "food-detail-ingredient";
  item.textContent = ingredient.name;
  return item;
}

const MENU_PAGE_SIZE = 20;
const MENU_SEARCH_DEBOUNCE_MS = 600;
const MENU_COMMENTS_PAGE_SIZE = 20;
let currentMenuSort = "name";
let currentMenuOrder = "asc";
let menuSearchTimer = null;
let menuRequestSeq = 0;
let menuAbortController = null;
let menuBundleRequestSeq = 0;
let menuBundleAbortController = null;
let menuCommentsRequestSeq = 0;
let menuCommentsAbortController = null;
let menuExpiryTimerId = null;

function clearMenuExpiryTimer() {
  if (menuExpiryTimerId !== null) {
    window.clearTimeout(menuExpiryTimerId);
    menuExpiryTimerId = null;
  }
}

function getLiveServerNowMs() {
  return window.RestoQRSupabase && typeof window.RestoQRSupabase.getServerNowMs === "function"
    ? window.RestoQRSupabase.getServerNowMs()
    : Date.now();
}

function scheduleNextMenuExpiryCheck() {
  clearMenuExpiryTimer();
  const nowMs = getLiveServerNowMs();
  let earliestMs = Infinity;

  const considerIso = (iso) => {
    if (!iso) {
      return;
    }
    const ts = Date.parse(iso);
    if (Number.isFinite(ts) && ts > nowMs && ts < earliestMs) {
      earliestMs = ts;
    }
  };

  if (activeMenuData && Array.isArray(activeMenuData.banners)) {
    activeMenuData.banners.forEach((b) => considerIso(b && b.expiresAt));
  }
  if (menuItemsState && Array.isArray(menuItemsState.items)) {
    menuItemsState.items.forEach((item) => {
      if (!item) {
        return;
      }
      considerIso(item.endsAt);
      considerIso(item.expiresAt);
    });
  }
  if (activeFoodItem && activeFoodItem.menuItem) {
    considerIso(activeFoodItem.menuItem.endsAt);
    considerIso(activeFoodItem.menuItem.expiresAt);
  }

  if (!Number.isFinite(earliestMs)) {
    return;
  }
  const delayMs = Math.max(50, Math.min((earliestMs - nowMs) + 60, 60 * 60 * 1000));
  menuExpiryTimerId = window.setTimeout(() => {
    menuExpiryTimerId = null;
    handleMenuLiveExpiry();
  }, delayMs);
}

function handleMenuLiveExpiry() {
  const nowMs = getLiveServerNowMs();

  // 1. Prune expired banners on the active menu page
  if (activeMenuData && Array.isArray(activeMenuData.banners) && activeMenuData.banners.length > 0) {
    const nextBanners = activeMenuData.banners.filter((b) => {
      if (!b || !b.expiresAt) {
        return true;
      }
      const ts = Date.parse(b.expiresAt);
      return !Number.isFinite(ts) || ts > nowMs;
    });
    if (nextBanners.length !== activeMenuData.banners.length) {
      activeMenuData.banners = nextBanners;
      if (window.RestoQRRestaurantCache && activeMenuData.restaurantId) {
        window.RestoQRRestaurantCache.patchRestaurant(activeMenuData.restaurantId, { banners: nextBanners });
      }
      activeBannerIndex = Math.min(activeBannerIndex, Math.max(0, nextBanners.length - 1));
      renderBannerGallery(activeMenuData);
    }
  }

  // 2. Prune expired offers or revert expired dish discounts in the active menu items list
  if (activeMenuData && menuItemsState && menuItemsState.status === "success" && Array.isArray(menuItemsState.items)) {
    let listChanged = false;
    const nextItems = [];
    for (const item of menuItemsState.items) {
      if (!item) {
        continue;
      }
      if (item.endsAt) {
        const endsMs = Date.parse(item.endsAt);
        if (Number.isFinite(endsMs) && endsMs <= nowMs) {
          listChanged = true;
          continue;
        }
      }
      if (item.expiresAt) {
        const expMs = Date.parse(item.expiresAt);
        if (Number.isFinite(expMs) && expMs <= nowMs) {
          listChanged = true;
          const revertedPrice = Number.isFinite(item.oldPrice) && item.oldPrice > 0 ? item.oldPrice : item.price;
          nextItems.push({
            ...item,
            price: revertedPrice,
            oldPrice: null,
            discountPercent: null,
            expiresAt: null,
            isOffer: false
          });
          continue;
        }
      }
      nextItems.push(item);
    }

    if (listChanged) {
      const removedCount = menuItemsState.items.length - nextItems.length;
      menuItemsState = {
        ...menuItemsState,
        items: nextItems,
        totalCount: Math.max(nextItems.length, (menuItemsState.totalCount || nextItems.length) - removedCount)
      };
      activeMenuData.items = nextItems;
      if (window.RestoQRRestaurantCache && activeMenuData.restaurantId) {
        const section = menuItemsState.offersOnly ? "offers" : "items";
        const dir = menuItemsState.order === "desc" ? "desc" : "asc";
        const q = (menuItemsState.search || "").trim().toLowerCase();
        const key = menuItemsState.offersOnly
          ? `p=${menuItemsState.page}:s=${menuItemsState.pageSize}:sort=${menuItemsState.sort}:dir=${dir}:q=${q}`
          : `c=${menuItemsState.category}:o=0:p=${menuItemsState.page}:s=${menuItemsState.pageSize}:sort=${menuItemsState.sort}:dir=${dir}:q=${q}`;
        window.RestoQRRestaurantCache.setSectionPage(activeMenuData.restaurantId, section, key, {
          items: nextItems,
          totalCount: menuItemsState.totalCount,
          page: menuItemsState.page,
          pageSize: menuItemsState.pageSize,
          totalPages: Math.max(1, Math.ceil(menuItemsState.totalCount / menuItemsState.pageSize))
        });
      }
      updateMenuItems(activeMenuData);
    }
  }

  // 3. Revert expired dish discount on the open Food Detail page (if currently viewing one)
  if (activeFoodItem && activeFoodItem.menuItem && activeFoodItem.menuItem.expiresAt) {
    const expMs = Date.parse(activeFoodItem.menuItem.expiresAt);
    if (Number.isFinite(expMs) && expMs <= nowMs) {
      const item = activeFoodItem.menuItem;
      item.price = Number.isFinite(item.oldPrice) && item.oldPrice > 0 ? item.oldPrice : item.price;
      item.oldPrice = null;
      item.discountPercent = null;
      item.expiresAt = null;
      item.isOffer = false;
      const dishPage = document.getElementById("food-detail-page");
      if (dishPage && !dishPage.hidden && activeFoodItem.menuData) {
        renderFoodDetailPage(activeFoodItem.menuData.restaurantId, item.id);
      }
    }
  }

  scheduleNextMenuExpiryCheck();
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    handleMenuLiveExpiry();
  }
});
let selectedReviewRating = 0;
let editingCommentId = null;
let editingCommentRating = 0;
let pendingDeleteCommentId = null;


const GUEST_PROFILE_STORAGE_KEY = "restoqr_guest_profile";

// TODO: use these in login on selecting guest mode
function generateGuestId() {
  return crypto.randomUUID();
}

// TODO: use these in login on selecting guest mode
function generateGuestName() {
  // Compact timestamp in base-36 (e.g., "m4k9p2a")
  const timePart = Date.now().toString(36);

  // 4 cryptographically random base-36 characters (1.67 million combinations per ms)
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  const randomPart = (array[0] % 1679616).toString(36).padStart(4, '0');

  return `guest-${timePart}${randomPart}`;
}

function getStoredGuestProfile() {
  try {
    const raw = window.localStorage.getItem(GUEST_PROFILE_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.id === "string" &&
      window.RestoQRSupabase.isUuid(parsed.id) &&
      typeof parsed.name === "string" &&
      parsed.name.trim()
    ) {
      return { id: parsed.id, name: parsed.name.trim() };
    }
  } catch {
    // Ignore storage read/parse errors
  }
  return null;
}

function getOrCreateGuestProfile() {
  const existing = getStoredGuestProfile();
  if (existing) {
    return existing;
  }
  const profile = {
    id: generateGuestId(),
    name: generateGuestName()
  };
  try {
    window.localStorage.setItem(GUEST_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
  return profile;
}

function getActiveReviewIdentity() {
  if (typeof getAuthUser === "function") {
    const user = getAuthUser();
    if (user && user.id && (user.fullName || user.firstName)) {
      return {
        id: user.id,
        name: user.fullName || user.firstName,
        phone: user.phone || "",
        isGuest: Boolean(user.isGuest)
      };
    }
  }
  return null;
}

function restorePendingReviewDraft(restaurantId) {
  if (typeof getPendingReviewDraft !== "function" || !restaurantId) {
    return;
  }
  const draft = getPendingReviewDraft(restaurantId);
  if (!draft) {
    return;
  }
  selectedReviewRating = draft.rating || 0;
  updateReviewStarButtons(selectedReviewRating);
  const commentInput = document.getElementById("menu-review-comment");
  if (commentInput) {
    commentInput.value = draft.comment || "";
  }
  showReviewFormFeedback("", null);
  if (typeof clearPendingReviewDraft === "function") {
    clearPendingReviewDraft();
  }
}

function createFoodDetailCartControl(menuItem, quantity) {
  const ui = uiStrings();
  if (quantity <= 0) {
    const add = document.createElement("button");
    add.className = "food-detail-add";
    add.id = "food-detail-add";
    add.type = "button";
    add.dataset.foodAction = "add";

    const icon = createCartIcon("add_shopping_cart");
    const label = document.createElement("span");
    label.id = "food-detail-add-label";
    label.textContent = ui.addToCart;

    add.append(icon, label);
    return add;
  }

  const controls = document.createElement("div");
  controls.className = "food-detail-cart-controls";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", ui.cartControlsAria(menuItem.name));

  const stepper = document.createElement("div");
  stepper.className = "food-detail-stepper";

  const decrease = document.createElement("button");
  decrease.className = "food-detail-stepper-btn";
  decrease.type = "button";
  decrease.dataset.foodAction = "decrease";
  decrease.disabled = quantity <= 1;
  decrease.setAttribute("aria-label", ui.decreaseQuantityAria(menuItem.name));
  decrease.append(createCartIcon("remove"));

  const count = document.createElement("span");
  count.className = "food-detail-stepper-count";
  count.setAttribute("aria-live", "polite");
  count.textContent = formatNumber(quantity);

  const increase = document.createElement("button");
  increase.className = "food-detail-stepper-btn";
  increase.type = "button";
  increase.dataset.foodAction = "increase";
  increase.setAttribute("aria-label", ui.increaseQuantityAria(menuItem.name));
  increase.append(createCartIcon("add"));

  stepper.append(decrease, count, increase);

  const remove = document.createElement("button");
  remove.className = "food-detail-delete";
  remove.type = "button";
  remove.dataset.foodAction = "remove";
  remove.setAttribute("aria-label", ui.removeFromCartAria(menuItem.name));
  remove.title = ui.removeButtonTitle;
  remove.append(createCartIcon("delete"));

  controls.append(stepper, remove);
  return controls;
}

function renderFoodDetailPage(restaurantId, menuItemId) {
  const ui = uiStrings();
  let menuData = (activeMenuData && activeMenuData.restaurantId === restaurantId)
    ? activeMenuData
    : currentPageData.menus.find((menu) => menu.restaurantId === restaurantId);
  let menuItem = menuData && menuData.items.find((item) => item.id === menuItemId);

  if ((!menuData || !menuItem) && typeof getFavoriteDishById === "function") {
    const savedDish = getFavoriteDishById(menuItemId);
    if (savedDish && (!restaurantId || savedDish.restaurantId === restaurantId)) {
      menuData = menuData || {
        restaurantId: savedDish.restaurantId || restaurantId,
        restaurant: { name: savedDish.restaurantName || "Restaurant" },
        categories: savedDish.category ? [{ id: savedDish.category, label: savedDish.category }] : [],
        items: []
      };
      menuItem = {
        id: savedDish.id,
        name: savedDish.title,
        category: savedDish.category || "",
        price: savedDish.price,
        oldPrice: savedDish.oldPrice ?? null,
        description: savedDish.description || "",
        imageUrl: savedDish.imageUrl || "assets/figma/hero.webp",
        imageAlt: savedDish.title,
        details: { categoryLabel: savedDish.category || "", ingredients: [] }
      };
    }
  }
  if (menuData && typeof applyMenuTheme === "function") {
    const cachedTheme = window.RestoQRRestaurantCache
      ? (window.RestoQRRestaurantCache.getRestaurant(restaurantId)?.details?.menuTheme || null)
      : null;
    applyMenuTheme(menuData.menuTheme || cachedTheme);
  }
  const content = document.getElementById("food-detail-content");
  const unavailable = document.getElementById("food-detail-unavailable");
  const backLink = document.getElementById("food-detail-back");
  const backLabel = document.getElementById("food-detail-back-label");

  if (!menuData || !menuItem) {
    activeFoodItem = null;
    content.hidden = true;
    unavailable.hidden = false;
    setSafeHref(backLink, menuData ? `#menu/${encodeURIComponent(restaurantId)}` : "#restaurants");
    backLabel.textContent = menuData ? ui.backToRestaurantMenu(menuData.restaurant.name) : ui.backToRestaurants;
    document.title = ui.dishNotFoundPageTitle;
    document.getElementById("page-description").content = ui.dishNotFoundDescription;
    setSafeHref(
      document.getElementById("food-detail-unavailable-action"),
      menuData ? `#menu/${encodeURIComponent(restaurantId)}` : "#restaurants"
    );
    document.getElementById("food-detail-unavailable-action").textContent =
      menuData ? ui.dishUnavailableMenuLabel : ui.browseRestaurants;
    return;
  }

  activeFoodItem = { menuData, menuItem };
  content.hidden = false;
  unavailable.hidden = true;
  setSafeHref(backLink, `#menu/${encodeURIComponent(menuData.restaurantId)}`);
  backLabel.textContent = ui.backToRestaurantMenu(menuData.restaurant.name);

  const category = menuData.categories.find((entry) => entry.id === menuItem.category);
  const details = menuItem.details;
  document.getElementById("food-detail-image").src =
    window.RestoQRSupabase && typeof window.RestoQRSupabase.optimizeImageUrl === "function"
      ? window.RestoQRSupabase.optimizeImageUrl(menuItem.imageUrl, { width: 1080, height: 810, fit: "cover", quality: 84 })
      : menuItem.imageUrl;
  document.getElementById("food-detail-image").alt = menuItem.imageAlt;
  const detailMediaInner = document.querySelector("#food-detail-page .food-detail-media-inner");
  if (detailMediaInner) {
    const existingRibbon = detailMediaInner.querySelector(".discount-ribbon");
    if (existingRibbon) {
      existingRibbon.remove();
    }
    const detailDiscountPercent = getItemDiscountPercent(menuItem);
    if (detailDiscountPercent) {
      detailMediaInner.append(createDiscountRibbon(detailDiscountPercent, { detail: true }));
    }
  }
  document.getElementById("food-detail-category").textContent =
    details ? details.categoryLabel : category ? category.label : menuItem.category;
  document.getElementById("food-detail-title").textContent = menuItem.name;
  const detailPriceEl = document.getElementById("food-detail-price");
  if (Number.isFinite(menuItem.oldPrice) && menuItem.oldPrice > menuItem.price) {
    const oldSpan = document.createElement("span");
    oldSpan.className = "food-detail-old-price";
    oldSpan.textContent = formatCurrency(menuItem.oldPrice);
    detailPriceEl.replaceChildren(oldSpan, document.createTextNode(formatCurrency(menuItem.price)));
  } else {
    detailPriceEl.textContent = formatCurrency(menuItem.price);
  }
  document.getElementById("food-detail-description").textContent = menuItem.description;
  const ingredients = details ? details.ingredients : [];
  document.getElementById("food-detail-ingredients").hidden = ingredients.length === 0;
  document.getElementById("food-detail-ingredient-list").replaceChildren(
    ...ingredients.map(createFoodIngredient)
  );
  const currentQty = getCartItemQuantity(menuData, menuItem.id);
  const orderSlot = document.getElementById("food-detail-order-control");
  if (orderSlot) {
    orderSlot.replaceChildren(createFoodDetailCartControl(menuItem, currentQty));
  }
  if (typeof syncFoodDetailFavoriteButton === "function") {
    syncFoodDetailFavoriteButton(menuItem, menuData);
  }
  document.getElementById("food-detail-confirmation").hidden = true;
  document.title = `${menuItem.name} — ${menuData.restaurant.name} | RestoQR`;
  document.getElementById("page-description").content = menuItem.description;
}

function trackMenuCardInteraction(menuData, menuItem, action, metadata = null) {
  if (!window.RestoQRAnalytics || !menuData || !menuItem) {
    return;
  }
  const context = {
    restaurantId: menuData.restaurantId,
    menuId: menuData.menuId || null,
    action,
    metadata
  };
  if (menuItem.offerId !== undefined && menuItem.offerId !== null) {
    window.RestoQRAnalytics.trackOfferInteraction(menuItem.offerId, context);
  } else {
    window.RestoQRAnalytics.trackItemInteraction(menuItem.id, context);
  }
}

function bindFoodDetailControls() {
  document.getElementById("food-detail-page").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-food-action]");
    if (!button || !activeFoodItem) {
      return;
    }

    const orderSlot = document.getElementById("food-detail-order-control");
    if (!orderSlot) {
      return;
    }

    const ui = uiStrings();
    const { menuData, menuItem } = activeFoodItem;
    const action = button.dataset.foodAction;

    if (action === "add") {
      const itemCount = addMenuItemToCart(menuData, menuItem, 1);
      trackMenuCardInteraction(menuData, menuItem, "add_to_cart", {
        source: "food-detail",
        quantity: 1
      });
      const nextQty = getCartItemQuantity(menuData, menuItem.id);
      const controls = createFoodDetailCartControl(menuItem, nextQty);
      orderSlot.replaceChildren(controls);
      renderCart();
      animate(controls, {
        opacity: [0, 1],
        scale: [0.94, 1],
        duration: 220,
        ease: "out(3)"
      });
      const countEl = controls.querySelector(".food-detail-stepper-count");
      animate(countEl, {
        scale: [0.55, 1.25, 1],
        y: [6, 0],
        duration: 280,
        ease: "out(3)"
      });
      animateCartFeedback(document.getElementById("cart-count"));
      document.getElementById("food-detail-confirmation-label").textContent =
        ui.addedToCartBanner(menuItem.name, nextQty);
      document.getElementById("food-detail-confirmation").hidden = false;
      document.getElementById("menu-cart-status").textContent =
        ui.addedToCartAnnouncement(menuItem.name, itemCount);
      const incBtn = controls.querySelector('[data-food-action="increase"]');
      if (incBtn) {
        incBtn.focus();
      }
      return;
    }

    if (action === "increase" || action === "decrease") {
      const currentQty = getCartItemQuantity(menuData, menuItem.id);
      const nextQty = action === "increase" ? currentQty + 1 : Math.max(1, currentQty - 1);
      if (nextQty === currentQty) {
        return;
      }
      const itemCount = setMenuItemCartQuantity(menuData, menuItem, nextQty);
      renderCart();
      const countEl = orderSlot.querySelector(".food-detail-stepper-count");
      if (countEl) {
        countEl.textContent = formatNumber(nextQty);
        animate(countEl, {
          y: [action === "increase" ? 7 : -7, 0],
          scale: [0.8, 1.22, 1],
          opacity: [0.45, 1],
          duration: 220,
          ease: "out(3)"
        });
      }
      const decBtn = orderSlot.querySelector('[data-food-action="decrease"]');
      if (decBtn) {
        decBtn.disabled = nextQty <= 1;
      }
      animateCartFeedback(button);
      document.getElementById("food-detail-confirmation-label").textContent =
        ui.addedToCartBanner(menuItem.name, nextQty);
      document.getElementById("food-detail-confirmation").hidden = false;
      document.getElementById("menu-cart-status").textContent =
        ui.updatedCartAnnouncement(menuItem.name, nextQty, itemCount);
      return;
    }

    if (action === "remove") {
      const itemCount = removeMenuItemFromCart(menuData, menuItem.id);
      renderCart();
      animateCartFeedback(document.getElementById("cart-count"));
      document.getElementById("food-detail-confirmation").hidden = true;
      document.getElementById("menu-cart-status").textContent =
        ui.removedFromCartAnnouncement(menuItem.name, itemCount);

      const controls = orderSlot.querySelector(".food-detail-cart-controls");
      const swapToAddButton = () => {
        if (!orderSlot.isConnected) {
          return;
        }
        const addButton = createFoodDetailCartControl(menuItem, 0);
        orderSlot.replaceChildren(addButton);
        animate(addButton, {
          opacity: [0, 1],
          scale: [0.94, 1],
          duration: 180,
          ease: "out(3)"
        });
        addButton.focus();
      };

      if (canAnimate && controls) {
        animate(controls, {
          opacity: [1, 0],
          scale: [1, 0.92],
          duration: 140,
          ease: "in(2)",
          onComplete: swapToAddButton
        });
      } else {
        swapToAddButton();
      }
    }
  });
}

function renderMenuSearchBarShimmer() {
  const bar = document.querySelector("#menu-page .menu-search-sort-bar");
  if (!bar) {
    return;
  }
  bar.hidden = false;
  bar.classList.add("is-loading");
  bar.setAttribute("aria-busy", "true");
  if (bar.querySelector(".menu-search-sort-shimmer")) {
    return;
  }

  const wrap = document.createElement("div");
  wrap.className = "menu-search-sort-shimmer";
  wrap.setAttribute("aria-hidden", "true");

  const searchBar = document.createElement("div");
  searchBar.className = "menu-search-input-shimmer shimmer-block";

  const sortGroup = document.createElement("div");
  sortGroup.className = "menu-sort-pills-shimmer";
  [76, 72, 112, 68].forEach((w) => {
    const pill = document.createElement("span");
    pill.className = "menu-sort-pill-shimmer shimmer-block";
    pill.style.width = `${w}px`;
    sortGroup.append(pill);
  });

  wrap.append(searchBar, sortGroup);
  bar.append(wrap);
}

function setMenuSearchBarVisible(visible) {
  const bar = document.querySelector("#menu-page .menu-search-sort-bar");
  if (!bar) {
    return;
  }
  bar.classList.remove("is-loading");
  bar.removeAttribute("aria-busy");
  const shimmer = bar.querySelector(".menu-search-sort-shimmer");
  if (shimmer) {
    shimmer.remove();
  }
  bar.hidden = !visible;
}

function renderMenuCategoriesShimmers() {
  const filterList = document.getElementById("menu-filter-list");
  if (!filterList) {
    return;
  }
  filterList.setAttribute("aria-busy", "true");
  const widths = [74, 92, 116, 102, 128, 88];
  const pills = widths.map((w) => {
    const pill = document.createElement("span");
    pill.className = "menu-filter-shimmer shimmer-block";
    pill.style.width = `${w}px`;
    pill.setAttribute("aria-hidden", "true");
    return pill;
  });
  filterList.replaceChildren(...pills);
}

function renderMenuFilters(menuData) {
  const ui = uiStrings();
  const filters = [
    { id: "all", label: ui.filterAll, icon: "grid_view" },
    { id: "offers", label: ui.filterOffers, icon: "sell" },
    ...menuData.categories
  ];
  const filterList = document.getElementById("menu-filter-list");
  filterList.removeAttribute("aria-busy");
  filterList.replaceChildren(
    ...filters.map((filter) => createMenuFilter(
      filter,
      filter.id === (offersOnly ? "offers" : activeMenuCategory)
    ))
  );
}

function createMenuShimmerCard() {
  const card = document.createElement("div");
  card.className = "menu-card menu-card-shimmer";
  card.setAttribute("aria-hidden", "true");

  const image = document.createElement("div");
  image.className = "menu-card-image shimmer-block";

  const content = document.createElement("div");
  content.className = "menu-card-content";

  const titleRow = document.createElement("div");
  titleRow.className = "menu-card-title-row";
  const titleBar = document.createElement("span");
  titleBar.className = "shimmer-block shimmer-line shimmer-line-menu-title";
  const priceBar = document.createElement("span");
  priceBar.className = "shimmer-block shimmer-line shimmer-line-menu-price";
  titleRow.append(titleBar, priceBar);

  const desc1 = document.createElement("span");
  desc1.className = "shimmer-block shimmer-line shimmer-line-menu-desc";
  const desc2 = document.createElement("span");
  desc2.className = "shimmer-block shimmer-line shimmer-line-menu-desc is-short";

  const actions = document.createElement("div");
  actions.className = "menu-card-actions";
  const btn1 = document.createElement("span");
  btn1.className = "shimmer-block shimmer-menu-btn";
  const btn2 = document.createElement("span");
  btn2.className = "shimmer-block shimmer-menu-btn";
  actions.append(btn1, btn2);

  content.append(titleRow, desc1, desc2, actions);
  card.append(image, content);
  return card;
}

function createMenuListShimmerCard() {
  const card = document.createElement("div");
  card.className = "menu-list-card menu-list-card-shimmer";
  card.setAttribute("aria-hidden", "true");

  const image = document.createElement("div");
  image.className = "menu-list-card-image shimmer-block";

  const body = document.createElement("div");
  body.className = "menu-list-card-body";

  const header = document.createElement("div");
  header.className = "menu-list-card-header";
  const titleBar = document.createElement("span");
  titleBar.className = "shimmer-block shimmer-line shimmer-line-list-title";
  const priceBar = document.createElement("span");
  priceBar.className = "shimmer-block shimmer-line shimmer-line-list-price";
  header.append(titleBar, priceBar);

  const desc1 = document.createElement("span");
  desc1.className = "shimmer-block shimmer-line shimmer-line-list-desc";
  const desc2 = document.createElement("span");
  desc2.className = "shimmer-block shimmer-line shimmer-line-list-desc is-short";
  body.append(header, desc1, desc2);

  const actions = document.createElement("div");
  actions.className = "menu-list-card-actions";
  const btn1 = document.createElement("span");
  btn1.className = "shimmer-block shimmer-list-btn";
  const btn2 = document.createElement("span");
  btn2.className = "shimmer-block shimmer-list-btn";
  actions.append(btn1, btn2);

  card.append(image, body, actions);
  return card;
}

function renderMenuLayoutShimmer() {
  const toggle = document.getElementById("menu-view-toggle");
  if (!toggle) {
    return;
  }
  toggle.hidden = false;
  toggle.classList.add("is-loading");
  toggle.setAttribute("aria-busy", "true");
  if (toggle.querySelector(".menu-view-shimmer")) {
    return;
  }
  const wrap = document.createElement("div");
  wrap.className = "menu-view-shimmer";
  wrap.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 2; i += 1) {
    const btn = document.createElement("span");
    btn.className = "menu-view-button-shimmer shimmer-block";
    wrap.append(btn);
  }
  toggle.append(wrap);
}

function setMenuLayoutButtonsVisible(visible) {
  const toggle = document.getElementById("menu-view-toggle");
  if (!toggle) {
    return;
  }
  toggle.classList.remove("is-loading");
  toggle.removeAttribute("aria-busy");
  const shimmer = toggle.querySelector(".menu-view-shimmer");
  if (shimmer) {
    shimmer.remove();
  }
  toggle.hidden = !visible;
}

function renderMenuItemsShimmers(count = 6) {
  renderMenuLayoutShimmer();
  const itemsContainer = document.getElementById("menu-items");
  const isList = activeMenuView === "list";
  itemsContainer.classList.toggle("is-list-layout", isList);
  itemsContainer.setAttribute("aria-busy", "true");
  itemsContainer.replaceChildren(
    ...Array.from({ length: count }, isList ? createMenuListShimmerCard : createMenuShimmerCard)
  );
  document.getElementById("menu-empty-state").hidden = true;
  const pagination = document.getElementById("menu-pagination");
  if (pagination) {
    pagination.hidden = true;
  }
}

function renderMenuItemsError(error) {
  setMenuLayoutButtonsVisible(false);
  if (activeMenuData) {
    const filterList = document.getElementById("menu-filter-list");
    if (filterList && filterList.getAttribute("aria-busy") === "true") {
      renderMenuFilters(activeMenuData);
    }
    setMenuSearchBarVisible(true);
  } else {
    const filterList = document.getElementById("menu-filter-list");
    if (filterList) {
      filterList.removeAttribute("aria-busy");
      filterList.replaceChildren();
    }
    setMenuSearchBarVisible(false);
  }
  const ui = uiStrings();
  const itemsContainer = document.getElementById("menu-items");
  itemsContainer.classList.remove("is-list-layout");
  itemsContainer.removeAttribute("aria-busy");

  const box = document.createElement("div");
  box.className = "restaurants-feedback-card is-error";
  box.setAttribute("role", "alert");

  const iconWrap = document.createElement("div");
  iconWrap.className = "restaurants-feedback-icon";
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.append(createCartIcon(error?.code === "NETWORK_OFFLINE" ? "wifi_off" : "cloud_off"));

  const title = document.createElement("h3");
  title.className = "restaurants-feedback-title";
  title.textContent = ui.menuLoadErrorTitle;

  const message = document.createElement("p");
  message.className = "restaurants-feedback-message";
  message.textContent = error?.userMessage || ui.menuLoadErrorGeneric;

  const retryButton = document.createElement("button");
  retryButton.className = "restaurants-feedback-retry";
  retryButton.type = "button";
  retryButton.textContent = ui.retryLabel;
  retryButton.addEventListener("click", () => {
    if (activeMenuData && window.RestoQRSupabase.isUuid(activeMenuData.restaurantId)) {
      loadMenuItemsPage({ page: menuItemsState.page || 1, forceRefresh: true });
    }
  });

  box.append(iconWrap, title, message, retryButton);
  itemsContainer.replaceChildren(box);
  document.getElementById("menu-empty-state").hidden = true;
  const pagination = document.getElementById("menu-pagination");
  if (pagination) {
    pagination.hidden = true;
  }
}

function renderMenuPagination(page, totalPages) {
  const nav = document.getElementById("menu-pagination");
  if (!nav) {
    return;
  }
  const ui = uiStrings();
  nav.setAttribute("aria-label", ui.menuPaginationAriaLabel);

  if (totalPages <= 1) {
    nav.hidden = true;
    nav.replaceChildren();
    return;
  }

  nav.hidden = false;

  const prevBtn = document.createElement("button");
  prevBtn.className = "directory-pagination-btn directory-pagination-prev";
  prevBtn.type = "button";
  prevBtn.dataset.menuPage = String(page - 1);
  prevBtn.disabled = page <= 1;
  prevBtn.setAttribute("aria-label", ui.previousPage);
  prevBtn.append(createCartIcon("chevron_left"), document.createTextNode(ui.previousPage));

  const pagesWrap = document.createElement("div");
  pagesWrap.className = "directory-pagination-pages";

  buildPaginationSequence(page, totalPages).forEach((entry) => {
    if (entry === "ellipsis") {
      const dots = document.createElement("span");
      dots.className = "directory-pagination-ellipsis";
      dots.setAttribute("aria-hidden", "true");
      dots.textContent = "…";
      pagesWrap.append(dots);
      return;
    }
    const pageBtn = document.createElement("button");
    pageBtn.className = "directory-pagination-btn directory-pagination-number";
    pageBtn.type = "button";
    pageBtn.dataset.menuPage = String(entry);
    pageBtn.textContent = formatNumber(entry);
    if (entry === page) {
      pageBtn.setAttribute("aria-current", "page");
    }
    pagesWrap.append(pageBtn);
  });

  const nextBtn = document.createElement("button");
  nextBtn.className = "directory-pagination-btn directory-pagination-next";
  nextBtn.type = "button";
  nextBtn.dataset.menuPage = String(page + 1);
  nextBtn.disabled = page >= totalPages;
  nextBtn.setAttribute("aria-label", ui.nextPage);
  nextBtn.append(document.createTextNode(ui.nextPage), createCartIcon("chevron_right"));

  const statusText = document.createElement("span");
  statusText.className = "directory-pagination-info";
  statusText.textContent = ui.pageOfPages(formatNumber(page), formatNumber(totalPages));

  nav.replaceChildren(prevBtn, pagesWrap, nextBtn, statusText);
}

function renderMenuSortOptions() {
  const container = document.getElementById("menu-sort-options");
  if (!container) {
    return;
  }
  const ui = uiStrings();
  const options = [
    { id: "name", label: ui.menuSortName, icon: "sort_by_alpha" },
    { id: "price", label: ui.menuSortPrice, icon: "payments" },
    { id: "recent", label: ui.menuSortRecent, icon: "schedule" }
  ];
  const buttons = options.map((option) => {
    const button = document.createElement("button");
    button.className = "sort-option";
    button.type = "button";
    button.dataset.menuSortId = option.id;
    button.setAttribute("aria-pressed", String(option.id === currentMenuSort));
    if (option.icon) {
      const icon = document.createElement("span");
      icon.className = "material-symbols-outlined sort-option-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.hidden = option.id !== currentMenuSort;
      icon.textContent = option.icon;
      button.append(icon);
    }
    button.append(document.createTextNode(option.label));
    return button;
  });
  container.replaceChildren(...buttons);
}

function updateMenuSort(sortId) {
  currentMenuSort = sortId;
  document.querySelectorAll("#menu-sort-options .sort-option").forEach((button) => {
    const isSelected = button.dataset.menuSortId === currentMenuSort;
    button.setAttribute("aria-pressed", String(isSelected));
    const icon = button.querySelector(".sort-option-icon");
    if (icon) {
      icon.hidden = !isSelected;
    }
  });
}

function updateMenuSortOrderButton() {
  const button = document.getElementById("menu-sort-order");
  if (!button) {
    return;
  }
  const ui = uiStrings();
  const isDesc = currentMenuOrder === "desc";
  const labelText = isDesc ? ui.sortOrderDesc : ui.sortOrderAsc;
  button.dataset.sortOrder = currentMenuOrder;
  const icon = button.querySelector(".material-symbols-outlined");
  if (icon) {
    icon.textContent = isDesc ? "arrow_downward" : "arrow_upward";
  }
  const label = document.getElementById("menu-sort-order-label");
  if (label) {
    label.textContent = labelText;
  }
  button.setAttribute("aria-label", ui.sortOrderToggleAria(labelText));
}

function updateMenuItems(menuData) {
  const ui = uiStrings();
  const isRemote = menuData && window.RestoQRSupabase.isUuid(menuData.restaurantId);
  let itemsToRender;
  if (isRemote) {
    itemsToRender = window.RestoQRSupabase.dedupeById(menuData.items);
  } else {
    const query = (document.getElementById("menu-item-search")?.value ?? "").trim().toLowerCase();
    const mul = currentMenuOrder === "desc" ? -1 : 1;
    itemsToRender = menuData.items
      .filter((item) => {
        const categoryMatches = activeMenuCategory === "all" || item.category === activeMenuCategory;
        const searchMatches = !query || item.name.toLowerCase().includes(query);
        return categoryMatches && (!offersOnly || item.isOffer) && searchMatches;
      })
      .sort((a, b) => {
        if (currentMenuSort === "price") {
          return ((a.price - b.price) * mul) || a.name.localeCompare(b.name);
        }
        return a.name.localeCompare(b.name) * mul;
      });
  }

  const itemsContainer = document.getElementById("menu-items");
  const isList = activeMenuView === "list";
  const renderCard = isList ? createMenuListCard : createMenuItemCard;
  itemsContainer.removeAttribute("aria-busy");
  itemsContainer.classList.toggle("is-list-layout", isList);
  itemsContainer.replaceChildren(
    ...itemsToRender.map((item) => renderCard(item, menuData))
  );
  animateList(itemsContainer);
  const filterList = document.getElementById("menu-filter-list");
  if (filterList && filterList.getAttribute("aria-busy") === "true") {
    renderMenuFilters(menuData);
  }
  setMenuSearchBarVisible(true);
  setMenuLayoutButtonsVisible(true);

  const emptyState = document.getElementById("menu-empty-state");
  emptyState.hidden = itemsToRender.length > 0;
  document.getElementById("menu-empty-title").textContent = offersOnly
    ? ui.menuEmptyOffersTitle
    : ui.menuEmptyCategoryTitle;
  document.getElementById("menu-empty-description").textContent = offersOnly
    ? ui.menuEmptyOffersDescription
    : ui.menuEmptyCategoryDescription;
  document.querySelectorAll("[data-menu-view]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.menuView === activeMenuView));
  });

  if (isRemote) {
    renderMenuPagination(menuItemsState.page, menuItemsState.totalPages);
  } else {
    renderMenuPagination(1, 1);
  }
}

function persistCurrentRestaurantUiState(extra = {}) {
  if (!activeMenuData || !window.RestoQRSupabase.isUuid(activeMenuData.restaurantId) || !window.RestoQRRestaurantCache) {
    return;
  }
  const restaurantId = activeMenuData.restaurantId;
  window.RestoQRRestaurantCache.saveUiState(restaurantId, {
    category: activeMenuCategory,
    offersOnly,
    sort: currentMenuSort,
    order: currentMenuOrder,
    search: (document.getElementById("menu-item-search")?.value ?? "").trim(),
    page: menuItemsState.restaurantId === restaurantId ? (menuItemsState.page || 1) : 1,
    commentsPage: menuCommentsState.restaurantId === restaurantId ? (menuCommentsState.page || 1) : 1,
    bannerIndex: activeBannerIndex,
    scrollY: window.scrollY || document.documentElement.scrollTop || 0,
    ...extra
  });
}

async function loadMenuItemsPage({
  page = 1,
  category = activeMenuCategory,
  offers = offersOnly,
  search = document.getElementById("menu-item-search")?.value ?? "",
  sort = currentMenuSort,
  order = currentMenuOrder,
  forceRefresh = false
} = {}) {
  if (!activeMenuData || !window.RestoQRSupabase.isUuid(activeMenuData.restaurantId)) {
    return null;
  }

  const restaurantId = activeMenuData.restaurantId;
  const requestSeq = ++menuRequestSeq;
  if (menuAbortController) {
    menuAbortController.abort();
  }
  menuAbortController = typeof AbortController === "function" ? new AbortController() : null;

  const dir = order === "desc" ? "desc" : "asc";
  const trimmedSearch = typeof search === "string" ? search.trim() : "";
  const isNewQuery =
    forceRefresh ||
    !menuItemsState.snapshotAt ||
    page === 1 ||
    restaurantId !== menuItemsState.restaurantId ||
    category !== menuItemsState.category ||
    offers !== menuItemsState.offersOnly ||
    sort !== menuItemsState.sort ||
    dir !== menuItemsState.order ||
    trimmedSearch !== menuItemsState.search;
  const snapshotAt = isNewQuery ? new Date().toISOString() : menuItemsState.snapshotAt;

  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const queryKey = offers
    ? `p=${safePage}:s=${MENU_PAGE_SIZE}:sort=${sort}:dir=${dir}:q=${trimmedSearch.toLowerCase()}`
    : `c=${category}:o=0:p=${safePage}:s=${MENU_PAGE_SIZE}:sort=${sort}:dir=${dir}:q=${trimmedSearch.toLowerCase()}`;
  const hasCached = !forceRefresh && window.RestoQRRestaurantCache &&
    window.RestoQRRestaurantCache.getSectionPage(restaurantId, offers ? "offers" : "items", queryKey);

  menuItemsState = {
    ...menuItemsState,
    status: "loading",
    restaurantId,
    page: safePage,
    pageSize: MENU_PAGE_SIZE,
    category,
    offersOnly: offers,
    sort,
    order: dir,
    search: trimmedSearch,
    snapshotAt,
    error: null
  };
  if (!hasCached) {
    renderMenuItemsShimmers(6);
  }

  const categoryLabelById = new Map(
    (activeMenuData.categories || []).map((cat) => [cat.id, cat.label])
  );

  try {
    const result = offers
      ? await window.RestoQRSupabase.fetchRestaurantOffersPage({
          restaurantId,
          search: trimmedSearch,
          sort,
          order: dir,
          page: safePage,
          pageSize: MENU_PAGE_SIZE,
          snapshotAt,
          signal: menuAbortController ? menuAbortController.signal : null,
          forceRefresh
        })
      : await window.RestoQRSupabase.fetchMenuItemsPage({
          restaurantId,
          categoryId: category,
          offersOnly: false,
          search: trimmedSearch,
          sort,
          order: dir,
          page: safePage,
          pageSize: MENU_PAGE_SIZE,
          snapshotAt,
          categoryLabelById,
          signal: menuAbortController ? menuAbortController.signal : null,
          forceRefresh
        });

    if (requestSeq !== menuRequestSeq || !activeMenuData || activeMenuData.restaurantId !== restaurantId) {
      return null;
    }

    const dedupedItems = window.RestoQRSupabase.dedupeById(result.items);
    activeMenuData.items = dedupedItems;
    menuItemsState = {
      status: "success",
      restaurantId,
      items: dedupedItems,
      totalCount: result.totalCount,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
      category,
      offersOnly: offers,
      sort,
      order: dir,
      search: trimmedSearch,
      snapshotAt,
      error: null
    };
    updateMenuItems(activeMenuData);
    scheduleNextMenuExpiryCheck();
    persistCurrentRestaurantUiState({ page: result.page });
    return result;
  } catch (error) {
    if (requestSeq !== menuRequestSeq || error?.isCancelled) {
      return null;
    }

    const ui = uiStrings();
    const { RestoQRFetchError, reportError } = window.RestoQRErrorReporter;
    const normalizedError = error instanceof RestoQRFetchError
      ? error
      : new RestoQRFetchError({
          code: "UNEXPECTED_MENU_ITEMS_FETCH_ERROR",
          userMessage: ui.menuLoadErrorGeneric,
          developerMessage: `Unexpected error in loadMenuItemsPage: ${error?.message || String(error)}`,
          cause: error
        });

    reportError(normalizedError, {
      feature: "menu-items",
      restaurantId,
      category,
      offersOnly: offers,
      sort,
      order: dir,
      search: trimmedSearch,
      page: safePage,
      pageSize: MENU_PAGE_SIZE,
      language: activeLanguage
    });

    menuItemsState = {
      ...menuItemsState,
      status: "error",
      items: [],
      error: normalizedError
    };
    renderMenuItemsError(normalizedError);
    return null;
  }
}



let bannerSettleTimer = null;
let bannerSlides = [];

function bannerSlideCount() {
  return activeMenuData && activeMenuData.banners ? activeMenuData.banners.length : 0;
}

function bannerOffsetsFor(activeIndex, count) {
  if (count >= 3) {
    return [-2, -1, 0, 1, 2].map((offset) => ({
      index: ((activeIndex + offset) % count + count) % count,
      offset
    }));
  }
  if (count === 2) {
    return [
      { index: activeIndex, offset: 0 },
      { index: 1 - activeIndex, offset: activeIndex === 0 ? 1 : -1 }
    ];
  }
  return count === 1 ? [{ index: 0, offset: 0 }] : [];
}

function layoutBannerSlides() {
  const stage = document.getElementById("menu-banner-stage");
  const count = bannerSlideCount();
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  const gap = 12;
  const compact = window.matchMedia("(max-width: 1023px)").matches;
  let activeW = W;
  let sideW = W;
  let sideH = H;
  let activeLeft = 0;
  if (!compact && count >= 3) {
    const unit = (W - gap * 2) / 3.86;
    activeW = unit * 1.86;
    sideW = unit;
    sideH = Math.round(H * 176 / 218);
    activeLeft = (W - activeW) / 2;
  } else if (!compact && count === 2) {
    const unit = (W - gap) / 2.86;
    activeW = unit * 1.86;
    sideW = unit;
    sideH = Math.round(H * 176 / 218);
    const leftNeighbor = bannerSlides.some((slide) => slide.offset < 0);
    activeLeft = leftNeighbor ? sideW + gap : 0;
  } else {
    activeLeft = 0;
  }

  bannerSlides.forEach((slide) => {
    const { element, offset } = slide;
    const isActive = offset === 0;
    const width = isActive ? activeW : sideW;
    const height = isActive ? H : sideH;
    let left = activeLeft;
    if (offset > 0) {
      left = activeLeft + activeW + gap + (offset - 1) * (sideW + gap);
    } else if (offset < 0) {
      left = activeLeft - gap - sideW + (offset + 1) * (sideW + gap);
    }
    element.style.left = `${left}px`;
    element.style.top = `${(H - height) / 2}px`;
    element.style.width = `${width}px`;
    element.style.height = `${height}px`;
    const hasRedirect = Boolean(slide.banner && typeof slide.banner.redirectUrl === "string" && slide.banner.redirectUrl.trim());
    element.classList.toggle("is-active", isActive);
    element.classList.toggle("is-clickable", isActive && hasRedirect);
    const isVisible = Math.abs(offset) <= 1 && (compact ? isActive : true);
    element.tabIndex = isVisible && (!isActive || hasRedirect) ? 0 : -1;
    element.setAttribute("aria-hidden", String(!isVisible));
    element.dataset.menuBannerStep = String(Math.sign(offset));
    if (slide.banner && slide.banner.id) {
      element.dataset.bannerId = String(slide.banner.id);
    }
    if (isActive && hasRedirect) {
      element.dataset.bannerRedirectUrl = slide.banner.redirectUrl.trim();
    } else {
      delete element.dataset.bannerRedirectUrl;
    }
  });
}

function updateBannerLabels() {
  const banners = activeMenuData.banners;
  const ui = uiStrings();
  bannerSlides.forEach(({ element, banner, offset }) => {
    const image = element.querySelector("img");
    image.alt = offset === 0 ? banner.imageAlt : "";
    if (offset === 0) {
      element.setAttribute(
        "aria-label",
        ui.menuPhotoAria(activeBannerIndex + 1, banners.length, banner.imageAlt)
      );
    } else {
      element.setAttribute(
        "aria-label",
        offset < 0 ? ui.prevPhotoAria(banner.imageAlt) : ui.nextPhotoAria(banner.imageAlt)
      );
    }
  });
  document.querySelectorAll("[data-menu-banner-index]").forEach((button) => {
    button.setAttribute(
      "aria-current",
      String(Number(button.dataset.menuBannerIndex) === activeBannerIndex)
    );
  });
}

function renderMenuBanner() {
  window.clearTimeout(bannerSettleTimer);
  bannerSettleTimer = null;
  const stage = document.getElementById("menu-banner-stage");
  const track = document.getElementById("menu-banner-track");
  const banners = activeMenuData && activeMenuData.banners;
  if (!banners || !banners.length) {
    bannerSlides = [];
    track.replaceChildren();
    return;
  }
  stage.classList.add("is-instant");
  bannerSlides = bannerOffsetsFor(activeBannerIndex, banners.length).map(({ index, offset }) => {
    const element = document.createElement("button");
    element.className = "menu-banner-slide";
    element.type = "button";
    const image = document.createElement("img");
    image.src = banners[index].imageUrl;
    image.alt = "";
    element.append(image);
    return { element, banner: banners[index], index, offset };
  });
  track.replaceChildren(...bannerSlides.map((slide) => slide.element));
  layoutBannerSlides();
  updateBannerLabels();
  void stage.offsetWidth;
  stage.classList.remove("is-instant");
}

function setMenuBanner(index) {
  const banners = activeMenuData && activeMenuData.banners;
  if (!banners || banners.length < 2) {
    return;
  }
  const count = banners.length;
  if (bannerSettleTimer !== null) {
    renderMenuBanner();
  }
  const nextIndex = ((index % count) + count) % count;
  if (nextIndex === activeBannerIndex) {
    return;
  }
  let delta = nextIndex - activeBannerIndex;
  if (Math.abs(delta) > count / 2) {
    delta += delta > 0 ? -count : count;
  }
  activeBannerIndex = nextIndex;

  if (Math.abs(delta) !== 1) {
    renderMenuBanner();
    return;
  }

  if (count === 2) {
    const offsets = new Map(
      bannerOffsetsFor(activeBannerIndex, count).map((entry) => [entry.index, entry.offset])
    );
    bannerSlides.forEach((slide) => {
      slide.offset = offsets.get(slide.index);
    });
  } else {
    bannerSlides.forEach((slide) => {
      slide.offset -= delta;
    });
  }
  layoutBannerSlides();
  updateBannerLabels();
  bannerSettleTimer = window.setTimeout(renderMenuBanner, 400);
}

window.addEventListener("resize", () => {
  if (bannerSlides.length && bannerSettleTimer === null) {
    const stage = document.getElementById("menu-banner-stage");
    stage.classList.add("is-instant");
    layoutBannerSlides();
    void stage.offsetWidth;
    stage.classList.remove("is-instant");
  }
});

function renderMenuGallery(menuData) {
  const gallery = document.getElementById("menu-banner-gallery");
  const stage = document.getElementById("menu-banner-stage");
  const indicatorsContainer = document.getElementById("menu-banner-indicators");
  const banners = menuData.banners;
  gallery.hidden = banners.length === 0;
  gallery.classList.toggle("is-single-banner", banners.length === 1);
  stage.classList.toggle("is-single-banner", banners.length === 1);
  stage.classList.toggle("is-two-banners", banners.length === 2);
  indicatorsContainer.hidden = banners.length < 2;

  if (!banners.length) {
    indicatorsContainer.replaceChildren();
    renderMenuBanner();
    return;
  }

  const indicators = banners.map((banner, index) => {
    const button = document.createElement("button");
    button.className = "menu-banner-indicator";
    button.type = "button";
    button.dataset.menuBannerIndex = String(index);
    button.setAttribute("aria-label", uiStrings().showPhotoAria(index + 1, banner.imageAlt));
    button.setAttribute("aria-current", String(index === activeBannerIndex));
    return button;
  });
  indicatorsContainer.replaceChildren(...indicators);
  renderMenuBanner();
}

let menuBannersRequestSeq = 0;
let menuBannersAbortController = null;

function renderBannerShimmer() {
  const gallery = document.getElementById("menu-banner-gallery");
  const stage = document.getElementById("menu-banner-stage");
  const track = document.getElementById("menu-banner-track");
  const indicatorsContainer = document.getElementById("menu-banner-indicators");

  gallery.hidden = false;
  gallery.classList.add("is-single-banner");
  stage.classList.add("is-single-banner");
  stage.classList.remove("is-two-banners");
  indicatorsContainer.hidden = true;
  indicatorsContainer.replaceChildren();
  bannerSlides = [];

  const shimmerRow = document.createElement("div");
  shimmerRow.className = "menu-banner-shimmer-row";
  shimmerRow.setAttribute("aria-hidden", "true");

  const leftSide = document.createElement("div");
  leftSide.className = "menu-banner-shimmer-side shimmer-block";
  const centerCard = document.createElement("div");
  centerCard.className = "menu-banner-shimmer-main shimmer-block";
  const rightSide = document.createElement("div");
  rightSide.className = "menu-banner-shimmer-side shimmer-block";

  shimmerRow.append(leftSide, centerCard, rightSide);
  track.replaceChildren(shimmerRow);
}

function renderBannerError(error, menuId, restaurantName) {
  const ui = uiStrings();
  const gallery = document.getElementById("menu-banner-gallery");
  const stage = document.getElementById("menu-banner-stage");
  const track = document.getElementById("menu-banner-track");
  const indicatorsContainer = document.getElementById("menu-banner-indicators");

  gallery.hidden = false;
  gallery.classList.add("is-single-banner");
  stage.classList.add("is-single-banner");
  stage.classList.remove("is-two-banners");
  indicatorsContainer.hidden = true;
  indicatorsContainer.replaceChildren();
  bannerSlides = [];

  const box = document.createElement("div");
  box.className = "menu-banner-error";
  box.setAttribute("role", "alert");

  const copy = document.createElement("div");
  copy.className = "menu-banner-error-copy";
  const title = document.createElement("strong");
  title.textContent = ui.bannersLoadErrorTitle;
  const msg = document.createElement("span");
  msg.textContent = error?.userMessage || ui.bannersLoadErrorGeneric;
  copy.append(title, msg);

  const retry = document.createElement("button");
  retry.className = "restaurants-feedback-retry";
  retry.type = "button";
  retry.textContent = ui.retryLabel;
  retry.addEventListener("click", () => {
    loadRestaurantBanners(menuId, restaurantName, { forceRefresh: true });
  });

  box.append(createCartIcon(error?.code === "NETWORK_OFFLINE" ? "wifi_off" : "cloud_off"), copy, retry);
  track.replaceChildren(box);
}

async function loadRestaurantBanners(menuId, restaurantName, { restaurantId = activeMenuData?.restaurantId || null, forceRefresh = false } = {}) {
  const gallery = document.getElementById("menu-banner-gallery");
  if (!menuId) {
    if (activeMenuData) {
      activeMenuData.banners = [];
    }
    gallery.hidden = true;
    return [];
  }

  const requestSeq = ++menuBannersRequestSeq;
  if (menuBannersAbortController) {
    menuBannersAbortController.abort();
  }
  menuBannersAbortController = typeof AbortController === "function" ? new AbortController() : null;

  const cachedEntry = !forceRefresh && restaurantId && window.RestoQRRestaurantCache
    ? window.RestoQRRestaurantCache.getRestaurant(restaurantId)
    : null;
  const hasCached = Boolean(cachedEntry && Array.isArray(cachedEntry.banners));
  if (!hasCached) {
    renderBannerShimmer();
  }

  try {
    const banners = await window.RestoQRSupabase.fetchRestaurantBanners(menuId, restaurantName, {
      restaurantId,
      signal: menuBannersAbortController ? menuBannersAbortController.signal : null,
      forceRefresh
    });

    if (requestSeq !== menuBannersRequestSeq || !activeMenuData || activeMenuData.menuId !== menuId) {
      return null;
    }

    activeMenuData.banners = banners;
    activeBannerIndex = 0;
    renderMenuGallery(activeMenuData);
    return banners;
  } catch (error) {
    if (requestSeq !== menuBannersRequestSeq || error?.isCancelled) {
      return null;
    }

    const ui = uiStrings();
    const { RestoQRFetchError, reportError } = window.RestoQRErrorReporter;
    const normalizedError = error instanceof RestoQRFetchError
      ? error
      : new RestoQRFetchError({
          code: "UNEXPECTED_BANNERS_FETCH_ERROR",
          userMessage: ui.bannersLoadErrorGeneric,
          developerMessage: `Unexpected error in loadRestaurantBanners for menu "${menuId}": ${error?.message || String(error)}`,
          cause: error
        });

    reportError(normalizedError, {
      feature: "menu-banners",
      menuId,
      restaurantName,
      language: activeLanguage
    });

    renderBannerError(normalizedError, menuId, restaurantName);
    return null;
  }
}

function getUserInitials(name) {
  const cleaned = typeof name === "string" ? name.trim() : "";
  if (!cleaned) {
    return "?";
  }
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${Array.from(parts[0])[0] || ""}${Array.from(parts[parts.length - 1])[0] || ""}`.toUpperCase();
  }
  const chars = Array.from(parts[0]);
  return chars.slice(0, 2).join("").toUpperCase();
}

function createStarIcons(rating, maxStars = 5) {
  const filled = Math.max(0, Math.min(maxStars, Math.round(Number(rating) || 0)));
  const nodes = [];
  for (let i = 1; i <= maxStars; i += 1) {
    const star = document.createElement("span");
    star.className = `material-symbols-outlined comment-star${i <= filled ? " is-filled" : ""}`;
    star.setAttribute("aria-hidden", "true");
    star.textContent = "star";
    nodes.push(star);
  }
  return nodes;
}

function formatCommentDate(isoString) {
  if (!isoString) {
    return "";
  }
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  try {
    return new Intl.DateTimeFormat(activeLocale(), {
      year: "numeric",
      month: "short",
      day: "numeric"
    }).format(parsed);
  } catch {
    return parsed.toISOString().slice(0, 10);
  }
}

function updateReviewsSummary(rating, ratingCount) {
  const safeRating = Number.isFinite(Number(rating)) ? Number(rating) : 0;
  const safeCount = Number.isInteger(Number(ratingCount)) ? Number(ratingCount) : 0;
  const ui = uiStrings();

  const headerRating = document.getElementById("menu-restaurant-rating");
  if (headerRating) {
    headerRating.textContent = formatRating(safeRating);
  }
  const headerCount = document.getElementById("menu-restaurant-rating-count");
  if (headerCount) {
    headerCount.textContent = ui.ratingsCount(safeCount.toLocaleString(activeLocale()));
  }

  const avgEl = document.getElementById("menu-reviews-avg");
  if (avgEl) {
    avgEl.textContent = formatRating(safeRating);
  }
  const starsEl = document.getElementById("menu-reviews-summary-stars");
  if (starsEl) {
    starsEl.replaceChildren(...createStarIcons(safeRating));
  }
  const totalEl = document.getElementById("menu-reviews-total");
  if (totalEl) {
    totalEl.textContent = ui.ratingsCount(safeCount.toLocaleString(activeLocale()));
  }
}

function createCommentCard(comment) {
  const ui = uiStrings();
  const isEditing = editingCommentId !== null && String(editingCommentId) === String(comment.id);
  const card = document.createElement("article");
  card.className = `comment-card${isEditing ? " is-editing" : ""}`;
  card.dataset.commentId = String(comment.id);

  const avatar = document.createElement("div");
  avatar.className = "comment-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = getUserInitials(comment.userName);

  const body = document.createElement("div");
  body.className = "comment-card-body";

  const topRow = document.createElement("div");
  topRow.className = "comment-card-header";

  const authorWrap = document.createElement("div");
  authorWrap.className = "comment-author-wrap";
  const author = document.createElement("h4");
  author.className = "comment-author";
  author.textContent = comment.userName;
  const dateText = formatCommentDate(comment.createdAt);
  if (dateText) {
    const dateEl = document.createElement("time");
    dateEl.className = "comment-date";
    dateEl.dateTime = comment.createdAt;
    dateEl.textContent = dateText;
    authorWrap.append(author, dateEl);
  } else {
    authorWrap.append(author);
  }
  topRow.append(authorWrap);

  const metaActions = document.createElement("div");
  metaActions.className = "comment-header-meta";

  if (!isEditing && Number.isFinite(comment.rating) && comment.rating >= 1) {
    const starsWrap = document.createElement("div");
    starsWrap.className = "comment-stars";
    starsWrap.setAttribute("aria-label", `${comment.rating} / 5`);
    starsWrap.append(...createStarIcons(comment.rating));
    const ratingValue = document.createElement("span");
    ratingValue.className = "comment-rating-value";
    ratingValue.textContent = `${comment.rating}.0`;
    starsWrap.append(ratingValue);
    metaActions.append(starsWrap);
  }

  if (comment.isOwner && !isEditing) {
    const optionsWrap = document.createElement("div");
    optionsWrap.className = "comment-options";

    const optionsBtn = document.createElement("button");
    optionsBtn.className = "comment-options-btn";
    optionsBtn.type = "button";
    optionsBtn.dataset.commentOptionsToggle = String(comment.id);
    optionsBtn.setAttribute("aria-haspopup", "menu");
    optionsBtn.setAttribute("aria-expanded", "false");
    optionsBtn.setAttribute("aria-label", ui.commentOptionsAria);
    optionsBtn.append(createCartIcon("more_vert"));

    const menu = document.createElement("div");
    menu.className = "comment-options-menu";
    menu.setAttribute("role", "menu");
    menu.hidden = true;

    const editBtn = document.createElement("button");
    editBtn.className = "comment-options-item";
    editBtn.type = "button";
    editBtn.setAttribute("role", "menuitem");
    editBtn.dataset.commentAction = "edit";
    editBtn.dataset.commentId = String(comment.id);
    editBtn.append(createCartIcon("edit"), document.createTextNode(ui.commentEditAction));

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "comment-options-item is-danger";
    deleteBtn.type = "button";
    deleteBtn.setAttribute("role", "menuitem");
    deleteBtn.dataset.commentAction = "delete";
    deleteBtn.dataset.commentId = String(comment.id);
    deleteBtn.append(createCartIcon("delete"), document.createTextNode(ui.commentDeleteAction));

    menu.append(editBtn, deleteBtn);
    optionsWrap.append(optionsBtn, menu);
    metaActions.append(optionsWrap);
  }

  if (metaActions.childElementCount > 0) {
    topRow.append(metaActions);
  }

  body.append(topRow);

  if (isEditing) {
    const editForm = document.createElement("form");
    editForm.className = "comment-edit-form";
    editForm.dataset.editCommentId = String(comment.id);
    editForm.noValidate = true;

    const starsRow = document.createElement("div");
    starsRow.className = "star-rating-input comment-edit-stars";
    starsRow.setAttribute("role", "radiogroup");
    starsRow.setAttribute("aria-label", ui.reviewsRatingLabel);
    for (let i = 1; i <= 5; i += 1) {
      const starBtn = document.createElement("button");
      starBtn.type = "button";
      starBtn.className = `star-rating-btn${i <= editingCommentRating ? " is-active" : ""}`;
      starBtn.dataset.editStarValue = String(i);
      starBtn.setAttribute("role", "radio");
      starBtn.setAttribute("aria-checked", String(i === editingCommentRating));
      starBtn.setAttribute("aria-label", `${i} / 5`);
      const icon = document.createElement("span");
      icon.className = "material-symbols-outlined";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "star";
      starBtn.append(icon);
      starsRow.append(starBtn);
    }

    const textarea = document.createElement("textarea");
    textarea.className = "comment-edit-textarea";
    textarea.rows = 3;
    textarea.maxLength = 500;
    textarea.placeholder = ui.reviewsCommentPlaceholder;
    textarea.value = comment.comment || "";

    const feedback = document.createElement("p");
    feedback.className = "menu-review-form-feedback is-error comment-edit-feedback";
    feedback.setAttribute("role", "alert");
    feedback.hidden = true;

    const actions = document.createElement("div");
    actions.className = "comment-edit-actions";

    const cancelBtn = document.createElement("button");
    cancelBtn.className = "comment-edit-cancel";
    cancelBtn.type = "button";
    cancelBtn.dataset.commentAction = "cancel-edit";
    cancelBtn.textContent = ui.cancel;

    const saveBtn = document.createElement("button");
    saveBtn.className = "comment-edit-save";
    saveBtn.type = "submit";
    saveBtn.textContent = ui.commentSaveAction;

    actions.append(cancelBtn, saveBtn);
    editForm.append(starsRow, textarea, feedback, actions);
    body.append(editForm);
  } else if (comment.comment) {
    const text = document.createElement("p");
    text.className = "comment-text";
    text.textContent = comment.comment;
    body.append(text);
  }

  card.append(avatar, body);
  return card;
}

function createCommentShimmerCard() {
  const card = document.createElement("div");
  card.className = "comment-card comment-card-shimmer";
  card.setAttribute("aria-hidden", "true");

  const avatar = document.createElement("div");
  avatar.className = "comment-avatar shimmer-block";

  const body = document.createElement("div");
  body.className = "comment-card-body";

  const header = document.createElement("div");
  header.className = "comment-card-header";
  const nameBar = document.createElement("span");
  nameBar.className = "shimmer-block shimmer-line shimmer-line-comment-name";
  const starsBar = document.createElement("span");
  starsBar.className = "shimmer-block shimmer-line shimmer-line-comment-stars";
  header.append(nameBar, starsBar);

  const line1 = document.createElement("span");
  line1.className = "shimmer-block shimmer-line shimmer-line-comment-text";
  const line2 = document.createElement("span");
  line2.className = "shimmer-block shimmer-line shimmer-line-comment-text is-short";

  body.append(header, line1, line2);
  card.append(avatar, body);
  return card;
}

function renderReviewsSectionShimmer() {
  const section = document.getElementById("menu-reviews-section");
  if (!section) {
    return;
  }
  section.hidden = false;
  section.classList.add("is-loading");
  section.setAttribute("aria-busy", "true");

  const summary = document.getElementById("menu-reviews-summary");
  if (summary && !summary.parentElement.querySelector(".menu-reviews-summary-shimmer")) {
    const sumShimmer = document.createElement("div");
    sumShimmer.className = "menu-reviews-summary-shimmer shimmer-block";
    sumShimmer.setAttribute("aria-hidden", "true");
    summary.after(sumShimmer);
  }

  const form = document.getElementById("menu-review-form");
  if (form && !section.querySelector(".menu-review-form-shimmer")) {
    const formShimmer = document.createElement("div");
    formShimmer.className = "menu-review-form-shimmer";
    formShimmer.setAttribute("aria-hidden", "true");

    const formTitle = document.createElement("span");
    formTitle.className = "shimmer-block shimmer-line shimmer-line-review-form-title";

    const starsBox = document.createElement("span");
    starsBox.className = "shimmer-block shimmer-review-stars";

    const textareaBox = document.createElement("span");
    textareaBox.className = "shimmer-block shimmer-review-textarea";

    const submitBox = document.createElement("span");
    submitBox.className = "shimmer-block shimmer-review-submit";

    formShimmer.append(formTitle, starsBox, textareaBox, submitBox);
    form.after(formShimmer);
  }

  renderCommentsShimmers(4);
}

function clearReviewsSectionShimmer() {
  const section = document.getElementById("menu-reviews-section");
  if (!section) {
    return;
  }
  section.classList.remove("is-loading");
  section.removeAttribute("aria-busy");
  section.querySelectorAll(".menu-reviews-summary-shimmer, .menu-review-form-shimmer").forEach((el) => el.remove());
}

function renderCommentsShimmers(count = 4) {
  const list = document.getElementById("menu-comments-list");
  if (!list) {
    return;
  }
  list.setAttribute("aria-busy", "true");
  list.replaceChildren(...Array.from({ length: count }, createCommentShimmerCard));
  const nav = document.getElementById("menu-comments-pagination");
  if (nav) {
    nav.hidden = true;
  }
}

function renderCommentsError(error) {
  clearReviewsSectionShimmer();
  const list = document.getElementById("menu-comments-list");
  if (!list) {
    return;
  }
  const ui = uiStrings();
  list.removeAttribute("aria-busy");

  const box = document.createElement("div");
  box.className = "restaurants-feedback-card is-error";
  box.setAttribute("role", "alert");

  const iconWrap = document.createElement("div");
  iconWrap.className = "restaurants-feedback-icon";
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.append(createCartIcon(error?.code === "NETWORK_OFFLINE" ? "wifi_off" : "cloud_off"));

  const title = document.createElement("h3");
  title.className = "restaurants-feedback-title";
  title.textContent = ui.commentsLoadErrorTitle;

  const message = document.createElement("p");
  message.className = "restaurants-feedback-message";
  message.textContent = error?.userMessage || ui.commentsLoadErrorGeneric;

  const retryButton = document.createElement("button");
  retryButton.className = "restaurants-feedback-retry";
  retryButton.type = "button";
  retryButton.textContent = ui.retryLabel;
  retryButton.addEventListener("click", () => {
    loadRestaurantCommentsPage({ page: menuCommentsState.page || 1, forceRefresh: true });
  });

  box.append(iconWrap, title, message, retryButton);
  list.replaceChildren(box);
  const nav = document.getElementById("menu-comments-pagination");
  if (nav) {
    nav.hidden = true;
  }
}

function renderCommentsEmpty() {
  const list = document.getElementById("menu-comments-list");
  if (!list) {
    return;
  }
  const ui = uiStrings();
  list.removeAttribute("aria-busy");

  const empty = document.createElement("div");
  empty.className = "comments-empty-state";
  const icon = document.createElement("span");
  icon.className = "material-symbols-outlined comments-empty-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "rate_review";
  const title = document.createElement("h3");
  title.className = "comments-empty-title";
  title.textContent = ui.commentsEmptyTitle;
  const desc = document.createElement("p");
  desc.className = "comments-empty-description";
  desc.textContent = ui.commentsEmptyDescription;
  empty.append(icon, title, desc);
  list.replaceChildren(empty);

  const nav = document.getElementById("menu-comments-pagination");
  if (nav) {
    nav.hidden = true;
  }
}

function renderCommentsPagination(page, totalPages) {
  const nav = document.getElementById("menu-comments-pagination");
  if (!nav) {
    return;
  }
  const ui = uiStrings();
  nav.setAttribute("aria-label", ui.commentsPaginationAriaLabel);

  if (totalPages <= 1) {
    nav.hidden = true;
    nav.replaceChildren();
    return;
  }

  nav.hidden = false;

  const prevBtn = document.createElement("button");
  prevBtn.className = "directory-pagination-btn directory-pagination-prev";
  prevBtn.type = "button";
  prevBtn.dataset.commentsPage = String(page - 1);
  prevBtn.disabled = page <= 1;
  prevBtn.setAttribute("aria-label", ui.previousPage);
  prevBtn.append(createCartIcon("chevron_left"), document.createTextNode(ui.previousPage));

  const pagesWrap = document.createElement("div");
  pagesWrap.className = "directory-pagination-pages";

  buildPaginationSequence(page, totalPages).forEach((entry) => {
    if (entry === "ellipsis") {
      const dots = document.createElement("span");
      dots.className = "directory-pagination-ellipsis";
      dots.setAttribute("aria-hidden", "true");
      dots.textContent = "…";
      pagesWrap.append(dots);
      return;
    }
    const pageBtn = document.createElement("button");
    pageBtn.className = "directory-pagination-btn directory-pagination-number";
    pageBtn.type = "button";
    pageBtn.dataset.commentsPage = String(entry);
    pageBtn.textContent = formatNumber(entry);
    if (entry === page) {
      pageBtn.setAttribute("aria-current", "page");
    }
    pagesWrap.append(pageBtn);
  });

  const nextBtn = document.createElement("button");
  nextBtn.className = "directory-pagination-btn directory-pagination-next";
  nextBtn.type = "button";
  nextBtn.dataset.commentsPage = String(page + 1);
  nextBtn.disabled = page >= totalPages;
  nextBtn.setAttribute("aria-label", ui.nextPage);
  nextBtn.append(document.createTextNode(ui.nextPage), createCartIcon("chevron_right"));

  const statusText = document.createElement("span");
  statusText.className = "directory-pagination-info";
  statusText.textContent = ui.pageOfPages(formatNumber(page), formatNumber(totalPages));

  nav.replaceChildren(prevBtn, pagesWrap, nextBtn, statusText);
}

function renderCommentsState() {
  if (menuCommentsState.status === "loading") {
    renderCommentsShimmers(4);
    return;
  }
  if (menuCommentsState.status === "error") {
    renderCommentsError(menuCommentsState.error);
    return;
  }
  if (menuCommentsState.status !== "success") {
    return;
  }

  clearReviewsSectionShimmer();
  const list = document.getElementById("menu-comments-list");
  if (!list) {
    return;
  }
  if (!menuCommentsState.items.length) {
    renderCommentsEmpty();
    return;
  }
  list.removeAttribute("aria-busy");
  list.replaceChildren(...menuCommentsState.items.map(createCommentCard));
  renderCommentsPagination(menuCommentsState.page, menuCommentsState.totalPages);
}

async function loadRestaurantCommentsPage({ page = 1, forceRefresh = false } = {}) {
  if (!activeMenuData || !window.RestoQRSupabase.isUuid(activeMenuData.restaurantId)) {
    return null;
  }

  const restaurantId = activeMenuData.restaurantId;
  const requestSeq = ++menuCommentsRequestSeq;
  if (menuCommentsAbortController) {
    menuCommentsAbortController.abort();
  }
  menuCommentsAbortController = typeof AbortController === "function" ? new AbortController() : null;

  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const isNewQuery =
    forceRefresh ||
    !menuCommentsState.snapshotAt ||
    safePage === 1 ||
    restaurantId !== menuCommentsState.restaurantId;
  const snapshotAt = isNewQuery ? new Date().toISOString() : menuCommentsState.snapshotAt;

  const commentQueryKey = `p=${safePage}:s=${MENU_COMMENTS_PAGE_SIZE}`;
  const hasCached = !forceRefresh && window.RestoQRRestaurantCache &&
    window.RestoQRRestaurantCache.getSectionPage(restaurantId, "comments", commentQueryKey);

  menuCommentsState = {
    ...menuCommentsState,
    status: "loading",
    restaurantId,
    page: safePage,
    pageSize: MENU_COMMENTS_PAGE_SIZE,
    snapshotAt,
    error: null
  };
  if (!hasCached) {
    renderCommentsShimmers(4);
  }

  try {
    const reviewer = getActiveReviewIdentity();
    const result = await window.RestoQRSupabase.fetchRestaurantCommentsPage({
      restaurantId,
      guestId: reviewer ? reviewer.id : null,
      page: safePage,
      pageSize: MENU_COMMENTS_PAGE_SIZE,
      snapshotAt,
      signal: menuCommentsAbortController ? menuCommentsAbortController.signal : null,
      forceRefresh
    });

    if (requestSeq !== menuCommentsRequestSeq || !activeMenuData || activeMenuData.restaurantId !== restaurantId) {
      return null;
    }

    const dedupedItems = window.RestoQRSupabase.dedupeById(result.items);
    menuCommentsState = {
      status: "success",
      restaurantId,
      items: dedupedItems,
      totalCount: result.totalCount,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
      snapshotAt,
      error: null
    };
    renderCommentsState();
    persistCurrentRestaurantUiState({ commentsPage: result.page });
    return result;
  } catch (error) {
    if (requestSeq !== menuCommentsRequestSeq || error?.isCancelled) {
      return null;
    }

    const ui = uiStrings();
    const { RestoQRFetchError, reportError } = window.RestoQRErrorReporter;
    const normalizedError = error instanceof RestoQRFetchError
      ? error
      : new RestoQRFetchError({
          code: "UNEXPECTED_COMMENTS_FETCH_ERROR",
          userMessage: ui.commentsLoadErrorGeneric,
          developerMessage: `Unexpected error in loadRestaurantCommentsPage: ${error?.message || String(error)}`,
          cause: error
        });

    reportError(normalizedError, {
      feature: "menu-comments",
      restaurantId,
      page: safePage,
      pageSize: MENU_COMMENTS_PAGE_SIZE,
      language: activeLanguage
    });

    menuCommentsState = {
      ...menuCommentsState,
      status: "error",
      items: [],
      error: normalizedError
    };
    renderCommentsError(normalizedError);
    return null;
  }
}

function updateReviewStarButtons(activeValue, hoverValue = 0) {
  const displayValue = hoverValue > 0 ? hoverValue : activeValue;
  document.querySelectorAll("#menu-review-stars .star-rating-btn").forEach((btn) => {
    const val = Number(btn.dataset.starValue);
    btn.classList.toggle("is-active", val <= displayValue);
    btn.setAttribute("aria-checked", String(val === activeValue));
  });
}

function showReviewFormFeedback(message, type) {
  const feedback = document.getElementById("menu-review-form-feedback");
  if (!feedback) {
    return;
  }
  if (!message) {
    feedback.hidden = true;
    feedback.textContent = "";
    feedback.classList.remove("is-error", "is-success");
    return;
  }
  feedback.hidden = false;
  feedback.textContent = message;
  feedback.classList.toggle("is-error", type === "error");
  feedback.classList.toggle("is-success", type === "success");
}

function resetReviewForm() {
  const form = document.getElementById("menu-review-form");
  if (form) {
    form.reset();
  }
  selectedReviewRating = 0;
  updateReviewStarButtons(0);
  showReviewFormFeedback("", null);
}

function hydrateMenuHeaderAndGallery(menuData, { preserveState = false, skipGallery = false, deferFilters = false } = {}) {
  const ui = uiStrings();
  const menuContent = document.getElementById("menu-content");
  const unavailable = document.getElementById("menu-unavailable");

  activeMenuData = menuData;
  activeMenuView = window.RestoQRLayoutPrefs ? window.RestoQRLayoutPrefs.get() : activeMenuView;
  if (!preserveState) {
    activeMenuCategory = "all";
    offersOnly = false;
    activeBannerIndex = 0;
    currentMenuSort = "name";
    currentMenuOrder = "asc";
    const menuSearch = document.getElementById("menu-item-search");
    if (menuSearch) {
      menuSearch.value = "";
    }
    resetReviewForm();
  }
  restorePendingReviewDraft(menuData.restaurantId);
  unavailable.hidden = true;
  menuContent.hidden = false;

  document.getElementById("menu-restaurant-name").textContent = menuData.restaurant.name;
  const statusEl = document.getElementById("menu-restaurant-status");
  const statusLabelEl = document.getElementById("menu-restaurant-status-label");
  if (statusEl && statusLabelEl) {
    const isOpenNow = typeof menuData.restaurant.isOpenNow === "boolean"
      ? menuData.restaurant.isOpenNow
      : (window.RestoQRSupabase && typeof window.RestoQRSupabase.computeIsRestaurantOpenNow === "function"
          ? window.RestoQRSupabase.computeIsRestaurantOpenNow(menuData.restaurant.opensAt, menuData.restaurant.closesAt)
          : null);
    if (typeof isOpenNow === "boolean") {
      statusEl.hidden = false;
      statusEl.classList.toggle("is-open", isOpenNow);
      statusEl.classList.toggle("is-closed", !isOpenNow);
      statusLabelEl.textContent = isOpenNow ? (ui.statusOpen || "Open") : (ui.statusClosed || "Closed");
      if (menuData.restaurant.opensAt) {
        statusEl.dataset.opensAt = menuData.restaurant.opensAt;
      }
      if (menuData.restaurant.closesAt) {
        statusEl.dataset.closesAt = menuData.restaurant.closesAt;
      }
      if (typeof scheduleNextRestaurantStatusCheck === "function") {
        scheduleNextRestaurantStatusCheck();
      }
    } else {
      statusEl.hidden = true;
      delete statusEl.dataset.opensAt;
      delete statusEl.dataset.closesAt;
    }
  }
  const hoursEl = document.getElementById("menu-restaurant-hours");
  const hoursLabelEl = document.getElementById("menu-restaurant-hours-label");
  if (hoursEl && hoursLabelEl) {
    const formattedHours = window.RestoQRSupabase && typeof window.RestoQRSupabase.formatRestaurantHours === "function"
      ? window.RestoQRSupabase.formatRestaurantHours(menuData.restaurant.opensAt, menuData.restaurant.closesAt)
      : "";
    if (formattedHours) {
      hoursEl.hidden = false;
      hoursLabelEl.textContent = formattedHours;
    } else {
      hoursEl.hidden = true;
    }
  }
  if (typeof syncMenuRestaurantFavoriteButton === "function") {
    syncMenuRestaurantFavoriteButton(menuData);
  }
  const restaurantImage = document.getElementById("menu-restaurant-image");
  restaurantImage.src = menuData.restaurant.logoUrl;
  restaurantImage.alt = menuData.restaurant.logoAlt;
  const ratingTrigger = document.getElementById("menu-restaurant-rating-trigger");
  if (ratingTrigger) {
    ratingTrigger.setAttribute("aria-label", ui.jumpToReviewsAria);
  }
  updateReviewsSummary(menuData.restaurant.rating, menuData.restaurant.ratingCount);

  const phoneLink = document.getElementById("menu-restaurant-phone");
  if (menuData.restaurant.phone && menuData.restaurant.phoneHref) {
    phoneLink.hidden = false;
    setSafeHref(phoneLink, menuData.restaurant.phoneHref);
    document.getElementById("menu-restaurant-phone-label").textContent = menuData.restaurant.phone;
  } else {
    phoneLink.hidden = true;
  }

  const addressLink = document.getElementById("menu-restaurant-address-link");
  const shortAddressEl = document.getElementById("menu-restaurant-short-address");
  if (shortAddressEl) {
    shortAddressEl.textContent = menuData.restaurant.shortAddress;
  }
  if (addressLink) {
    if (menuData.restaurant.shortAddress || menuData.restaurant.directionsUrl) {
      addressLink.hidden = false;
      setSafeHref(addressLink, menuData.restaurant.directionsUrl || "https://www.google.com/maps");
    } else {
      addressLink.hidden = true;
    }
  }

  const mapFrame = document.getElementById("menu-map-frame");
  const hasCoords = Number.isFinite(menuData.restaurant.latitude) && Number.isFinite(menuData.restaurant.longitude);
  const mapQuery = hasCoords
    ? `${menuData.restaurant.latitude},${menuData.restaurant.longitude}`
    : menuData.restaurant.address;
  const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=16&output=embed`;
  if (mapFrame.getAttribute("src") !== mapSrc) {
    mapFrame.setAttribute("src", mapSrc);
  }
  mapFrame.setAttribute("title", ui.mapPreviewAria(menuData.restaurant.shortAddress || menuData.restaurant.name));
  document.getElementById("menu-location-address").textContent = menuData.restaurant.address;
  setSafeHref(document.getElementById("menu-directions"), menuData.restaurant.directionsUrl);
  document.title = menuData.pageTitle;
  document.getElementById("page-description").content = menuData.pageDescription;
  if (!skipGallery) {
    renderMenuGallery(menuData);
  }
  if (!deferFilters) {
    renderMenuFilters(menuData);
  }
  renderMenuSortOptions();
  updateMenuSortOrderButton();
}

function restoreMenuScrollPosition(scrollY) {
  if (typeof scrollY !== "number" || !Number.isFinite(scrollY)) {
    return;
  }
  window.requestAnimationFrame(() => {
    window.scrollTo({ top: scrollY, behavior: "auto" });
  });
}

async function renderMenuPage(menuId, options = {}) {
  const { preserveState = false, targetPage = null, restoreScrollY = null } = options;
  const ui = uiStrings();
  const menuPage = document.getElementById("menu-page");
  const menuContent = document.getElementById("menu-content");
  const unavailable = document.getElementById("menu-unavailable");
  const reviewsSection = document.getElementById("menu-reviews-section");
  menuPage.hidden = false;

  const localMenuData = currentPageData.menus.find((menu) => menu.restaurantId === menuId);
  if (localMenuData) {
    if (reviewsSection) {
      reviewsSection.hidden = true;
    }
    hydrateMenuHeaderAndGallery(localMenuData, { preserveState });
    updateMenuItems(localMenuData);
    restoreMenuScrollPosition(restoreScrollY);
    return;
  }

  if (!window.RestoQRSupabase.isUuid(menuId)) {
    activeMenuData = null;
    menuContent.hidden = true;
    unavailable.hidden = false;
    const restaurant = currentPageData.restaurants.items.find((item) => item.id === menuId);
    document.getElementById("menu-unavailable-title").textContent = restaurant
      ? ui.menuComingSoonTitle(restaurant.name)
      : ui.menuNotFoundTitle;
    document.getElementById("menu-unavailable-description").textContent = restaurant
      ? ui.menuComingSoonDescription
      : ui.menuNotFoundDescription;
    return;
  }

  if (reviewsSection) {
    reviewsSection.hidden = false;
  }

  // Restore saved per-restaurant UI state (category, offersOnly, sort, order, search, page, commentsPage, bannerIndex, scrollY)
  const cachedEntry = window.RestoQRRestaurantCache ? window.RestoQRRestaurantCache.getRestaurant(menuId) : null;
  let effectivePreserveState = preserveState;
  let effectiveRestoreScrollY = restoreScrollY;
  let desiredPage = targetPage || (preserveState && menuItemsState.restaurantId === menuId ? (menuItemsState.page || 1) : 1);
  let desiredCommentsPage = preserveState && menuCommentsState.restaurantId === menuId ? (menuCommentsState.page || 1) : 1;

  if (!preserveState && cachedEntry && cachedEntry.ui) {
    activeMenuCategory = cachedEntry.ui.category || "all";
    offersOnly = Boolean(cachedEntry.ui.offersOnly);
    currentMenuSort = cachedEntry.ui.sort || "name";
    currentMenuOrder = cachedEntry.ui.order === "desc" ? "desc" : "asc";
    activeBannerIndex = Number.isInteger(cachedEntry.ui.bannerIndex) ? cachedEntry.ui.bannerIndex : 0;
    const menuSearchEl = document.getElementById("menu-item-search");
    if (menuSearchEl) {
      menuSearchEl.value = typeof cachedEntry.ui.search === "string" ? cachedEntry.ui.search : "";
    }
    desiredPage = targetPage || cachedEntry.ui.page || 1;
    desiredCommentsPage = cachedEntry.ui.commentsPage || 1;
    if (effectiveRestoreScrollY === null && Number.isFinite(cachedEntry.ui.scrollY)) {
      effectiveRestoreScrollY = cachedEntry.ui.scrollY;
    }
    effectivePreserveState = true;
    resetReviewForm();
  }

  // Fast path: returning to the exact same already-hydrated restaurant & filter/page in memory
  const currentSearch = (document.getElementById("menu-item-search")?.value ?? "").trim();
  if (
    effectivePreserveState &&
    activeMenuData &&
    activeMenuData.restaurantId === menuId &&
    menuItemsState.status === "success" &&
    menuItemsState.restaurantId === menuId &&
    menuItemsState.category === activeMenuCategory &&
    menuItemsState.offersOnly === offersOnly &&
    menuItemsState.sort === currentMenuSort &&
    menuItemsState.order === currentMenuOrder &&
    menuItemsState.search === currentSearch &&
    menuItemsState.page === desiredPage
  ) {
    if (typeof applyMenuTheme === "function") {
      applyMenuTheme(activeMenuData.menuTheme || (cachedEntry && cachedEntry.details && cachedEntry.details.menuTheme) || null);
    }
    unavailable.hidden = true;
    menuContent.hidden = false;
    if (reviewsSection) {
      reviewsSection.hidden = false;
    }
    clearReviewsSectionShimmer();
    activeMenuView = window.RestoQRLayoutPrefs ? window.RestoQRLayoutPrefs.get() : activeMenuView;
    renderMenuFilters(activeMenuData);
    renderMenuSortOptions();
    updateMenuSortOrderButton();
    updateReviewsSummary(activeMenuData.restaurant.rating, activeMenuData.restaurant.ratingCount);
    updateMenuItems(activeMenuData);
    renderCommentsState();
    scheduleNextMenuExpiryCheck();
    if (typeof scheduleNextRestaurantStatusCheck === "function") {
      scheduleNextRestaurantStatusCheck();
    }
    restoreMenuScrollPosition(effectiveRestoreScrollY);
    return;
  }

  const bundleSeq = ++menuBundleRequestSeq;
  if (menuBundleAbortController) {
    menuBundleAbortController.abort();
  }
  menuBundleAbortController = typeof AbortController === "function" ? new AbortController() : null;

  unavailable.hidden = true;
  menuContent.hidden = false;

  const hasCachedBundle = Boolean(cachedEntry && cachedEntry.details && Array.isArray(cachedEntry.categories));
  const initialSearch = (document.getElementById("menu-item-search")?.value ?? "").trim().toLowerCase();
  const initialDir = currentMenuOrder === "desc" ? "desc" : "asc";
  const initialQueryKey = offersOnly
    ? `p=${desiredPage}:s=${MENU_PAGE_SIZE}:sort=${currentMenuSort}:dir=${initialDir}:q=${initialSearch}`
    : `c=${activeMenuCategory}:o=0:p=${desiredPage}:s=${MENU_PAGE_SIZE}:sort=${currentMenuSort}:dir=${initialDir}:q=${initialSearch}`;
  const hasCachedInitialItems = Boolean(
    cachedEntry &&
    window.RestoQRRestaurantCache &&
    window.RestoQRRestaurantCache.getSectionPage(menuId, offersOnly ? "offers" : "items", initialQueryKey)
  );

  const hasCachedInitialComments = Boolean(
    cachedEntry &&
    window.RestoQRRestaurantCache &&
    window.RestoQRRestaurantCache.getSectionPage(menuId, "comments", `p=${desiredCommentsPage}:s=${MENU_COMMENTS_PAGE_SIZE}`)
  );

  let showedCustomMenuLoading = false;

  if (hasCachedBundle) {
    if (typeof applyMenuTheme === "function") {
      applyMenuTheme(cachedEntry.details.menuTheme || null);
    }
    if (reviewsSection) {
      reviewsSection.hidden = false;
      if (!hasCachedInitialComments) {
        renderReviewsSectionShimmer();
      } else {
        clearReviewsSectionShimmer();
      }
    }
    if (!hasCachedInitialItems) {
      renderMenuCategoriesShimmers();
      renderMenuSearchBarShimmer();
      renderMenuItemsShimmers(6);
    }
  } else {
    if (reviewsSection) {
      reviewsSection.hidden = true;
    }
    if (typeof showLoading === "function") {
      showLoading(ui.loadingMenu || "Loading menu…");
      showedCustomMenuLoading = true;
    }
  }

  try {
    const bundle = await window.RestoQRSupabase.fetchRestaurantMenuBundle(menuId, {
      signal: menuBundleAbortController ? menuBundleAbortController.signal : null
    });
    if (bundleSeq !== menuBundleRequestSeq) {
      if (showedCustomMenuLoading && typeof hideLoading === "function") {
        hideLoading({ skipRouteSync: true });
      }
      return;
    }
    if (!bundle) {
      if (typeof clearMenuTheme === "function") {
        clearMenuTheme();
      }
      if (showedCustomMenuLoading && typeof hideLoading === "function") {
        hideLoading({ skipRouteSync: true, revealPageId: "menu-page" });
      }
      activeMenuData = null;
      clearReviewsSectionShimmer();
      setMenuSearchBarVisible(false);
      setMenuLayoutButtonsVisible(false);
      menuContent.hidden = true;
      unavailable.hidden = false;
      document.getElementById("menu-unavailable-title").textContent = ui.menuNotFoundTitle;
      document.getElementById("menu-unavailable-description").textContent = ui.menuNotFoundDescription;
      return;
    }

    const wasCustomMenuLoading = showedCustomMenuLoading;
    // Apply the restaurant's custom theme and reveal #menu-page BEFORE measuring banner layout
    if (typeof applyMenuTheme === "function") {
      applyMenuTheme(bundle.menuTheme || null);
    }
    if (showedCustomMenuLoading && typeof hideLoading === "function") {
      hideLoading({ skipRouteSync: true, revealPageId: "menu-page" });
      showedCustomMenuLoading = false;
    }

    const refreshedCacheEntry = window.RestoQRRestaurantCache
      ? window.RestoQRRestaurantCache.getRestaurant(menuId)
      : null;
    const hasBannersReady = Boolean(
      (Array.isArray(bundle.banners) && bundle.banners.length >= 0 && cachedEntry && Array.isArray(cachedEntry.banners)) ||
      (refreshedCacheEntry && Array.isArray(refreshedCacheEntry.banners))
    );
    if (refreshedCacheEntry && Array.isArray(refreshedCacheEntry.banners)) {
      bundle.banners = refreshedCacheEntry.banners;
    }

    const hasItemsNowCached = Boolean(
      window.RestoQRRestaurantCache &&
      window.RestoQRRestaurantCache.getSectionPage(menuId, offersOnly ? "offers" : "items", initialQueryKey)
    );
    const hasCommentsNowCached = Boolean(
      window.RestoQRRestaurantCache &&
      window.RestoQRRestaurantCache.getSectionPage(menuId, "comments", `p=${desiredCommentsPage}:s=${MENU_COMMENTS_PAGE_SIZE}`)
    );

    hydrateMenuHeaderAndGallery(bundle, {
      preserveState: effectivePreserveState,
      skipGallery: !hasBannersReady,
      deferFilters: !hasItemsNowCached
    });

    // Only show shimmers if a secondary query (e.g. non-default page/filter) isn't already hydrated by the RPC
    if (!hasItemsNowCached) {
      renderMenuCategoriesShimmers();
      renderMenuSearchBarShimmer();
      renderMenuItemsShimmers(6);
    }

    if (reviewsSection) {
      reviewsSection.hidden = false;
      if (!hasCommentsNowCached) {
        renderReviewsSectionShimmer();
      } else {
        clearReviewsSectionShimmer();
      }
    }

    const tasks = [
      loadMenuItemsPage({ page: desiredPage, category: activeMenuCategory, offers: offersOnly }),
      loadRestaurantCommentsPage({ page: desiredCommentsPage })
    ];
    if (!hasBannersReady) {
      tasks.unshift(loadRestaurantBanners(bundle.menuId, bundle.restaurant.name, { restaurantId: bundle.restaurantId }));
    }

    await Promise.all(tasks);
    if (bundleSeq === menuBundleRequestSeq && (wasCustomMenuLoading || !effectivePreserveState) && typeof animateMenuPageEntrance === "function") {
      animateMenuPageEntrance();
    }
    scheduleNextMenuExpiryCheck();
    restoreMenuScrollPosition(effectiveRestoreScrollY);
  } catch (error) {
    if (showedCustomMenuLoading && typeof hideLoading === "function") {
      hideLoading({ skipRouteSync: true, revealPageId: "menu-page" });
    }
    if (bundleSeq !== menuBundleRequestSeq || error?.isCancelled) {
      return;
    }
    if (typeof clearMenuTheme === "function") {
      clearMenuTheme();
    }
    const { RestoQRFetchError, reportError } = window.RestoQRErrorReporter;
    const normalizedError = error instanceof RestoQRFetchError
      ? error
      : new RestoQRFetchError({
          code: "UNEXPECTED_MENU_BUNDLE_ERROR",
          userMessage: ui.menuLoadErrorGeneric,
          developerMessage: `Unexpected error loading menu bundle for restaurant "${menuId}": ${error?.message || String(error)}`,
          cause: error
        });

    reportError(normalizedError, {
      feature: "menu-bundle",
      restaurantId: menuId,
      language: activeLanguage
    });

    activeMenuData = null;
    renderMenuItemsError(normalizedError);
  }
}

function bindMenuControls() {
  const bannerStage = document.getElementById("menu-banner-stage");
  bannerStage.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-menu-banner-step]");
    if (!button) {
      return;
    }
    const step = Number(button.dataset.menuBannerStep);
    if (activeMenuData && button.dataset.bannerId && window.RestoQRAnalytics) {
      window.RestoQRAnalytics.trackBannerInteraction(button.dataset.bannerId, {
        restaurantId: activeMenuData.restaurantId,
        menuId: activeMenuData.menuId || null,
        metadata: {
          step,
          redirectUrl: button.dataset.bannerRedirectUrl || null
        }
      });
    }
    if (step !== 0) {
      setMenuBanner(activeBannerIndex + step);
      return;
    }
    const redirectUrl = button.dataset.bannerRedirectUrl;
    if (redirectUrl) {
      if (redirectUrl.startsWith("#")) {
        window.location.hash = redirectUrl;
      } else {
        try {
          const parsed = new URL(redirectUrl, window.location.href);
          if (parsed.protocol === "https:" || parsed.protocol === "http:") {
            window.open(parsed.href, "_blank", "noopener,noreferrer");
          }
        } catch {
          // Ignore malformed redirect URL
        }
      }
    }
  });
  bannerStage.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" && !event.target.closest(".menu-banner-arrow")) {
      bannerPointerStartX = event.clientX;
    }
  });
  bannerStage.addEventListener("pointerup", (event) => {
    if (bannerPointerStartX === null) {
      return;
    }
    const difference = event.clientX - bannerPointerStartX;
    bannerPointerStartX = null;
    if (Math.abs(difference) >= 48) {
      setMenuBanner(activeBannerIndex + (difference < 0 ? 1 : -1));
    }
  });
  bannerStage.addEventListener("pointercancel", () => {
    bannerPointerStartX = null;
  });
  document.getElementById("menu-banner-indicators").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-menu-banner-index]");
    if (button) {
      setMenuBanner(Number(button.dataset.menuBannerIndex));
    }
  });

  document.getElementById("menu-filter-list").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-menu-filter]");
    if (!button || !activeMenuData) {
      return;
    }

    const filter = button.dataset.menuFilter;
    offersOnly = filter === "offers";
    activeMenuCategory = offersOnly || filter === "all" ? "all" : filter;
    renderMenuFilters(activeMenuData);
    if (window.RestoQRSupabase.isUuid(activeMenuData.restaurantId)) {
      loadMenuItemsPage({ page: 1, category: activeMenuCategory, offers: offersOnly });
    } else {
      updateMenuItems(activeMenuData);
    }
  });

  document.querySelector(".menu-view-toggle").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-menu-view]");
    if (!button || !activeMenuData) {
      return;
    }
    activeMenuView = button.dataset.menuView;
    if (window.RestoQRLayoutPrefs) {
      window.RestoQRLayoutPrefs.set(activeMenuView);
    }
    updateMenuItems(activeMenuData);
  });

  let menuScrollSaveTimer = null;
  window.addEventListener(
    "scroll",
    () => {
      const menuPageEl = document.getElementById("menu-page");
      if (!menuPageEl || menuPageEl.hidden || !activeMenuData) {
        return;
      }
      window.clearTimeout(menuScrollSaveTimer);
      menuScrollSaveTimer = window.setTimeout(() => {
        persistCurrentRestaurantUiState();
      }, 200);
    },
    { passive: true }
  );

  document.getElementById("menu-items").addEventListener("click", (event) => {
    const detailsLink = event.target.closest("a[data-menu-details-id]");
    if (detailsLink && activeMenuData) {
      const detailsItem = activeMenuData.items.find((item) => item.id === detailsLink.dataset.menuDetailsId);
      if (detailsItem) {
        trackMenuCardInteraction(activeMenuData, detailsItem, "details", { source: "menu-card" });
      }
      return;
    }

    const button = event.target.closest("button[data-menu-action]");
    if (!button || !activeMenuData) {
      return;
    }

    const menuItem = activeMenuData.items.find((item) => item.id === button.dataset.menuItemId);
    const cartSlot = button.closest(".menu-card-cart-slot");
    if (!menuItem || !cartSlot) {
      return;
    }

    const ui = uiStrings();
    const action = button.dataset.menuAction;

    if (action === "add") {
      const itemCount = addMenuItemToCart(activeMenuData, menuItem, 1);
      trackMenuCardInteraction(activeMenuData, menuItem, "add_to_cart", {
        source: "menu-card",
        quantity: 1
      });
      const nextQty = getCartItemQuantity(activeMenuData, menuItem.id);
      const controls = createMenuCartControl(menuItem, activeMenuData, nextQty);
      cartSlot.replaceChildren(controls);
      renderCart();
      animate(controls, {
        opacity: [0, 1],
        scale: [0.92, 1],
        duration: 200,
        ease: "out(3)"
      });
      const countEl = controls.querySelector(".menu-card-stepper-count");
      animate(countEl, {
        scale: [0.55, 1.25, 1],
        y: [6, 0],
        duration: 280,
        ease: "out(3)"
      });
      animateCartFeedback(document.getElementById("cart-count"));
      document.getElementById("menu-cart-status").textContent =
        ui.addedToCartAnnouncement(menuItem.name, itemCount);
      const incBtn = controls.querySelector('[data-menu-action="increase"]');
      if (incBtn) {
        incBtn.focus();
      }
      return;
    }

    if (action === "increase" || action === "decrease") {
      const currentQty = getCartItemQuantity(activeMenuData, menuItem.id);
      const nextQty = action === "increase" ? currentQty + 1 : Math.max(1, currentQty - 1);
      if (nextQty === currentQty) {
        return;
      }
      const itemCount = setMenuItemCartQuantity(activeMenuData, menuItem, nextQty);
      renderCart();
      const countEl = cartSlot.querySelector(".menu-card-stepper-count");
      if (countEl) {
        countEl.textContent = formatNumber(nextQty);
        animate(countEl, {
          y: [action === "increase" ? 7 : -7, 0],
          scale: [0.8, 1.22, 1],
          opacity: [0.45, 1],
          duration: 220,
          ease: "out(3)"
        });
      }
      const decBtn = cartSlot.querySelector('[data-menu-action="decrease"]');
      if (decBtn) {
        decBtn.disabled = nextQty <= 1;
      }
      animateCartFeedback(button);
      document.getElementById("menu-cart-status").textContent =
        ui.updatedCartAnnouncement(menuItem.name, nextQty, itemCount);
      return;
    }

    if (action === "remove") {
      const itemCount = removeMenuItemFromCart(activeMenuData, menuItem.id);
      renderCart();
      animateCartFeedback(document.getElementById("cart-count"));
      document.getElementById("menu-cart-status").textContent =
        ui.removedFromCartAnnouncement(menuItem.name, itemCount);

      const controls = cartSlot.querySelector(".menu-card-cart-controls");
      const swapToAddButton = () => {
        if (!cartSlot.isConnected) {
          return;
        }
        const addButton = createMenuCartControl(menuItem, activeMenuData, 0);
        cartSlot.replaceChildren(addButton);
        animate(addButton, {
          opacity: [0, 1],
          scale: [0.94, 1],
          duration: 180,
          ease: "out(3)"
        });
        addButton.focus();
      };

      if (canAnimate && controls) {
        animate(controls, {
          opacity: [1, 0],
          scale: [1, 0.92],
          duration: 140,
          ease: "in(2)",
          onComplete: swapToAddButton
        });
      } else {
        swapToAddButton();
      }
    }
  });

  document.getElementById("menu-clear-filter").addEventListener("click", () => {
    if (!activeMenuData) {
      return;
    }
    window.clearTimeout(menuSearchTimer);
    const searchInput = document.getElementById("menu-item-search");
    if (searchInput) {
      searchInput.value = "";
    }
    activeMenuCategory = "all";
    offersOnly = false;
    renderMenuFilters(activeMenuData);
    if (window.RestoQRSupabase.isUuid(activeMenuData.restaurantId)) {
      loadMenuItemsPage({ page: 1, category: "all", offers: false, search: "" });
    } else {
      updateMenuItems(activeMenuData);
    }
  });

  const menuSearchInput = document.getElementById("menu-item-search");
  if (menuSearchInput) {
    menuSearchInput.addEventListener("input", () => {
      window.clearTimeout(menuSearchTimer);
      menuSearchTimer = window.setTimeout(() => {
        if (!activeMenuData) {
          return;
        }
        if (window.RestoQRSupabase.isUuid(activeMenuData.restaurantId)) {
          loadMenuItemsPage({ page: 1, search: menuSearchInput.value });
        } else {
          updateMenuItems(activeMenuData);
        }
      }, MENU_SEARCH_DEBOUNCE_MS);
    });
  }

  const menuSortOptions = document.getElementById("menu-sort-options");
  if (menuSortOptions) {
    menuSortOptions.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-menu-sort-id]");
      if (!button || !activeMenuData) {
        return;
      }
      updateMenuSort(button.dataset.menuSortId);
      if (window.RestoQRSupabase.isUuid(activeMenuData.restaurantId)) {
        loadMenuItemsPage({ page: 1, sort: currentMenuSort });
      } else {
        updateMenuItems(activeMenuData);
      }
    });
  }

  const menuSortOrderBtn = document.getElementById("menu-sort-order");
  if (menuSortOrderBtn) {
    menuSortOrderBtn.addEventListener("click", () => {
      if (!activeMenuData) {
        return;
      }
      currentMenuOrder = currentMenuOrder === "asc" ? "desc" : "asc";
      updateMenuSortOrderButton();
      if (window.RestoQRSupabase.isUuid(activeMenuData.restaurantId)) {
        loadMenuItemsPage({ page: 1, order: currentMenuOrder });
      } else {
        updateMenuItems(activeMenuData);
      }
    });
  }

  const ratingTrigger = document.getElementById("menu-restaurant-rating-trigger");
  if (ratingTrigger) {
    ratingTrigger.addEventListener("click", () => {
      const reviewsSection = document.getElementById("menu-reviews-section");
      if (reviewsSection && !reviewsSection.hidden) {
        reviewsSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  const starsContainer = document.getElementById("menu-review-stars");
  if (starsContainer) {
    starsContainer.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-star-value]");
      if (!btn) {
        return;
      }
      selectedReviewRating = Number(btn.dataset.starValue) || 0;
      updateReviewStarButtons(selectedReviewRating);
    });
    starsContainer.addEventListener("mouseover", (event) => {
      const btn = event.target.closest("button[data-star-value]");
      if (btn) {
        updateReviewStarButtons(selectedReviewRating, Number(btn.dataset.starValue) || 0);
      }
    });
    starsContainer.addEventListener("mouseleave", () => {
      updateReviewStarButtons(selectedReviewRating, 0);
    });
  }

  const reviewForm = document.getElementById("menu-review-form");
  if (reviewForm) {
    reviewForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!activeMenuData || !window.RestoQRSupabase.isUuid(activeMenuData.restaurantId)) {
        return;
      }
      const ui = uiStrings();
      const commentInput = document.getElementById("menu-review-comment");
      const submitBtn = document.getElementById("menu-review-submit");

      const commentText = (commentInput?.value ?? "").trim();
      const restaurantId = activeMenuData.restaurantId;

      const reviewer = getActiveReviewIdentity();
      if (!reviewer) {
        const draftPayload = {
          restaurantId,
          rating: selectedReviewRating,
          comment: commentInput ? commentInput.value : ""
        };
        if (
          typeof openAccountLoginDialog === "function" &&
          openAccountLoginDialog({
            reason: "review",
            pendingReviewDraft: draftPayload,
            returnRoute: `#menu/${encodeURIComponent(restaurantId)}`
          })
        ) {
          return;
        }
        if (typeof savePendingReviewDraft === "function") {
          savePendingReviewDraft(draftPayload);
        }
        if (typeof saveAuthReturnRoute === "function") {
          saveAuthReturnRoute(`#menu/${encodeURIComponent(restaurantId)}`);
        }
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        window.location.hash = "#login";
        return;
      }

      if (selectedReviewRating < 1 || selectedReviewRating > 5) {
        showReviewFormFeedback(ui.reviewsValidationBody, "error");
        document.querySelector("#menu-review-stars .star-rating-btn")?.focus();
        return;
      }

      submitBtn.disabled = true;
      const submitLabel = document.getElementById("menu-review-submit-label");
      if (submitLabel) {
        submitLabel.textContent = ui.reviewsSubmitting;
      } else {
        submitBtn.textContent = ui.reviewsSubmitting;
      }
      showReviewFormFeedback("", null);

      try {
        await window.RestoQRSupabase.submitRestaurantComment({
          restaurantId,
          userName: reviewer.name,
          userPhone: reviewer.phone || null,
          guestId: reviewer.id,
          rating: selectedReviewRating,
          comment: commentText
        });

        if (typeof clearPendingReviewDraft === "function") {
          clearPendingReviewDraft();
        }
        resetReviewForm();
        showReviewFormFeedback(ui.reviewsSubmitSuccess, "success");

        const [refreshedBundle] = await Promise.all([
          window.RestoQRSupabase.fetchRestaurantMenuBundle(restaurantId, { forceRefresh: true }).catch(() => null),
          loadRestaurantCommentsPage({ page: 1, forceRefresh: true })
        ]);
        if (refreshedBundle && activeMenuData && activeMenuData.restaurantId === restaurantId) {
          activeMenuData.restaurant.rating = refreshedBundle.restaurant.rating;
          activeMenuData.restaurant.ratingCount = refreshedBundle.restaurant.ratingCount;
          updateReviewsSummary(refreshedBundle.restaurant.rating, refreshedBundle.restaurant.ratingCount);
        }
      } catch (error) {
        const { RestoQRFetchError, reportError } = window.RestoQRErrorReporter;
        const normalizedError = error instanceof RestoQRFetchError
          ? error
          : new RestoQRFetchError({
              code: "UNEXPECTED_COMMENT_SUBMIT_ERROR",
              userMessage: ui.commentSubmitErrorGeneric,
              developerMessage: `Unexpected error submitting comment for restaurant "${restaurantId}": ${error?.message || String(error)}`,
              cause: error
            });

        reportError(normalizedError, {
          feature: "menu-comments-submit",
          restaurantId,
          rating: selectedReviewRating,
          language: activeLanguage
        });

        showReviewFormFeedback(normalizedError.userMessage || ui.commentSubmitErrorGeneric, "error");
      } finally {
        submitBtn.disabled = false;
        const submitLabel = document.getElementById("menu-review-submit-label");
        if (submitLabel) {
          submitLabel.textContent = uiStrings().reviewsSubmit;
        } else {
          submitBtn.textContent = uiStrings().reviewsSubmit;
        }
      }
    });
  }

  function closeAllCommentMenus() {
    document.querySelectorAll(".comment-options-menu").forEach((menu) => {
      menu.hidden = true;
    });
    document.querySelectorAll(".comment-options-btn").forEach((btn) => {
      btn.setAttribute("aria-expanded", "false");
    });
  }

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".comment-options")) {
      closeAllCommentMenus();
    }
  });

  const commentsList = document.getElementById("menu-comments-list");
  if (commentsList) {
    commentsList.addEventListener("click", (event) => {
      const toggleBtn = event.target.closest("button[data-comment-options-toggle]");
      if (toggleBtn) {
        const menu = toggleBtn.nextElementSibling;
        const willOpen = menu && menu.hidden;
        closeAllCommentMenus();
        if (menu && willOpen) {
          menu.hidden = false;
          toggleBtn.setAttribute("aria-expanded", "true");
        }
        return;
      }

      const editStarBtn = event.target.closest("button[data-edit-star-value]");
      if (editStarBtn) {
        editingCommentRating = Number(editStarBtn.dataset.editStarValue) || 0;
        const starsGroup = editStarBtn.closest(".comment-edit-stars");
        if (starsGroup) {
          starsGroup.querySelectorAll(".star-rating-btn").forEach((btn) => {
            const val = Number(btn.dataset.editStarValue);
            btn.classList.toggle("is-active", val <= editingCommentRating);
            btn.setAttribute("aria-checked", String(val === editingCommentRating));
          });
        }
        return;
      }

      const actionBtn = event.target.closest("button[data-comment-action]");
      if (!actionBtn) {
        return;
      }
      const action = actionBtn.dataset.commentAction;
      const commentId = actionBtn.dataset.commentId;

      if (action === "edit") {
        closeAllCommentMenus();
        const targetComment = menuCommentsState.items.find((c) => String(c.id) === String(commentId));
        if (!targetComment) {
          return;
        }
        editingCommentId = targetComment.id;
        editingCommentRating = targetComment.rating || 5;
        renderCommentsState();
        return;
      }

      if (action === "cancel-edit") {
        editingCommentId = null;
        editingCommentRating = 0;
        renderCommentsState();
        return;
      }

      if (action === "delete") {
        closeAllCommentMenus();
        pendingDeleteCommentId = commentId;
        const deleteDialog = document.getElementById("delete-comment-dialog");
        if (deleteDialog) {
          deleteDialog.showModal();
        }
      }
    });

    commentsList.addEventListener("submit", async (event) => {
      const editForm = event.target.closest(".comment-edit-form");
      if (!editForm || !activeMenuData) {
        return;
      }
      event.preventDefault();
      const ui = uiStrings();
      const commentId = editForm.dataset.editCommentId;
      const textarea = editForm.querySelector(".comment-edit-textarea");
      const feedback = editForm.querySelector(".comment-edit-feedback");
      const saveBtn = editForm.querySelector(".comment-edit-save");

      if (editingCommentRating < 1 || editingCommentRating > 5) {
        if (feedback) {
          feedback.textContent = ui.reviewsValidationBody;
          feedback.hidden = false;
        }
        return;
      }

      const restaurantId = activeMenuData.restaurantId;
      saveBtn.disabled = true;
      saveBtn.textContent = ui.commentSavingAction;
      if (feedback) {
        feedback.hidden = true;
      }

      try {
        const reviewer = getActiveReviewIdentity();
        await window.RestoQRSupabase.updateRestaurantComment({
          commentId,
          restaurantId,
          guestId: reviewer ? reviewer.id : null,
          rating: editingCommentRating,
          comment: (textarea?.value ?? "").trim()
        });

        editingCommentId = null;
        editingCommentRating = 0;

        const [refreshedBundle] = await Promise.all([
          window.RestoQRSupabase.fetchRestaurantMenuBundle(restaurantId, { forceRefresh: true }).catch(() => null),
          loadRestaurantCommentsPage({ page: menuCommentsState.page || 1, forceRefresh: true })
        ]);
        if (refreshedBundle && activeMenuData && activeMenuData.restaurantId === restaurantId) {
          activeMenuData.restaurant.rating = refreshedBundle.restaurant.rating;
          activeMenuData.restaurant.ratingCount = refreshedBundle.restaurant.ratingCount;
          updateReviewsSummary(refreshedBundle.restaurant.rating, refreshedBundle.restaurant.ratingCount);
        }
      } catch (error) {
        const { RestoQRFetchError, reportError } = window.RestoQRErrorReporter;
        const normalizedError = error instanceof RestoQRFetchError
          ? error
          : new RestoQRFetchError({
              code: "UNEXPECTED_COMMENT_UPDATE_ERROR",
              userMessage: ui.commentUpdateErrorGeneric,
              developerMessage: `Unexpected error updating comment "${commentId}": ${error?.message || String(error)}`,
              cause: error
            });
        reportError(normalizedError, {
          feature: "menu-comments-update",
          restaurantId,
          commentId,
          language: activeLanguage
        });
        if (feedback) {
          feedback.textContent = normalizedError.userMessage || ui.commentUpdateErrorGeneric;
          feedback.hidden = false;
        }
        saveBtn.disabled = false;
        saveBtn.textContent = uiStrings().commentSaveAction;
      }
    });
  }

  const deleteCommentDialog = document.getElementById("delete-comment-dialog");
  if (deleteCommentDialog) {
    deleteCommentDialog.addEventListener("click", (event) => {
      if (event.target === deleteCommentDialog) {
        deleteCommentDialog.close();
      }
    });
    deleteCommentDialog.addEventListener("close", () => {
      pendingDeleteCommentId = null;
    });
    const confirmDeleteBtn = document.getElementById("delete-comment-confirm");
    if (confirmDeleteBtn) {
      confirmDeleteBtn.addEventListener("click", async () => {
        const commentId = pendingDeleteCommentId;
        if (!commentId || !activeMenuData) {
          deleteCommentDialog.close();
          return;
        }
        const ui = uiStrings();
        const restaurantId = activeMenuData.restaurantId;
        confirmDeleteBtn.disabled = true;
        confirmDeleteBtn.textContent = ui.commentDeletingAction;

        try {
          const reviewer = getActiveReviewIdentity();
          await window.RestoQRSupabase.deleteRestaurantComment({
            commentId,
            restaurantId,
            guestId: reviewer ? reviewer.id : null
          });
          deleteCommentDialog.close();

          const nextPage = menuCommentsState.items.length <= 1 && menuCommentsState.page > 1
            ? menuCommentsState.page - 1
            : (menuCommentsState.page || 1);

          const [refreshedBundle] = await Promise.all([
            window.RestoQRSupabase.fetchRestaurantMenuBundle(restaurantId, { forceRefresh: true }).catch(() => null),
            loadRestaurantCommentsPage({ page: nextPage, forceRefresh: true })
          ]);
          if (refreshedBundle && activeMenuData && activeMenuData.restaurantId === restaurantId) {
            activeMenuData.restaurant.rating = refreshedBundle.restaurant.rating;
            activeMenuData.restaurant.ratingCount = refreshedBundle.restaurant.ratingCount;
            updateReviewsSummary(refreshedBundle.restaurant.rating, refreshedBundle.restaurant.ratingCount);
          }
        } catch (error) {
          deleteCommentDialog.close();
          const { RestoQRFetchError, reportError } = window.RestoQRErrorReporter;
          const normalizedError = error instanceof RestoQRFetchError
            ? error
            : new RestoQRFetchError({
                code: "UNEXPECTED_COMMENT_DELETE_ERROR",
                userMessage: ui.commentDeleteErrorGeneric,
                developerMessage: `Unexpected error deleting comment "${commentId}": ${error?.message || String(error)}`,
                cause: error
              });
          reportError(normalizedError, {
            feature: "menu-comments-delete",
            restaurantId,
            commentId,
            language: activeLanguage
          });
          showReviewFormFeedback(normalizedError.userMessage || ui.commentDeleteErrorGeneric, "error");
        } finally {
          confirmDeleteBtn.disabled = false;
          confirmDeleteBtn.textContent = uiStrings().deleteCommentConfirm;
        }
      });
    }
  }

  const commentsPagination = document.getElementById("menu-comments-pagination");
  if (commentsPagination) {
    commentsPagination.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-comments-page]");
      if (!button || button.disabled || !activeMenuData) {
        return;
      }
      const targetPage = Number(button.dataset.commentsPage);
      if (!Number.isInteger(targetPage) || targetPage < 1 || targetPage > menuCommentsState.totalPages || targetPage === menuCommentsState.page) {
        return;
      }
      const reviewsSection = document.getElementById("menu-reviews-section");
      if (reviewsSection) {
        reviewsSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      loadRestaurantCommentsPage({ page: targetPage });
    });
  }

  document.getElementById("menu-pagination").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-menu-page]");
    if (!button || button.disabled || !activeMenuData) {
      return;
    }
    const targetPage = Number(button.dataset.menuPage);
    if (!Number.isInteger(targetPage) || targetPage < 1 || targetPage > menuItemsState.totalPages || targetPage === menuItemsState.page) {
      return;
    }
    const menuSection = document.getElementById("menu-section-title");
    if (menuSection) {
      menuSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    loadMenuItemsPage({ page: targetPage, category: activeMenuCategory, offers: offersOnly });
  });
}

