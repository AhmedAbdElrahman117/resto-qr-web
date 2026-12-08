function createNavigationLink(linkData, activeLinkId) {
  const link = document.createElement("a");
  link.textContent = linkData.label;
  setSafeHref(link, linkData.href);
  if (linkData.id === activeLinkId) {
    link.setAttribute("aria-current", "page");
  }
  return link;
}

function renderNavigation(navigation, pageData) {
  const links = pageData.navigation.links.map((linkData) =>
    createNavigationLink(linkData, pageData.navigation.activeLinkId)
  );
  navigation.replaceChildren(...links);
}

function renderStatistics(statistics) {
  const list = document.getElementById("statistics-list");
  list.removeAttribute("aria-busy");
  const cards = statistics.map((statistic) => {
    const card = document.createElement("article");
    card.className = "stat-card";
    card.dataset.statId = statistic.id;

    const icon = document.createElement("span");
    icon.className = "stat-icon material-symbols-outlined";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = statistic.icon;

    const content = document.createElement("div");
    const value = document.createElement("p");
    value.className = "stat-value";
    value.textContent = statistic.value;

    const label = document.createElement("p");
    label.className = "stat-label";
    label.textContent = statistic.label;

    content.append(value, label);
    card.append(icon, content);
    return card;
  });

  list.replaceChildren(...cards);
}

function createStatShimmerCard() {
  const card = document.createElement("div");
  card.className = "stat-card stat-card-shimmer";
  card.setAttribute("aria-hidden", "true");

  const icon = document.createElement("span");
  icon.className = "stat-icon shimmer-block shimmer-stat-icon";

  const content = document.createElement("div");
  content.className = "stat-shimmer-content";

  const valueBar = document.createElement("span");
  valueBar.className = "shimmer-block shimmer-line shimmer-line-stat-value";

  const labelBar = document.createElement("span");
  labelBar.className = "shimmer-block shimmer-line shimmer-line-stat-label";

  content.append(valueBar, labelBar);
  card.append(icon, content);
  return card;
}

function renderStatisticsShimmers(count = 3) {
  const list = document.getElementById("statistics-list");
  list.setAttribute("aria-busy", "true");
  const shimmers = Array.from({ length: count }, createStatShimmerCard);
  list.replaceChildren(...shimmers);
}

function renderStatisticsError(error) {
  const ui = uiStrings();
  const list = document.getElementById("statistics-list");
  list.removeAttribute("aria-busy");

  const box = document.createElement("div");
  box.className = "restaurants-feedback-card stats-feedback-card is-error";
  box.setAttribute("role", "alert");

  const iconWrap = document.createElement("div");
  iconWrap.className = "restaurants-feedback-icon";
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.append(createCartIcon(error?.code === "NETWORK_OFFLINE" ? "wifi_off" : "cloud_off"));

  const title = document.createElement("h3");
  title.className = "restaurants-feedback-title";
  title.textContent = ui.statsLoadErrorTitle;

  const message = document.createElement("p");
  message.className = "restaurants-feedback-message";
  message.textContent = error?.userMessage || ui.statsLoadErrorGeneric;

  const retryButton = document.createElement("button");
  retryButton.className = "restaurants-feedback-retry";
  retryButton.type = "button";
  retryButton.textContent = ui.retryLabel;
  retryButton.addEventListener("click", () => {
    loadHomeStats({ forceRefresh: true });
  });

  box.append(iconWrap, title, message, retryButton);
  list.replaceChildren(box);
}

