function updatePageRoute(options = {}) {
  const { preserveViewState = false } = options;
  const currentHash = window.location.hash;
  const isDirectory = currentHash === "#restaurants";
  const isMenu = currentHash.startsWith("#menu/");
  const menuId = isMenu ? currentHash.slice("#menu/".length) : "";
  const isDish = currentHash.startsWith("#dish/");
  const [dishRestaurantId, dishItemId] = isDish
    ? currentHash.slice("#dish/".length).split("/")
    : ["", ""];
  const isAbout = currentHash === "#about";
  const isCart = currentHash === "#cart";
  const isFavorites = currentHash === "#favorites";
  const isProfile = currentHash === "#profile";
  const isLogin = currentHash === "#login";
  const isSignup = currentHash === "#signup";
  const isForgotPassword = currentHash === "#forgot-password";
  const isVerifyCode = currentHash === "#verify-code";
  const isResetPassword = currentHash === "#reset-password" || currentHash === "#change-password";
  const isPasswordChanged = currentHash === "#password-changed";
  const isAccountCreated = currentHash === "#account-created";
  const isCompleteProfile = currentHash === "#complete-profile";

  // Guardrail: prevent bypassing Complete Profile while a Supabase Auth session lacks a public.users row
  if (typeof hasPendingProfileCompletion === "function" && hasPendingProfileCompletion() && !isCompleteProfile) {
    window.location.hash = "#complete-profile";
    return;
  }

  // Guardrail: redirect guests / logged-out visitors away from #profile to #login
  if (isProfile && typeof getAuthUser === "function") {
    const profileUser = getAuthUser();
    if (!profileUser || profileUser.isGuest) {
      if (typeof saveAuthReturnRoute === "function") {
        saveAuthReturnRoute("#profile");
      }
      window.location.hash = "#login";
      return;
    }
  }

  const isAuth = isLogin || isSignup || isForgotPassword || isVerifyCode || isResetPassword || isPasswordChanged || isAccountCreated || isCompleteProfile;
  const isHome = !isDirectory && !isMenu && !isDish && !isAbout && !isCart && !isFavorites && !isProfile && !isAuth;

  // Reset restaurant custom menu theme whenever navigating outside menu/dish routes
  if (!isMenu && !isDish && typeof clearMenuTheme === "function") {
    clearMenuTheme();
  }

  // Persist current restaurant's UI & scroll position before navigating away from any menu page
  if (lastRouteHash.startsWith("#menu/") && lastRouteHash !== currentHash && typeof persistCurrentRestaurantUiState === "function") {
    persistCurrentRestaurantUiState();
  }

  // Remember the last non-auth route when entering any auth screen so Login can return there
  if (isAuth && typeof saveAuthReturnRoute === "function" && typeof isAuthRouteHash === "function" && !isAuthRouteHash(lastRouteHash)) {
    saveAuthReturnRoute(lastRouteHash || "#top");
  }

  // Capture menu state & scroll position before navigating from menu -> dish detail
  if (lastRouteHash.startsWith("#menu/") && isDish) {
    const prevMenuId = lastRouteHash.slice("#menu/".length);
    if (prevMenuId === dishRestaurantId) {
      menuViewSnapshot = {
        restaurantId: prevMenuId,
        category: activeMenuCategory,
        offersOnly,
        view: activeMenuView,
        sort: currentMenuSort,
        order: currentMenuOrder,
        search: document.getElementById("menu-item-search")?.value ?? "",
        page: menuItemsState.restaurantId === prevMenuId ? (menuItemsState.page || 1) : 1,
        bannerIndex: activeBannerIndex,
        scrollY: window.scrollY || document.documentElement.scrollTop || 0,
        shouldRestore: true
      };
    }
  }

  let restoringMenuScroll = false;

  document.getElementById("top").hidden = !isHome;
  document.getElementById("restaurants-page").hidden = !isDirectory;
  document.getElementById("menu-page").hidden = !isMenu;
  document.getElementById("food-detail-page").hidden = !isDish;
  document.getElementById("about-page").hidden = !isAbout;
  document.getElementById("cart-page").hidden = !isCart;
  const favPageEl = document.getElementById("favorites-page");
  if (favPageEl) {
    favPageEl.hidden = !isFavorites;
  }
  const profilePageEl = document.getElementById("profile-page");
  if (profilePageEl) {
    profilePageEl.hidden = !isProfile;
  }
  document.getElementById("login-page").hidden = !isLogin;
  document.getElementById("signup-page").hidden = !isSignup;
  document.getElementById("forgot-password-page").hidden = !isForgotPassword;
  document.getElementById("verify-code-page").hidden = !isVerifyCode;
  document.getElementById("reset-password-page").hidden = !isResetPassword;
  document.getElementById("password-changed-page").hidden = !isPasswordChanged;
  document.getElementById("account-created-page").hidden = !isAccountCreated;
  document.getElementById("complete-profile-page").hidden = !isCompleteProfile;
  document.body.classList.toggle("cart-route", isCart);
  document.body.classList.toggle("favorites-route", isFavorites);
  document.body.classList.toggle("profile-route", isProfile);
  document.body.classList.toggle("auth-route", isAuth);

  const headerFavBtn = document.getElementById("header-favorites-btn");
  if (headerFavBtn) {
    headerFavBtn.classList.toggle("is-active", isFavorites);
    if (isFavorites) {
      headerFavBtn.setAttribute("aria-current", "page");
    } else {
      headerFavBtn.removeAttribute("aria-current");
    }
  }

  if (isAuth && typeof clearAllAuthFeedback === "function") {
    clearAllAuthFeedback();
  }

  const activeLinkId = isCart || isFavorites || isProfile || isAuth
    ? null : isDirectory || isMenu || isDish ? "restaurants" : isAbout ? "about" : "home";
  document.querySelectorAll("#desktop-navigation a, #mobile-navigation a, #footer-navigation a")
    .forEach((link) => {
      if (activeLinkId && (link.getAttribute("href") === `#${activeLinkId}` ||
          (activeLinkId === "home" && link.getAttribute("href") === "#top"))) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  updateNavActiveIndicators({ instant: preserveViewState });

  if (currentPageData) {
    if (isAbout) {
      document.title = currentPageData.about.pageTitle;
      document.getElementById("page-description").content =
        currentPageData.about.pageDescription;
    } else if (isCart) {
      document.title = currentPageData.cart.pageTitle;
      document.getElementById("page-description").content =
        currentPageData.cart.pageDescription;
    } else if (isFavorites) {
      const ui = uiStrings();
      document.title = `${ui.favoritesTitle || "Your Favorites"} — ${currentPageData.brand.name}`;
      document.getElementById("page-description").content =
        ui.favoritesDescription || "Quickly revisit saved restaurants and dishes, add them to your cart, or update your list.";
      if (typeof renderFavoritesPage === "function") {
        renderFavoritesPage();
      }
    } else if (isProfile) {
      const aStrings = typeof authStrings === "function" ? authStrings() : null;
      document.title = `${(aStrings && aStrings.profileTitle) || "Account Info"} — ${currentPageData.brand.name}`;
      document.getElementById("page-description").content =
        (aStrings && aStrings.profileSubtitle) || "View your account details, check your sign-in method, and update your username or phone number.";
      if (typeof renderProfilePage === "function") {
        renderProfilePage();
      }
    } else if (isMenu) {
      const menuData = currentPageData.menus.find((menu) => menu.restaurantId === menuId);
      const restaurant = currentPageData.restaurants.items.find((item) => item.id === menuId);
      document.title = menuData
        ? menuData.pageTitle
        : `${restaurant ? restaurant.name : "Restaurant"} Menu — RestoQR`;
      document.getElementById("page-description").content = menuData
        ? menuData.pageDescription
        : "Browse restaurant details and available menu items on RestoQR.";

      const shouldRestore = !preserveViewState &&
        menuViewSnapshot.shouldRestore &&
        menuViewSnapshot.restaurantId === menuId;

      if (shouldRestore) {
        activeMenuCategory = menuViewSnapshot.category;
        offersOnly = menuViewSnapshot.offersOnly;
        activeMenuView = window.RestoQRLayoutPrefs ? window.RestoQRLayoutPrefs.get() : menuViewSnapshot.view;
        activeBannerIndex = menuViewSnapshot.bannerIndex;
        if (menuViewSnapshot.sort) {
          currentMenuSort = menuViewSnapshot.sort;
        }
        if (menuViewSnapshot.order) {
          currentMenuOrder = menuViewSnapshot.order;
        }
        const menuSearchEl = document.getElementById("menu-item-search");
        if (menuSearchEl && typeof menuViewSnapshot.search === "string") {
          menuSearchEl.value = menuViewSnapshot.search;
        }
        const savedPage = menuViewSnapshot.page;
        const savedScrollY = menuViewSnapshot.scrollY;
        menuViewSnapshot.shouldRestore = false;
        restoringMenuScroll = true;
        renderMenuPage(menuId, {
          preserveState: true,
          targetPage: savedPage,
          restoreScrollY: savedScrollY
        });
      } else {
        if (!preserveViewState) {
          menuViewSnapshot.shouldRestore = false;
        }
        const cachedForMenu = window.RestoQRRestaurantCache && window.RestoQRRestaurantCache.getRestaurant(menuId);
        if (cachedForMenu && cachedForMenu.ui && cachedForMenu.ui.scrollY > 0) {
          restoringMenuScroll = true;
        }
        renderMenuPage(menuId, { preserveState: preserveViewState });
      }
    } else if (isDirectory) {
      document.title = `${currentPageData.directory.title} — ${currentPageData.brand.name}`;
      document.getElementById("page-description").content = currentPageData.directory.description;
      if (directoryState.status === "idle") {
        loadDirectoryRestaurants({ page: 1 });
      }
    } else if (isDish) {
      renderFoodDetailPage(dishRestaurantId, dishItemId, { preserveQuantity: preserveViewState });
    } else if (isLogin) {
      document.title = typeof authStrings === "function" ? authStrings().loginPageTitle : `Sign In — ${currentPageData.brand.name}`;
    } else if (isSignup) {
      document.title = typeof authStrings === "function" ? authStrings().signupPageTitle : `Sign Up — ${currentPageData.brand.name}`;
    } else if (isForgotPassword) {
      document.title = typeof authStrings === "function" ? authStrings().forgotPageTitle : `Forgot Password — ${currentPageData.brand.name}`;
    } else if (isVerifyCode) {
      document.title = typeof authStrings === "function" ? authStrings().verifyPageTitle : `Verify Code — ${currentPageData.brand.name}`;
    } else if (isResetPassword) {
      document.title = typeof authStrings === "function" ? authStrings().resetPageTitle : `Reset Password — ${currentPageData.brand.name}`;
    } else if (isPasswordChanged) {
      document.title = typeof authStrings === "function" ? authStrings().changedPageTitle : `Password Changed — ${currentPageData.brand.name}`;
    } else if (isAccountCreated) {
      document.title = typeof authStrings === "function" ? authStrings().accountCreatedPageTitle : `Account Created — ${currentPageData.brand.name}`;
    } else if (isCompleteProfile) {
      document.title = typeof authStrings === "function" ? authStrings().completeProfilePageTitle : `Complete Profile — ${currentPageData.brand.name}`;
    } else {
      document.title = currentPageData.pageTitle;
      document.getElementById("page-description").content = currentPageData.pageDescription;
    }
  }

  if (!preserveViewState && !restoringMenuScroll &&
      (isDirectory || isMenu || isDish || isAbout || isCart || isFavorites || isProfile || isAuth || currentHash === "#top")) {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }

  const page = document.getElementById(
    isDirectory ? "restaurants-page" :
      isMenu ? "menu-page" :
        isDish ? "food-detail-page" :
          isAbout ? "about-page" :
            isCart ? "cart-page" :
              isFavorites ? "favorites-page" :
                isProfile ? "profile-page" :
                  isLogin ? "login-page" :
                isSignup ? "signup-page" :
                  isForgotPassword ? "forgot-password-page" :
                    isVerifyCode ? "verify-code-page" :
                      isResetPassword ? "reset-password-page" :
                        isPasswordChanged ? "password-changed-page" :
                          isAccountCreated ? "account-created-page" :
                            isCompleteProfile ? "complete-profile-page" : "top"
  );
  if (!preserveViewState && !restoringMenuScroll) {
    animateRoute(page);
  }
  lastRouteHash = currentHash;
}

function renderLandingPage(pageData) {
  if (!pageData || pageData.schemaVersion !== 2) {
    throw new Error("Unsupported landing-page data schema.");
  }
  if (!Array.isArray(pageData.navigation.links) || !Array.isArray(pageData.statistics) ||
      !Array.isArray(pageData.restaurants.items) || !Array.isArray(pageData.directory.restaurantIds) ||
      !Array.isArray(pageData.directory.sortOptions) ||
      !Array.isArray(pageData.menus) ||
      !pageData.cart || !Array.isArray(pageData.cart.items) ||
      !Array.isArray(pageData.about.featureSection.items) ||
      !Array.isArray(pageData.about.contactSection.items)) {
    throw new Error("Landing-page data is missing a required list.");
  }
  const restaurantIds = new Set();
  pageData.restaurants.items.forEach((restaurant) => {
    if (!restaurant || typeof restaurant.id !== "string" || !restaurant.id.trim() ||
        restaurantIds.has(restaurant.id)) {
      throw new Error(`Invalid or duplicate restaurant ID: "${restaurant && restaurant.id}"`);
    }
    restaurantIds.add(restaurant.id);
  });
  const menuRestaurantIds = new Set();
  pageData.menus.forEach((menu) => {
    if (!menu || typeof menu.restaurantId !== "string" ||
        !restaurantIds.has(menu.restaurantId) ||
        menuRestaurantIds.has(menu.restaurantId) ||
        !menu.restaurant || typeof menu.restaurant.name !== "string" ||
        typeof menu.restaurant.cuisine !== "string" ||
        !Number.isFinite(menu.restaurant.rating) ||
        menu.restaurant.rating < 0 || menu.restaurant.rating > 5 ||
        !Number.isInteger(menu.restaurant.ratingCount) || menu.restaurant.ratingCount < 0 ||
        typeof menu.restaurant.phone !== "string" ||
        typeof menu.restaurant.phoneHref !== "string" ||
        typeof menu.restaurant.address !== "string" ||
        typeof menu.restaurant.shortAddress !== "string" ||
        typeof menu.restaurant.directionsUrl !== "string" ||
        typeof menu.restaurant.imageUrl !== "string" ||
        !menu.restaurant.imageUrl.trim() ||
        typeof menu.restaurant.imageAlt !== "string" ||
        !menu.restaurant.imageAlt.trim() ||
        typeof menu.restaurant.logoUrl !== "string" ||
        !menu.restaurant.logoUrl.trim() ||
        typeof menu.restaurant.logoAlt !== "string" ||
        !menu.restaurant.logoAlt.trim() ||
        typeof menu.restaurant.isOpen !== "boolean" ||
        !Array.isArray(menu.banners) ||
        !Array.isArray(menu.categories) || !Array.isArray(menu.items)) {
      throw new Error("Restaurant menu data is missing a restaurant or required list.");
    }
    menuRestaurantIds.add(menu.restaurantId);
    const bannerIds = new Set();
    menu.banners.forEach((banner) => {
      if (!banner || typeof banner.id !== "string" || !banner.id.trim() ||
          bannerIds.has(banner.id) || typeof banner.imageUrl !== "string" ||
          !banner.imageUrl.trim() || typeof banner.imageAlt !== "string" ||
          !banner.imageAlt.trim()) {
        throw new Error(`Invalid or duplicate restaurant banner in "${menu.restaurantId}".`);
      }
      bannerIds.add(banner.id);
    });
    const categoryIds = new Set();
    menu.categories.forEach((category) => {
      if (!category || typeof category.id !== "string" || !category.id.trim() ||
          typeof category.label !== "string" || !category.label.trim() ||
          categoryIds.has(category.id)) {
        throw new Error(`Invalid or duplicate menu category in restaurant "${menu.restaurantId}".`);
      }
      categoryIds.add(category.id);
    });
    const menuItemIds = new Set();
    menu.items.forEach((item) => {
      if (!item || typeof item.id !== "string" || typeof item.name !== "string" ||
          !item.id.trim() || menuItemIds.has(item.id) ||
          typeof item.description !== "string" || typeof item.category !== "string" ||
          !categoryIds.has(item.category) || typeof item.imageUrl !== "string" ||
          typeof item.imageAlt !== "string" || typeof item.isOffer !== "boolean" ||
          !Number.isFinite(item.price) || item.price < 0) {
        throw new Error(`Invalid menu item in restaurant menu "${menu.restaurantId}".`);
      }
      menuItemIds.add(item.id);
      if (item.details && (
          typeof item.details.categoryLabel !== "string" || !item.details.categoryLabel.trim() ||
          !item.details.prepTimeMinutes ||
          !Number.isInteger(item.details.prepTimeMinutes.min) ||
          !Number.isInteger(item.details.prepTimeMinutes.max) ||
          item.details.prepTimeMinutes.min < 0 ||
          item.details.prepTimeMinutes.max < item.details.prepTimeMinutes.min ||
          !Number.isFinite(item.details.calories) || item.details.calories < 0 ||
          !Array.isArray(item.details.ingredients) ||
            item.details.ingredients.some((ingredient, index, ingredients) =>
              !ingredient || typeof ingredient.id !== "string" || !ingredient.id.trim() ||
              typeof ingredient.name !== "string" || !ingredient.name.trim() ||
              ingredients.findIndex((candidate) => candidate && candidate.id === ingredient.id) !== index
            )
      )) {
          throw new Error(`Invalid food details for menu item "${item.id}".`);
      }
    });
  });
  pageData.cart.items.forEach(validateCartItem);
  currentPageData = pageData;
  cartPageData = pageData.cart;
  if (!controlsBound) {
    cartItems = typeof loadCartItemsFromStorage === "function"
      ? loadCartItemsFromStorage()
      : [];
  }
  syncCartItemsWithData(pageData);

  applyStaticTranslations();

  document.title = pageData.pageTitle;
  document.getElementById("page-description").content = pageData.pageDescription;
  document.querySelectorAll("[data-brand-name]").forEach((element) => {
    element.textContent = pageData.brand.name;
  });
  document.querySelector("[data-header-tagline]").textContent = pageData.brand.headerTagline;
  document.querySelector("[data-footer-tagline]").textContent = pageData.brand.footerTagline;

  renderNavigation(document.getElementById("desktop-navigation"), pageData);
  renderNavigation(document.getElementById("mobile-navigation"), pageData);
  renderNavigation(document.getElementById("footer-navigation"), pageData);

  const cartLink = document.getElementById("cart-link");
  setSafeHref(cartLink, pageData.cart.href);
  document.getElementById("cart-label").textContent = pageData.cart.label;
  setSafeHref(document.getElementById("cart-empty-action"), "#restaurants");
  renderCart();
  if (typeof renderFavoritesPage === "function") {
    renderFavoritesPage();
  }

  const heroTitle = document.getElementById("hero-title");
  const heroNodes = [];
  pageData.hero.titleLines.forEach((line, index) => {
    if (index > 0) {
      heroNodes.push(document.createElement("br"));
    }
    heroNodes.push(document.createTextNode(line));
  });
  heroTitle.replaceChildren(...heroNodes);
  document.getElementById("hero-description").textContent = pageData.hero.description;
  document.getElementById("hero-action-label").textContent = pageData.hero.actionLabel;
  setSafeHref(document.getElementById("hero-action"), pageData.hero.actionHref);
  const heroImage = document.getElementById("hero-image");
  heroImage.src = window.RestoQRSupabase && typeof window.RestoQRSupabase.optimizeImageUrl === "function"
    ? window.RestoQRSupabase.optimizeImageUrl(pageData.hero.imageUrl, { width: 1200, height: 675, fit: "cover", quality: 84 })
    : pageData.hero.imageUrl;
  heroImage.alt = pageData.hero.imageAlt;

  if (homeStatsState.status !== "idle") {
    renderHomeStatsState();
  }
  document.getElementById("restaurants-title").textContent = pageData.restaurants.title;
  document.getElementById("restaurants-description").textContent = pageData.restaurants.description;
  document.getElementById("restaurants-view-all-label").textContent = pageData.restaurants.viewAllLabel;
  setSafeHref(document.getElementById("restaurants-view-all"), pageData.restaurants.viewAllHref);
  if (topRatedRestaurantsState.status !== "idle") {
    renderTopRatedRestaurantsState();
  }
  document.getElementById("directory-title").textContent = pageData.directory.title;
  document.getElementById("directory-description").textContent = pageData.directory.description;
  document.getElementById("restaurant-search").placeholder = pageData.directory.searchPlaceholder;
  document.getElementById("empty-state-title").textContent = pageData.directory.emptyTitle;
  document.getElementById("empty-state-description").textContent = pageData.directory.emptyDescription;
  document.getElementById("clear-restaurant-search").textContent = pageData.directory.clearSearchLabel;
  const restaurantsById = new Map(pageData.restaurants.items.map((restaurant) => [restaurant.id, restaurant]));
  const directoryRestaurantIds = new Set();
  directoryRestaurants = pageData.directory.restaurantIds.map((id) => {
    if (directoryRestaurantIds.has(id)) {
      throw new Error(`Duplicate restaurant in directory data: "${id}"`);
    }
    directoryRestaurantIds.add(id);
    const restaurant = restaurantsById.get(id);
    if (!restaurant) {
      throw new Error(`Unknown restaurant in directory data: "${id}"`);
    }
    if (!restaurant.category || !Number.isFinite(restaurant.rating) ||
        Number.isNaN(Date.parse(restaurant.createdAt))) {
      throw new Error(`Invalid directory data for restaurant "${id}"`);
    }
    return restaurant;
  });
  renderSortOptions(pageData.directory.sortOptions);
  if (directoryState.status !== "idle") {
    renderDirectoryState();
  }
  renderAboutPage(pageData.about);
  document.getElementById("copyright").textContent = pageData.footer.copyright;

  if (!controlsBound) {
    bindCartControls();
    bindMenuControls();
    bindFoodDetailControls();
    bindDirectoryControls();
    if (typeof bindAuthControls === "function") {
      bindAuthControls();
    }
    controlsBound = true;
    animateHeader();
    animateFooterOnView();
  }
}

function syncCartItemsWithData(localizedData) {
  const localizedItemsByKey = new Map();
  localizedData.menus.forEach((menu) => {
    const categoriesById = new Map(menu.categories.map((c) => [c.id, c.label]));
    menu.items.forEach((item) => {
      localizedItemsByKey.set(`${menu.restaurantId}::${item.id}`, {
        name: item.name,
        category: item.details?.categoryLabel || categoriesById.get(item.category) || item.category
      });
    });
  });
  cartItems.forEach((cartItem) => {
    const localized = localizedItemsByKey.get(`${cartItem.restaurantId}::${cartItem.id}`);
    if (localized) {
      cartItem.name = localized.name;
      cartItem.category = localized.category;
    }
  });
  if (typeof saveCartItemsToStorage === "function") {
    saveCartItemsToStorage();
  }
}

function applyStaticTranslations() {
  const ui = uiStrings();
  document.getElementById("loading-message").textContent = ui.loadingMessage;
  document.getElementById("error-screen-retry").textContent = ui.retryLabel;
  document.getElementById("maintenance-screen-title").textContent = ui.maintenanceTitle;
  document.getElementById("maintenance-screen-message").textContent = ui.maintenanceMessage;
  document.querySelector(".brand").setAttribute("aria-label", ui.homeAriaLabel);
  document.querySelector(".footer-brand").setAttribute("aria-label", ui.homeAriaLabel);
  document.getElementById("desktop-navigation").setAttribute("aria-label", ui.mainNavAriaLabel);
  document.getElementById("mobile-navigation").setAttribute("aria-label", ui.mobileNavAriaLabel);
  document.getElementById("footer-navigation").setAttribute("aria-label", ui.footerNavAriaLabel);
  document.getElementById("language-select").setAttribute("aria-label", ui.languageAriaLabel);
  syncThemeToggleAttributes();

  document.getElementById("restaurant-search").setAttribute("aria-label", ui.searchRestaurantsAriaLabel);
  document.getElementById("directory-sort-group").setAttribute("aria-label", ui.sortRestaurantsAriaLabel);
  document.getElementById("sort-label-desktop").textContent = ui.sortByDesktop;
  document.getElementById("sort-label-mobile").textContent = ui.sortByMobile;
  if (typeof updateDirectoryOrderButton === "function") {
    updateDirectoryOrderButton();
  }

  document.getElementById("menu-section-title").textContent = ui.menuSectionTitle;
  document.getElementById("menu-filter-list").setAttribute("aria-label", ui.filterMenuAria);
  document.getElementById("menu-view-toggle").setAttribute("aria-label", ui.menuLayoutAria);
  document.getElementById("menu-view-grid-label").textContent = ui.viewGrid;
  document.getElementById("menu-view-list-label").textContent = ui.viewList;
  document.getElementById("menu-clear-filter").textContent = ui.menuShowAllDishes;
  const menuSearch = document.getElementById("menu-item-search");
  if (menuSearch) {
    menuSearch.placeholder = ui.menuSearchPlaceholder;
    menuSearch.setAttribute("aria-label", ui.menuSearchAriaLabel);
  }
  const menuSortGroup = document.getElementById("menu-sort-group");
  if (menuSortGroup) {
    menuSortGroup.setAttribute("aria-label", ui.menuSortAriaLabel);
  }
  const menuSortDesktop = document.getElementById("menu-sort-label-desktop");
  if (menuSortDesktop) {
    menuSortDesktop.textContent = ui.sortByDesktop;
  }
  const menuSortMobile = document.getElementById("menu-sort-label-mobile");
  if (menuSortMobile) {
    menuSortMobile.textContent = ui.sortByMobile;
  }
  if (typeof renderMenuSortOptions === "function") {
    renderMenuSortOptions();
  }
  if (typeof updateMenuSortOrderButton === "function") {
    updateMenuSortOrderButton();
  }
  const ratingTrigger = document.getElementById("menu-restaurant-rating-trigger");
  if (ratingTrigger) {
    ratingTrigger.setAttribute("aria-label", ui.jumpToReviewsAria);
  }
  const reviewsTitle = document.getElementById("menu-reviews-title");
  if (reviewsTitle) {
    reviewsTitle.textContent = ui.reviewsTitle;
  }
  const reviewsSubtitle = document.getElementById("menu-reviews-subtitle");
  if (reviewsSubtitle) {
    reviewsSubtitle.textContent = ui.reviewsSubtitle;
  }
  const reviewFormTitle = document.getElementById("menu-review-form-title");
  if (reviewFormTitle) {
    reviewFormTitle.textContent = ui.reviewsFormTitle;
  }
  const reviewRatingLabel = document.getElementById("menu-review-rating-label");
  if (reviewRatingLabel) {
    reviewRatingLabel.textContent = ui.reviewsRatingLabel;
  }
  const reviewCommentLabel = document.getElementById("menu-review-comment-label");
  if (reviewCommentLabel) {
    reviewCommentLabel.textContent = ui.reviewsCommentLabel;
  }
  const reviewCommentInput = document.getElementById("menu-review-comment");
  if (reviewCommentInput) {
    reviewCommentInput.placeholder = ui.reviewsCommentPlaceholder;
  }
  const reviewSubmit = document.getElementById("menu-review-submit");
  const reviewSubmitLabel = document.getElementById("menu-review-submit-label");
  if (reviewSubmit && !reviewSubmit.disabled) {
    if (reviewSubmitLabel) {
      reviewSubmitLabel.textContent = ui.reviewsSubmit;
    } else {
      reviewSubmit.textContent = ui.reviewsSubmit;
    }
  }
  const deleteCommentTitle = document.getElementById("delete-comment-dialog-title");
  if (deleteCommentTitle) {
    deleteCommentTitle.textContent = ui.deleteCommentDialogTitle;
  }
  const deleteCommentMsg = document.getElementById("delete-comment-dialog-message");
  if (deleteCommentMsg) {
    deleteCommentMsg.textContent = ui.deleteCommentDialogMessage;
  }
  const deleteCommentCancel = document.getElementById("delete-comment-cancel");
  if (deleteCommentCancel) {
    deleteCommentCancel.textContent = ui.cancel;
  }
  const deleteCommentConfirm = document.getElementById("delete-comment-confirm");
  if (deleteCommentConfirm && !deleteCommentConfirm.disabled) {
    deleteCommentConfirm.textContent = ui.deleteCommentConfirm;
  }
  const commentsPagination = document.getElementById("menu-comments-pagination");
  if (commentsPagination) {
    commentsPagination.setAttribute("aria-label", ui.commentsPaginationAriaLabel);
  }
  if (typeof renderCommentsState === "function" && menuCommentsState.status !== "idle") {
    renderCommentsState();
  }

  document.getElementById("menu-location-title").textContent = ui.locationTitle;
  document.getElementById("menu-directions-label").textContent = ui.getDirections;
  document.getElementById("menu-unavailable-action").textContent = ui.browseRestaurants;
  document.getElementById("menu-banner-indicators").setAttribute("aria-label", ui.choosePhotoAria);

  document.getElementById("food-detail-ingredients-title").textContent = ui.ingredientsTitle;
  const foodDetailAddLabel = document.getElementById("food-detail-add-label");
  if (foodDetailAddLabel) {
    foodDetailAddLabel.textContent = ui.addToCart;
  }
  document.getElementById("food-detail-view-cart").textContent = ui.viewCart;
  document.getElementById("food-detail-unavailable-title").textContent = ui.dishNotFoundTitle;
  document.getElementById("food-detail-unavailable-description").textContent = ui.dishNotFoundDescription;

  document.getElementById("cart-item-list").setAttribute("aria-label", ui.cartItemsAria);
  document.getElementById("cart-total-label").textContent = ui.totalLabel;
  document.getElementById("cart-clear-label").textContent = ui.clearCart;
  document.getElementById("clear-dialog-title").textContent = ui.clearDialogTitle;
  document.getElementById("clear-dialog-before").textContent = ui.clearDialogBefore;
  document.getElementById("clear-dialog-after").textContent = ui.clearDialogAfter;
  document.getElementById("clear-cart-cancel").textContent = ui.cancel;
  document.getElementById("clear-cart-confirm").textContent = ui.clearCart;
  document.getElementById("remove-dialog-title").textContent = ui.removeDialogTitle;
  document.getElementById("remove-dialog-before").textContent = ui.removeDialogBefore;
  document.getElementById("remove-dialog-after").textContent = ui.removeDialogAfter;
  document.getElementById("remove-item-cancel").textContent = ui.cancel;
  document.getElementById("remove-item-confirm").textContent = ui.removeItemConfirm;

  const logoutTitle = document.getElementById("logout-dialog-title");
  if (logoutTitle && ui.logoutDialogTitle) {
    logoutTitle.textContent = ui.logoutDialogTitle;
  }
  const logoutMsg = document.getElementById("logout-dialog-message");
  if (logoutMsg && ui.logoutDialogMessage) {
    logoutMsg.textContent = ui.logoutDialogMessage;
  }
  const logoutCancel = document.getElementById("logout-dialog-cancel");
  if (logoutCancel) {
    logoutCancel.textContent = ui.cancel;
  }
  const logoutConfirm = document.getElementById("logout-dialog-confirm");
  if (logoutConfirm && ui.logoutDialogConfirm) {
    logoutConfirm.textContent = ui.logoutDialogConfirm;
  }

  const favGateTitle = document.getElementById("favorites-auth-gate-title");
  if (favGateTitle && ui.favoritesAuthGateTitle) {
    favGateTitle.textContent = ui.favoritesAuthGateTitle;
  }
  const favGateDesc = document.getElementById("favorites-auth-gate-description");
  if (favGateDesc && ui.favoritesAuthGateDescription) {
    favGateDesc.textContent = ui.favoritesAuthGateDescription;
  }
  const favGateAction = document.getElementById("favorites-auth-gate-action");
  if (favGateAction && ui.favoritesGoToLogin) {
    favGateAction.textContent = ui.favoritesGoToLogin;
  }
  if (typeof syncHeaderFavoritesButton === "function") {
    syncHeaderFavoritesButton();
  }

  if (typeof applyAuthTranslations === "function") {
    applyAuthTranslations();
  }
}

const LANGUAGE_MENU_OPTIONS = [
  { code: "en", label: "English", flag: "assets/us.webp" },
  { code: "ar", label: "العربية", flag: "assets/egypt.webp" },
  { code: "de", label: "Deutsch", flag: "assets/germany.webp" },
  { code: "es", label: "Español", flag: "assets/spain.webp" },
  { code: "fr", label: "Français", flag: "assets/france.webp" },
  { code: "ja", label: "日本語", flag: "assets/japan.webp" },
  { code: "zh", label: "中文", flag: "assets/china.webp" }
];

function createLanguageFlagImg(opt) {
  const img = document.createElement("img");
  img.className = "language-flag-img";
  img.src = opt.flag;
  img.alt = "";
  img.width = 20;
  img.height = 20;
  img.decoding = "async";
  img.setAttribute("aria-hidden", "true");
  return img;
}

function closeLanguageDropdown() {
  const menu = document.getElementById("language-dropdown-menu");
  const trigger = document.getElementById("language-select");
  const wrap = document.getElementById("language-select-wrap");
  if (menu) {
    menu.hidden = true;
  }
  if (trigger) {
    trigger.setAttribute("aria-expanded", "false");
    if (typeof animateHover === "function") {
      animateHover(trigger, false);
    }
  }
  if (wrap && typeof animateHover === "function") {
    animateHover(wrap, false);
  }
}

function renderLanguageDropdownItems() {
  const menu = document.getElementById("language-dropdown-menu");
  if (!menu) {
    return;
  }
  const items = LANGUAGE_MENU_OPTIONS.map((opt) => {
    const btn = document.createElement("button");
    btn.className = opt.code === activeLanguage
      ? "header-auth-menu-item language-menu-item is-selected"
      : "header-auth-menu-item language-menu-item";
    btn.type = "button";
    btn.setAttribute("role", "menuitemradio");
    btn.setAttribute("aria-checked", String(opt.code === activeLanguage));
    btn.dataset.langCode = opt.code;

    const label = document.createElement("span");
    label.className = "header-auth-menu-label";
    label.textContent = opt.label;

    btn.append(createLanguageFlagImg(opt), label);
    return btn;
  });
  menu.replaceChildren(...items);
}

function openLanguageDropdown() {
  const menu = document.getElementById("language-dropdown-menu");
  const trigger = document.getElementById("language-select");
  if (!menu || !trigger) {
    return;
  }
  if (typeof closeHeaderAuthMenu === "function") {
    closeHeaderAuthMenu();
  }
  renderLanguageDropdownItems();
  menu.hidden = false;
  trigger.setAttribute("aria-expanded", "true");
  const wrap = document.getElementById("language-select-wrap");
  if (typeof animateHover === "function") {
    animateHover(wrap || trigger, true);
  }
  if (typeof animate === "function") {
    animate(menu, {
      opacity: [0, 1],
      y: [-6, 0],
      scale: [0.97, 1],
      duration: 160,
      ease: "out(3)"
    });
  }
}

function toggleLanguageDropdown() {
  const menu = document.getElementById("language-dropdown-menu");
  if (!menu) {
    return;
  }
  if (menu.hidden) {
    openLanguageDropdown();
  } else {
    closeLanguageDropdown();
  }
}

function bindLanguageDropdown() {
  const wrap = document.getElementById("language-select-wrap");
  const trigger = document.getElementById("language-select");
  const menu = document.getElementById("language-dropdown-menu");
  if (!wrap || !trigger || !menu || wrap.dataset.boundLanguageDropdown) {
    return;
  }
  wrap.dataset.boundLanguageDropdown = "true";

  trigger.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleLanguageDropdown();
  });

  menu.addEventListener("click", (event) => {
    const item = event.target.closest("button[data-lang-code]");
    if (!item) {
      return;
    }
    const nextCode = item.dataset.langCode;
    closeLanguageDropdown();
    if (nextCode && nextCode !== activeLanguage) {
      setLanguage(nextCode, { persist: true });
    }
  });

  document.addEventListener("click", (event) => {
    if (!wrap.contains(event.target)) {
      closeLanguageDropdown();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeLanguageDropdown();
    }
  });

  window.addEventListener("hashchange", closeLanguageDropdown);
}

