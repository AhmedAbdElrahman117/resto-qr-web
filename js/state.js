function setSafeHref(link, href) {
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(href);
  const isLocalPath = href.startsWith("/") && !href.startsWith("//");
  if (href.startsWith("#") || isLocalPath || !hasScheme) {
    link.setAttribute("href", href);
    return;
  }

  const protocol = new URL(href, window.location.href).protocol;
  if (!["https:", "http:", "mailto:", "tel:"].includes(protocol)) {
    throw new Error(`Unsupported link protocol: ${protocol}`);
  }
  link.setAttribute("href", href);
}

let basePageData = null;
let currentPageData = null;
let cartPageData = null;
let cartItems = [];
let directoryRestaurants = [];
let activeMenuData = null;
let activeBannerIndex = 0;
let activeBannerAnimations = [];
let isBannerTransitioning = false;
let bannerPointerStartX = null;
let activeFoodItem = null;
let foodDetailQuantity = 1;
let activeMenuCategory = "all";
let activeMenuView = "grid";
let offersOnly = false;
let pendingRemoveCartItemId = null;
let loadingAnimation = null;
let controlsBound = false;
let activeLanguage = window.RestoQRI18n.detectInitialLanguage();
let topRatedRestaurantsState = { status: "idle", items: [], error: null };
let homeStatsState = { status: "idle", data: null, error: null };
let directoryState = {
  status: "idle",
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  sort: "name",
  order: "asc",
  search: "",
  snapshotAt: null,
  error: null
};
let menuItemsState = {
  status: "idle",
  restaurantId: null,
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  category: "all",
  offersOnly: false,
  sort: "name",
  order: "asc",
  search: "",
  snapshotAt: null,
  error: null
};
let menuCommentsState = {
  status: "idle",
  restaurantId: null,
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  snapshotAt: null,
  error: null
};
let lastRouteHash = "";
let menuViewSnapshot = {
  restaurantId: null,
  category: "all",
  offersOnly: false,
  view: "grid",
  page: 1,
  bannerIndex: 0,
  scrollY: 0,
  shouldRestore: false
};

function uiStrings() {
  return window.RestoQRI18n.getUI(activeLanguage);
}

function activeLocale() {
  return window.RestoQRI18n.getLanguageMeta(activeLanguage).locale;
}

function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: (cartPageData && cartPageData.currency) || "USD"
  }).format(value);
}

function formatNumber(value, options = {}) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return String(value ?? "");
  }
  return new Intl.NumberFormat(activeLocale(), options).format(num);
}

function formatRating(value) {
  return formatNumber(value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
}

function createCartIcon(name) {
  const icon = document.createElement("span");
  icon.className = "material-symbols-outlined";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = name;
  return icon;
}

