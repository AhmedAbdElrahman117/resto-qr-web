const DIRECTORY_PAGE_SIZE = 20;
const DIRECTORY_SEARCH_DEBOUNCE_MS = 600;
let currentSort = "name";
let currentOrder = "asc";
let directoryRequestSeq = 0;
let directoryAbortController = null;
let directorySearchTimer = null;

function createDirectoryRestaurantCard(restaurant) {
  const card = document.createElement("a");
  card.className = "restaurant-card directory-card";
  card.dataset.restaurantId = restaurant.id;
  setSafeHref(card, `#menu/${encodeURIComponent(restaurant.id)}`);
  card.setAttribute("aria-label", uiStrings().viewRestaurantMenuAria(restaurant.name));

  const media = document.createElement("div");
  media.className = "restaurant-card-media";

  const image = document.createElement("img");
  image.className = "restaurant-image";
  image.src = restaurant.imageUrl;
  image.alt = restaurant.imageAlt;
  image.loading = "lazy";
  media.append(image);
  if (typeof createRestaurantStatusBadge === "function") {
    const statusBadge = createRestaurantStatusBadge(restaurant);
    if (statusBadge) {
      media.append(statusBadge);
    }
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
  details.className = "directory-card-content";

  const copy = document.createElement("div");
  copy.className = "directory-restaurant-copy";
  const name = document.createElement("h2");
  name.className = "directory-restaurant-name";
  name.dir = "auto";
  name.textContent = restaurant.name;
  const category = document.createElement("p");
  category.className = "directory-restaurant-category";
  category.dir = "auto";
  category.textContent = restaurant.category;
  copy.append(name, category);

  const rating = document.createElement("span");
  rating.className = "directory-rating";
  const star = document.createElement("span");
  star.className = "material-symbols-outlined";
  star.setAttribute("aria-hidden", "true");
  star.textContent = "star";
  rating.append(star, document.createTextNode(formatRating(restaurant.rating)));

  details.append(copy, rating);
  card.append(media, details);
  return card;
}

function createDirectoryShimmerCard() {
  const card = document.createElement("div");
  card.className = "restaurant-card directory-card directory-card-shimmer";
  card.setAttribute("aria-hidden", "true");

  const image = document.createElement("div");
  image.className = "restaurant-image shimmer-block";

  const details = document.createElement("div");
  details.className = "directory-card-content";

  const copy = document.createElement("div");
  copy.className = "directory-restaurant-copy directory-shimmer-copy";
  const nameBar = document.createElement("span");
  nameBar.className = "shimmer-block shimmer-line shimmer-line-dir-name";
  const catBar = document.createElement("span");
  catBar.className = "shimmer-block shimmer-line shimmer-line-dir-cat";
  copy.append(nameBar, catBar);

  const ratingBar = document.createElement("span");
  ratingBar.className = "shimmer-block shimmer-line shimmer-line-rating";

  details.append(copy, ratingBar);
  card.append(image, details);
  return card;
}

function renderDirectoryShimmers(count = 8) {
  const grid = document.getElementById("directory-restaurant-list");
  grid.hidden = false;
  grid.setAttribute("aria-busy", "true");
  grid.replaceChildren(...Array.from({ length: count }, createDirectoryShimmerCard));

  document.getElementById("directory-empty-state").hidden = true;
  document.getElementById("directory-result-count").hidden = true;
  document.getElementById("directory-pagination").hidden = true;
}

function renderDirectoryError(error) {
  const ui = uiStrings();
  const grid = document.getElementById("directory-restaurant-list");
  grid.hidden = false;
  grid.removeAttribute("aria-busy");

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
    loadDirectoryRestaurants({ page: directoryState.page, forceRefresh: true });
  });

  box.append(iconWrap, title, message, retryButton);
  grid.replaceChildren(box);

  document.getElementById("directory-empty-state").hidden = true;
  document.getElementById("directory-result-count").hidden = true;
  document.getElementById("directory-pagination").hidden = true;
}

function buildPaginationSequence(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) {
    pages.push("ellipsis");
  }
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalPages - 1) {
    pages.push("ellipsis");
  }
  pages.push(totalPages);
  return pages;
}