function setLanguage(nextLang, options = {}) {
  const { persist = true } = options;
  const normalized = window.RestoQRI18n.normalizeLanguage(nextLang) || "en";
  activeLanguage = persist ? window.RestoQRI18n.saveLanguage(normalized) : normalized;
  const meta = window.RestoQRI18n.getLanguageMeta(activeLanguage);
  document.documentElement.lang = meta.code;
  document.documentElement.dir = meta.dir;

  const codeLabel = document.getElementById("language-code");
  if (codeLabel) {
    codeLabel.textContent = meta.shortLabel;
  }
  renderLanguageDropdownItems();

  if (basePageData) {
    const localized = window.RestoQRI18n.localizePageData(basePageData, activeLanguage);
    renderLandingPage(localized);
    updatePageRoute({ preserveViewState: true });
  } else {
    applyStaticTranslations();
  }
}

if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

function updateNavActiveIndicators({ instant = false } = {}) {
  ["desktop-navigation", "mobile-navigation"].forEach((navId) => {
    const nav = document.getElementById(navId);
    if (!nav) {
      return;
    }
    let indicator = nav.querySelector(":scope > .nav-active-indicator");
    const isNew = !indicator;
    if (!indicator) {
      indicator = document.createElement("span");
      indicator.className = "nav-active-indicator is-instant";
      indicator.setAttribute("aria-hidden", "true");
      nav.appendChild(indicator);
      nav.classList.add("has-nav-indicator");
    }

    const activeLink = nav.querySelector('a[aria-current="page"]');
    const navRect = nav.getBoundingClientRect();
    if (!activeLink || navRect.width <= 0) {
      indicator.style.opacity = "0";
      return;
    }

    const linkRect = activeLink.getBoundingClientRect();
    if (linkRect.width <= 0) {
      indicator.style.opacity = "0";
      return;
    }

    const offsetX = Math.round((linkRect.left - navRect.left) * 100) / 100;
    const width = Math.round(linkRect.width * 100) / 100;

    if (instant || isNew || indicator.style.opacity === "0" || !indicator.style.width) {
      indicator.classList.add("is-instant");
      indicator.style.width = `${width}px`;
      indicator.style.transform = `translate3d(${offsetX}px, 0, 0)`;
      indicator.style.opacity = "1";
      window.requestAnimationFrame(() => {
        indicator.classList.remove("is-instant");
      });
    } else {
      indicator.style.width = `${width}px`;
      indicator.style.transform = `translate3d(${offsetX}px, 0, 0)`;
      indicator.style.opacity = "1";
    }
  });
}