function formatHomeStatsCards(statsData) {
  const locale = activeLocale();
  const baseStats = (currentPageData && currentPageData.statistics) || [];
  const labelById = new Map(baseStats.map((stat) => [stat.id, stat.label]));
  const valueById = new Map(baseStats.map((stat) => [stat.id, stat.value]));

  return [
    {
      id: "restaurants",
      value: formatNumber(statsData.restaurantsCount),
      label: labelById.get("restaurants") || "Local Restaurants",
      icon: "storefront"
    },
    {
      id: "food-items",
      value: formatNumber(statsData.menuItemsCount),
      label: labelById.get("food-items") || "Dishes to Explore",
      icon: "restaurant_menu"
    },
    {
      id: "load-time",
      value: valueById.get("load-time") || "Instant",
      label: labelById.get("load-time") || "Menu Opening",
      icon: "speed"
    }
  ];
}

function renderHomeStatsState() {
  if (homeStatsState.status === "loading") {
    renderStatisticsShimmers(3);
  } else if (homeStatsState.status === "error") {
    renderStatisticsError(homeStatsState.error);
  } else if (homeStatsState.status === "success" && homeStatsState.data) {
    renderStatistics(formatHomeStatsCards(homeStatsState.data));
  }
}

async function loadHomeStats({ forceRefresh = false } = {}) {
  const hasCached = !forceRefresh && window.RestoQRCache && window.RestoQRCache.get("home_stats");
  homeStatsState = { status: "loading", data: null, error: null };
  if (!hasCached) {
    renderStatisticsShimmers(3);
  }

  try {
    const data = await window.RestoQRSupabase.fetchHomeStats({ forceRefresh });
    homeStatsState = { status: "success", data, error: null };
    renderStatistics(formatHomeStatsCards(data));
    if ((window.location.hash || "#top") === "#top") {
      animateList(document.getElementById("statistics-list"));
    }
    return data;
  } catch (error) {
    const ui = uiStrings();
    const { RestoQRFetchError, reportError } = window.RestoQRErrorReporter;
    const normalizedError = error instanceof RestoQRFetchError
      ? error
      : new RestoQRFetchError({
          code: "UNEXPECTED_HOME_STATS_ERROR",
          userMessage: ui.statsLoadErrorGeneric,
          developerMessage: `Unexpected error in loadHomeStats: ${error?.message || String(error)}`,
          cause: error
        });

    reportError(normalizedError, {
      feature: "landing-home-stats",
      language: activeLanguage
    });

    homeStatsState = { status: "error", data: null, error: normalizedError };
    renderStatisticsError(normalizedError);
    return null;
  }
}

function createRestaurantStatusBadge(restaurant) {
  if (!restaurant) {
    return null;
  }
  const isOpenNow = typeof restaurant.isOpenNow === "boolean"
    ? restaurant.isOpenNow
    : (window.RestoQRSupabase && typeof window.RestoQRSupabase.computeIsRestaurantOpenNow === "function"
        ? window.RestoQRSupabase.computeIsRestaurantOpenNow(restaurant.opensAt, restaurant.closesAt)
        : null);
  if (typeof isOpenNow !== "boolean") {
    return null;
  }
  const ui = uiStrings();
  const badge = document.createElement("span");
  badge.className = `restaurant-status-badge restaurant-status-badge-overlay ${isOpenNow ? "is-open" : "is-closed"}`;
  if (restaurant.id) {
    badge.dataset.statusRestaurantId = String(restaurant.id);
  }
  if (restaurant.opensAt) {
    badge.dataset.opensAt = restaurant.opensAt;
  }
  if (restaurant.closesAt) {
    badge.dataset.closesAt = restaurant.closesAt;
  }
  const dot = document.createElement("span");
  dot.className = "restaurant-status-dot";
  dot.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "restaurant-status-label";
  label.textContent = isOpenNow ? (ui.statusOpen || "Open") : (ui.statusClosed || "Closed");
  badge.append(dot, label);
  return badge;
}