function renderDirectoryPagination(page, totalPages) {
  const nav = document.getElementById("directory-pagination");
  const ui = uiStrings();
  nav.setAttribute("aria-label", ui.paginationAriaLabel);

  if (totalPages <= 1) {
    nav.hidden = true;
    nav.replaceChildren();
    return;
  }

  nav.hidden = false;

  const prevBtn = document.createElement("button");
  prevBtn.className = "directory-pagination-btn directory-pagination-prev";
  prevBtn.type = "button";
  prevBtn.dataset.directoryPage = String(page - 1);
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
    pageBtn.dataset.directoryPage = String(entry);
    pageBtn.textContent = formatNumber(entry);
    if (entry === page) {
      pageBtn.setAttribute("aria-current", "page");
    }
    pagesWrap.append(pageBtn);
  });

  const nextBtn = document.createElement("button");
  nextBtn.className = "directory-pagination-btn directory-pagination-next";
  nextBtn.type = "button";
  nextBtn.dataset.directoryPage = String(page + 1);
  nextBtn.disabled = page >= totalPages;
  nextBtn.setAttribute("aria-label", ui.nextPage);
  nextBtn.append(document.createTextNode(ui.nextPage), createCartIcon("chevron_right"));

  const statusText = document.createElement("span");
  statusText.className = "directory-pagination-info";
  statusText.textContent = ui.pageOfPages(formatNumber(page), formatNumber(totalPages));

  nav.replaceChildren(prevBtn, pagesWrap, nextBtn, statusText);
}

const DIRECTORY_SORT_ICONS = {
  name: "sort_by_alpha",
  rating: "star",
  recent: "schedule"
};

function renderSortOptions(options) {
  const buttons = options.map((option) => {
    const button = document.createElement("button");
    button.className = "sort-option";
    button.type = "button";
    button.dataset.sortId = option.id;
    button.setAttribute("aria-pressed", String(option.id === currentSort));
    const iconName = DIRECTORY_SORT_ICONS[option.id];
    if (iconName) {
      const icon = document.createElement("span");
      icon.className = "material-symbols-outlined sort-option-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.hidden = option.id !== currentSort;
      icon.textContent = iconName;
      button.append(icon);
    }
    button.append(document.createTextNode(option.label));
    return button;
  });
  document.getElementById("restaurant-sort-options").replaceChildren(...buttons);
}

function renderDirectoryState() {
  if (directoryState.status === "loading") {
    renderDirectoryShimmers(8);
    return;
  }
  if (directoryState.status === "error") {
    renderDirectoryError(directoryState.error);
    return;
  }
  if (directoryState.status !== "success") {
    return;
  }

  const hasResults = directoryState.items.length > 0;
  const grid = document.getElementById("directory-restaurant-list");
  grid.removeAttribute("aria-busy");
  grid.hidden = !hasResults;
  grid.replaceChildren(...directoryState.items.map(createDirectoryRestaurantCard));
  if (typeof scheduleNextRestaurantStatusCheck === "function") {
    scheduleNextRestaurantStatusCheck();
  }

  const emptyState = document.getElementById("directory-empty-state");
  emptyState.hidden = hasResults;

  const resultCount = document.getElementById("directory-result-count");
  resultCount.hidden = !hasResults;
  resultCount.textContent = uiStrings().restaurantCount(directoryState.totalCount);

  renderDirectoryPagination(directoryState.page, directoryState.totalPages);
}

async function loadDirectoryRestaurants({
  page = directoryState.page || 1,
  sort = currentSort,
  order = currentOrder,
  search = document.getElementById("restaurant-search")?.value ?? "",
  forceRefresh = false
} = {}) {
  const requestSeq = ++directoryRequestSeq;
  if (directoryAbortController) {
    directoryAbortController.abort();
  }
  directoryAbortController = typeof AbortController === "function" ? new AbortController() : null;

  const dir = order === "desc" ? "desc" : "asc";
  const trimmedSearch = typeof search === "string" ? search.trim() : "";
  const isNewQuery =
    forceRefresh ||
    !directoryState.snapshotAt ||
    page === 1 ||
    sort !== directoryState.sort ||
    dir !== directoryState.order ||
    trimmedSearch !== directoryState.search;
  const snapshotAt = isNewQuery ? new Date().toISOString() : directoryState.snapshotAt;

  const cacheKey = `restaurants_page_v2:p=${Math.max(1, Math.floor(Number(page) || 1))}:s=${DIRECTORY_PAGE_SIZE}:sort=${sort}:dir=${dir}:q=${trimmedSearch.toLowerCase()}`;
  const hasCached = !forceRefresh && window.RestoQRCache && window.RestoQRCache.get(cacheKey);

  directoryState = {
    ...directoryState,
    status: "loading",
    page,
    pageSize: DIRECTORY_PAGE_SIZE,
    sort,
    order: dir,
    search: trimmedSearch,
    snapshotAt,
    error: null
  };
  if (!hasCached) {
    renderDirectoryShimmers(8);
  }

  try {
    const result = await window.RestoQRSupabase.fetchRestaurantsPage({
      page,
      pageSize: DIRECTORY_PAGE_SIZE,
      sort,
      order: dir,
      search: trimmedSearch,
      snapshotAt,
      signal: directoryAbortController ? directoryAbortController.signal : null,
      forceRefresh
    });

    if (requestSeq !== directoryRequestSeq) {
      return null;
    }

    const dedupedItems = window.RestoQRSupabase.dedupeById(result.items);
    directoryRestaurants = dedupedItems;
    directoryState = {
      status: "success",
      items: dedupedItems,
      totalCount: result.totalCount,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
      sort,
      order: dir,
      search: trimmedSearch,
      snapshotAt,
      error: null
    };
    renderDirectoryState();
    if (window.location.hash === "#restaurants" && result.items.length > 0) {
      animateList(document.getElementById("directory-restaurant-list"));
    }
    return result;
  } catch (error) {
    if (requestSeq !== directoryRequestSeq || error?.isCancelled) {
      return null;
    }

    const ui = uiStrings();
    const { RestoQRFetchError, reportError } = window.RestoQRErrorReporter;
    const normalizedError = error instanceof RestoQRFetchError
      ? error
      : new RestoQRFetchError({
          code: "UNEXPECTED_DIRECTORY_FETCH_ERROR",
          userMessage: ui.restaurantsLoadErrorGeneric,
          developerMessage: `Unexpected error in loadDirectoryRestaurants: ${error?.message || String(error)}`,
          cause: error
        });

    reportError(normalizedError, {
      feature: "directory-restaurants",
      page,
      pageSize: DIRECTORY_PAGE_SIZE,
      sort,
      order: dir,
      search: trimmedSearch,
      language: activeLanguage
    });

    directoryState = {
      ...directoryState,
      status: "error",
      items: [],
      error: normalizedError
    };
    renderDirectoryError(normalizedError);
    return null;
  }
}