let restaurantStatusTimerId = null;

function scheduleNextRestaurantStatusCheck() {
  if (restaurantStatusTimerId !== null) {
    window.clearTimeout(restaurantStatusTimerId);
    restaurantStatusTimerId = null;
  }
  if (!window.RestoQRSupabase || typeof window.RestoQRSupabase.getNextRestaurantHoursTransitionMs !== "function") {
    return;
  }
  const nowMs = window.RestoQRSupabase.getServerNowMs();
  let earliestMs = Infinity;

  document.querySelectorAll(".restaurant-status-badge[data-opens-at][data-closes-at]").forEach((badge) => {
    const nextTs = window.RestoQRSupabase.getNextRestaurantHoursTransitionMs(
      badge.dataset.opensAt,
      badge.dataset.closesAt,
      nowMs
    );
    if (Number.isFinite(nextTs) && nextTs > nowMs && nextTs < earliestMs) {
      earliestMs = nextTs;
    }
  });

  if (!Number.isFinite(earliestMs)) {
    return;
  }
  const delayMs = Math.max(100, Math.min((earliestMs - nowMs) + 150, 60 * 60 * 1000));
  restaurantStatusTimerId = window.setTimeout(() => {
    restaurantStatusTimerId = null;
    refreshAllRestaurantStatusBadges();
  }, delayMs);
}