function createRestaurantCard(restaurant) {
  if (!Number.isFinite(restaurant.rating) || restaurant.rating < 0 || restaurant.rating > 5) {
    throw new Error(`Invalid rating for restaurant "${restaurant.id}"`);
  }

  const card = document.createElement("a");
  card.className = "restaurant-card";
  card.dataset.restaurantId = restaurant.id;
  setSafeHref(card, `#menu/${encodeURIComponent(restaurant.id)}`);
  card.setAttribute("aria-label", uiStrings().viewRestaurantMenuAria(restaurant.name));
  card.addEventListener("click", () => {
    if (window.RestoQRAnalytics) {
      window.RestoQRAnalytics.trackRestaurantInteraction(restaurant.id, {
        metadata: { source: "home" }
      });
    }
  });

  const media = document.createElement("div");
  media.className = "restaurant-card-media";

  const image = document.createElement("img");
  image.className = "restaurant-image";
  image.src = restaurant.imageUrl;
  image.alt = restaurant.imageAlt;
  image.loading = "lazy";
  media.append(image);
  const statusBadge = createRestaurantStatusBadge(restaurant);
  if (statusBadge) {
    media.append(statusBadge);
  }
  if (typeof createCardFavoriteButton === "function") {
    media.append(createCardFavoriteButton({
      type: "restaurant",
      id: restaurant.id,
      name: restaurant.name,
      payload: {
        id: restaurant.id,
        imageUrl: restaurant.imageUrl,
        name: restaurant.name,
        link: `#menu/${encodeURIComponent(restaurant.id)}`,
        address: restaurant.address || "",
        description: restaurant.description || restaurant.category || "",
        category: restaurant.category || "",
        rating: restaurant.rating
      }
    }));
  }

  const details = document.createElement("div");
  details.className = "restaurant-meta";

  const name = document.createElement("span");
  name.className = "restaurant-name";
  name.dir = "auto";
  name.textContent = restaurant.name;

  const rating = document.createElement("span");
  rating.className = "rating";
  const star = document.createElement("span");
  star.className = "material-symbols-outlined";
  star.setAttribute("aria-hidden", "true");
  star.textContent = "star";
  rating.append(star, document.createTextNode(formatRating(restaurant.rating)));

  details.append(name, rating);
  card.append(media, details);
  return card;
}

function renderRestaurants(restaurantData) {
  const list = document.getElementById("restaurant-list");
  list.removeAttribute("aria-busy");
  const cards = restaurantData.items.map(createRestaurantCard);
  list.replaceChildren(...cards);
  if (typeof scheduleNextRestaurantStatusCheck === "function") {
    scheduleNextRestaurantStatusCheck();
  }
}

function createRestaurantShimmerCard() {
  const card = document.createElement("div");
  card.className = "restaurant-card restaurant-card-shimmer";
  card.setAttribute("aria-hidden", "true");

  const image = document.createElement("div");
  image.className = "restaurant-image shimmer-block";

  const meta = document.createElement("div");
  meta.className = "restaurant-meta";

  const nameBar = document.createElement("span");
  nameBar.className = "shimmer-block shimmer-line shimmer-line-name";

  const ratingBar = document.createElement("span");
  ratingBar.className = "shimmer-block shimmer-line shimmer-line-rating";

  meta.append(nameBar, ratingBar);
  card.append(image, meta);
  return card;
}

function renderRestaurantShimmers(count = 10) {
  const list = document.getElementById("restaurant-list");
  list.setAttribute("aria-busy", "true");
  const shimmers = Array.from({ length: count }, createRestaurantShimmerCard);
  list.replaceChildren(...shimmers);
}

function renderRestaurantsEmpty() {
  const ui = uiStrings();
  const list = document.getElementById("restaurant-list");
  list.removeAttribute("aria-busy");

  const box = document.createElement("div");
  box.className = "restaurants-feedback-card";
  box.setAttribute("role", "status");

  const iconWrap = document.createElement("div");
  iconWrap.className = "restaurants-feedback-icon";
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.append(createCartIcon("storefront"));

  const title = document.createElement("h3");
  title.className = "restaurants-feedback-title";
  title.textContent = ui.restaurantsEmptyTitle;

  const message = document.createElement("p");
  message.className = "restaurants-feedback-message";
  message.textContent = ui.restaurantsEmptyDescription;

  box.append(iconWrap, title, message);
  list.replaceChildren(box);
}