function updateDirectorySort(sortId) {
  currentSort = sortId;
  document.querySelectorAll("#restaurant-sort-options .sort-option").forEach((button) => {
    const isSelected = button.dataset.sortId === currentSort;
    button.setAttribute("aria-pressed", String(isSelected));
    const icon = button.querySelector(".sort-option-icon");
    if (icon) {
      icon.hidden = !isSelected;
    }
  });
}

function updateDirectoryOrderButton() {
  const button = document.getElementById("directory-sort-order");
  if (!button) {
    return;
  }
  const ui = uiStrings();
  const isDesc = currentOrder === "desc";
  const labelText = isDesc ? ui.sortOrderDesc : ui.sortOrderAsc;
  button.dataset.sortOrder = currentOrder;
  const icon = button.querySelector(".material-symbols-outlined");
  if (icon) {
    icon.textContent = isDesc ? "arrow_downward" : "arrow_upward";
  }
  const label = document.getElementById("directory-sort-order-label");
  if (label) {
    label.textContent = labelText;
  }
  button.setAttribute("aria-label", ui.sortOrderToggleAria(labelText));
}

function bindDirectoryControls() {
  updateDirectoryOrderButton();

  document.getElementById("directory-restaurant-list").addEventListener("click", (event) => {
    const card = event.target.closest("a.directory-card[data-restaurant-id]");
    if (card && window.RestoQRAnalytics) {
      window.RestoQRAnalytics.trackRestaurantInteraction(card.dataset.restaurantId, {
        metadata: { source: "directory" }
      });
    }
  });

  document.getElementById("restaurant-search").addEventListener("input", () => {
    window.clearTimeout(directorySearchTimer);
    directorySearchTimer = window.setTimeout(() => {
      loadDirectoryRestaurants({ page: 1 });
    }, DIRECTORY_SEARCH_DEBOUNCE_MS);
  });

  document.getElementById("restaurant-sort-options").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-sort-id]");
    if (!button) {
      return;
    }
    updateDirectorySort(button.dataset.sortId);
    loadDirectoryRestaurants({ page: 1, sort: button.dataset.sortId });
  });

  document.getElementById("directory-sort-order").addEventListener("click", () => {
    currentOrder = currentOrder === "asc" ? "desc" : "asc";
    updateDirectoryOrderButton();
    loadDirectoryRestaurants({ page: 1, order: currentOrder });
  });

  document.getElementById("clear-restaurant-search").addEventListener("click", () => {
    window.clearTimeout(directorySearchTimer);
    const searchInput = document.getElementById("restaurant-search");
    searchInput.value = "";
    currentOrder = "asc";
    updateDirectorySort("name");
    updateDirectoryOrderButton();
    loadDirectoryRestaurants({ page: 1, sort: "name", order: "asc", search: "" });
    searchInput.focus();
  });

  document.getElementById("directory-pagination").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-directory-page]");
    if (!button || button.disabled) {
      return;
    }
    const targetPage = Number(button.dataset.directoryPage);
    if (!Number.isInteger(targetPage) || targetPage < 1 || targetPage > directoryState.totalPages || targetPage === directoryState.page) {
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    loadDirectoryRestaurants({ page: targetPage });
  });
}