function refreshAllRestaurantStatusBadges() {
  if (!window.RestoQRSupabase || typeof window.RestoQRSupabase.computeIsRestaurantOpenNow !== "function") {
    return;
  }
  const nowMs = window.RestoQRSupabase.getServerNowMs();
  const ui = uiStrings();

  document.querySelectorAll(".restaurant-status-badge[data-opens-at][data-closes-at]").forEach((badge) => {
    const isOpenNow = window.RestoQRSupabase.computeIsRestaurantOpenNow(
      badge.dataset.opensAt,
      badge.dataset.closesAt,
      nowMs
    );
    if (typeof isOpenNow !== "boolean") {
      return;
    }
    badge.classList.toggle("is-open", isOpenNow);
    badge.classList.toggle("is-closed", !isOpenNow);
    const labelEl = badge.querySelector(".restaurant-status-label") || badge.querySelector("#menu-restaurant-status-label");
    if (labelEl) {
      labelEl.textContent = isOpenNow ? (ui.statusOpen || "Open") : (ui.statusClosed || "Closed");
    }
  });

  if (typeof activeMenuData !== "undefined" && activeMenuData && activeMenuData.restaurant) {
    const isOpenNow = window.RestoQRSupabase.computeIsRestaurantOpenNow(
      activeMenuData.restaurant.opensAt,
      activeMenuData.restaurant.closesAt,
      nowMs
    );
    if (typeof isOpenNow === "boolean") {
      activeMenuData.restaurant.isOpenNow = isOpenNow;
      activeMenuData.restaurant.isOpen = isOpenNow;
    }
  }

  if (typeof directoryState !== "undefined" && Array.isArray(directoryState.items)) {
    directoryState.items.forEach((r) => {
      if (r && r.opensAt && r.closesAt) {
        r.isOpenNow = window.RestoQRSupabase.computeIsRestaurantOpenNow(r.opensAt, r.closesAt, nowMs);
      }
    });
  }

  if (typeof topRatedRestaurantsState !== "undefined" && Array.isArray(topRatedRestaurantsState.items)) {
    topRatedRestaurantsState.items.forEach((r) => {
      if (r && r.opensAt && r.closesAt) {
        r.isOpenNow = window.RestoQRSupabase.computeIsRestaurantOpenNow(r.opensAt, r.closesAt, nowMs);
      }
    });
  }

  scheduleNextRestaurantStatusCheck();
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    refreshAllRestaurantStatusBadges();
  }
});

window.addEventListener("resize", () => updateNavActiveIndicators({ instant: true }));
window.addEventListener("hashchange", () => updatePageRoute());

function startApp() {
  initializeAnimationLibraries();
  if (window.RestoQRAnalytics && typeof window.RestoQRAnalytics.init === "function") {
    window.RestoQRAnalytics.init();
  }
  setLanguage(activeLanguage, { persist: false });
  bindLanguageDropdown();

  window.RestoQRData.getLandingPageData().then((pageData) => {
    basePageData = pageData;
    const localized = window.RestoQRI18n.localizePageData(basePageData, activeLanguage);
    renderLandingPage(localized);
    hideLoading();
    loadHomeStats();
    loadTopRatedRestaurants(10);
  }).catch((error) => {
    console.error("Could not load RestoQR landing-page data.", error);
    const ui = uiStrings();
    const title = error && typeof error.title === "string"
      ? error.title
      : ui.errorDefaultTitle;
    const message = error && typeof error.message === "string"
      ? error.message
      : ui.errorDefaultMessage;
    window.RestoQRUI.showError(title, message);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startApp, { once: true });
} else {
  startApp();
}