function renderRestaurantsError(error) {
  const ui = uiStrings();
  const list = document.getElementById("restaurant-list");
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
  title.textContent = ui.restaurantsLoadErrorTitle;

  const message = document.createElement("p");
  message.className = "restaurants-feedback-message";
  message.textContent = error?.userMessage || ui.restaurantsLoadErrorGeneric;

  const retryButton = document.createElement("button");
  retryButton.className = "restaurants-feedback-retry";
  retryButton.type = "button";
  retryButton.textContent = ui.retryLabel;
  retryButton.addEventListener("click", () => {
    loadTopRatedRestaurants(10, { forceRefresh: true });
  });

  box.append(iconWrap, title, message, retryButton);
  list.replaceChildren(box);
}

function renderTopRatedRestaurantsState() {
  if (topRatedRestaurantsState.status === "loading") {
    renderRestaurantShimmers(10);
  } else if (topRatedRestaurantsState.status === "error") {
    renderRestaurantsError(topRatedRestaurantsState.error);
  } else if (topRatedRestaurantsState.status === "success") {
    if (topRatedRestaurantsState.items.length === 0) {
      renderRestaurantsEmpty();
    } else {
      renderRestaurants({ items: topRatedRestaurantsState.items });
    }
  }
}

async function loadTopRatedRestaurants(limit = 10, { forceRefresh = false } = {}) {
  const hasCached = !forceRefresh && window.RestoQRCache && window.RestoQRCache.get(`top_restaurants:limit=${limit}`);
  topRatedRestaurantsState = { status: "loading", items: [], error: null };
  if (!hasCached) {
    renderRestaurantShimmers(limit);
  }

  try {
    const items = await window.RestoQRSupabase.fetchTopRatedRestaurants({ limit, forceRefresh });
    topRatedRestaurantsState = { status: "success", items, error: null };
    if (items.length === 0) {
      renderRestaurantsEmpty();
    } else {
      renderRestaurants({ items });
      if ((window.location.hash || "#top") === "#top") {
        animateList(document.getElementById("restaurant-list"));
      }
    }
    return items;
  } catch (error) {
    const ui = uiStrings();
    const { RestoQRFetchError, reportError } = window.RestoQRErrorReporter;
    const normalizedError = error instanceof RestoQRFetchError
      ? error
      : new RestoQRFetchError({
          code: "UNEXPECTED_RESTAURANTS_FETCH_ERROR",
          userMessage: ui.restaurantsLoadErrorGeneric,
          developerMessage: `Unexpected error in loadTopRatedRestaurants: ${error?.message || String(error)}`,
          cause: error
        });

    reportError(normalizedError, {
      feature: "landing-top-restaurants",
      limit,
      language: activeLanguage
    });

    topRatedRestaurantsState = { status: "error", items: [], error: normalizedError };
    renderRestaurantsError(normalizedError);
    return null;
  }
}

function createAboutFeatureCard(feature) {
  const card = document.createElement("article");
  card.className = "about-feature-card";
  card.dataset.featureId = feature.id;

  const icon = document.createElement("span");
  icon.className = "about-feature-icon";
  icon.setAttribute("aria-hidden", "true");
  const iconName = document.createElement("span");
  iconName.className = "material-symbols-outlined";
  iconName.textContent = feature.icon;
  icon.append(iconName);

  const title = document.createElement("h3");
  title.textContent = feature.title;
  const description = document.createElement("p");
  description.textContent = feature.description;
  card.append(icon, title, description);
  return card;
}

function createContactCard(contact) {
  const card = document.createElement("a");
  card.className = "contact-card";
  card.dataset.contactId = contact.id;
  card.setAttribute("aria-label", `${contact.actionLabel}: ${contact.value}`);
  setSafeHref(card, contact.href);
  if (contact.external) {
    card.target = "_blank";
    card.rel = "noopener noreferrer";
  }

  const icon = document.createElement("span");
  icon.className = "contact-icon";
  icon.setAttribute("aria-hidden", "true");
  const iconName = document.createElement("span");
  iconName.className = "material-symbols-outlined";
  iconName.textContent = contact.icon;
  icon.append(iconName);

  const copy = document.createElement("div");
  copy.className = "contact-card-copy";
  const title = document.createElement("h3");
  title.textContent = contact.title;
  const value = document.createElement("p");
  value.className = "contact-value";
  value.textContent = contact.value;
  copy.append(title, value);

  const action = document.createElement("span");
  action.className = "contact-action";
  const actionLabel = document.createElement("span");
  actionLabel.className = "contact-action-label";
  actionLabel.textContent = contact.actionLabel;
  const arrow = document.createElement("span");
  arrow.className = "material-symbols-outlined";
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "arrow_outward";
  action.append(actionLabel, arrow);

  card.append(icon, copy, action);
  return card;
}

function renderAboutPage(aboutData) {
  const eyebrowLabel = document.getElementById("about-eyebrow-label");
  if (eyebrowLabel && aboutData.eyebrow) {
    eyebrowLabel.textContent = aboutData.eyebrow;
  }
  document.getElementById("about-title").textContent = aboutData.title;
  document.getElementById("about-description").textContent = aboutData.description;
  document.getElementById("about-action-label").textContent = aboutData.actionLabel;
  setSafeHref(document.getElementById("about-action"), aboutData.actionHref);

  const image = document.getElementById("about-image");
  image.src = window.RestoQRSupabase && typeof window.RestoQRSupabase.optimizeImageUrl === "function"
    ? window.RestoQRSupabase.optimizeImageUrl(aboutData.imageUrl, { width: 1200, height: 675, fit: "cover", quality: 84 })
    : aboutData.imageUrl;
  image.alt = aboutData.imageAlt;

  document.getElementById("about-features-title").textContent = aboutData.featureSection.title;
  document.getElementById("about-features-description").textContent = aboutData.featureSection.description;
  document.getElementById("about-feature-list").replaceChildren(
    ...aboutData.featureSection.items.map(createAboutFeatureCard)
  );

  const langSection = aboutData.languagesSection;
  if (langSection) {
    const langTitle = document.getElementById("about-languages-title");
    const langDesc = document.getElementById("about-languages-description");
    const devicePills = document.getElementById("about-device-pills");
    const languagePills = document.getElementById("about-language-pills");

    if (langTitle) {
      langTitle.textContent = langSection.title;
    }
    if (langDesc) {
      langDesc.textContent = langSection.description;
    }
    if (devicePills && Array.isArray(langSection.devices)) {
      devicePills.replaceChildren(
        ...langSection.devices.map((label) => {
          const pill = document.createElement("span");
          pill.className = "about-device-pill";
          pill.textContent = label;
          return pill;
        })
      );
    }
    if (languagePills && window.RestoQRI18n && Array.isArray(window.RestoQRI18n.SUPPORTED_LANGUAGES)) {
      languagePills.replaceChildren(
        ...window.RestoQRI18n.SUPPORTED_LANGUAGES.map((code) => {
          const lang = window.RestoQRI18n.getLanguageMeta(code);
          const pill = document.createElement("span");
          pill.className = "about-language-pill";
          pill.textContent = `${lang.shortLabel} • ${lang.nativeName}`;
          return pill;
        })
      );
    }
  }

  document.getElementById("about-contact-title").textContent = aboutData.contactSection.title;
  document.getElementById("about-contact-description").textContent = aboutData.contactSection.description;
  document.getElementById("about-contact-list").replaceChildren(
    ...aboutData.contactSection.items.map(createContactCard)
  );
}

