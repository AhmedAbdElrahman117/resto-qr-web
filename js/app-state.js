function setRoutePagesHidden(hidden) {
  [
    "top", "restaurants-page", "menu-page", "food-detail-page",
    "about-page", "cart-page", "favorites-page", "profile-page"
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.hidden = hidden;
    }
  });
}

function showLoading(message = "Loading RestoQR…") {
  if (typeof message !== "string") {
    throw new TypeError("Loading message must be a string.");
  }
  document.getElementById("loading-message").textContent = message;
  document.getElementById("loading-screen").hidden = false;
  document.getElementById("error-screen").hidden = true;
  document.getElementById("maintenance-screen").hidden = true;
  document.body.classList.add("app-state-active");
  setRoutePagesHidden(true);
  animateStateContent(document.getElementById("loading-screen"));
}

function hideLoading(options = {}) {
  const { skipRouteSync = false, revealPageId = null } = options;
  document.getElementById("loading-screen").hidden = true;
  if (document.getElementById("error-screen").hidden &&
      document.getElementById("maintenance-screen").hidden) {
    document.body.classList.remove("app-state-active");
    if (revealPageId) {
      const target = document.getElementById(revealPageId);
      if (target) {
        target.hidden = false;
      }
    }
    if (!skipRouteSync && currentPageData) {
      updatePageRoute();
    }
  }
}

function showPageError(title, message) {
  if (typeof title !== "string" || typeof message !== "string") {
    throw new TypeError("Page error title and message must be strings.");
  }
  document.getElementById("error-screen-title").textContent = title;
  document.getElementById("error-screen-message").textContent = message;
  document.getElementById("loading-screen").hidden = true;
  document.getElementById("maintenance-screen").hidden = true;
  document.getElementById("error-screen").hidden = false;
  document.body.classList.add("app-state-active");
  setRoutePagesHidden(true);
  document.title = `${title} — RestoQR`;
  animateStateContent(document.getElementById("error-screen"));
}

function setMaintenanceMode(isUnderMaintenance) {
  if (typeof isUnderMaintenance !== "boolean") {
    throw new TypeError("Maintenance status must be a boolean.");
  }
  const maintenanceScreen = document.getElementById("maintenance-screen");
  maintenanceScreen.hidden = !isUnderMaintenance;
  if (isUnderMaintenance) {
    document.getElementById("loading-screen").hidden = true;
    document.getElementById("error-screen").hidden = true;
    document.body.classList.add("app-state-active");
    setRoutePagesHidden(true);
    document.title = "Temporarily Unavailable — RestoQR";
    animateStateContent(maintenanceScreen);
    return;
  }
  if (document.getElementById("error-screen").hidden &&
      document.getElementById("loading-screen").hidden) {
    if (currentPageData) {
      document.body.classList.remove("app-state-active");
      updatePageRoute();
    } else {
      showLoading();
    }
  }
}

window.RestoQRUI = Object.freeze({
  showLoading,
  hideLoading,
  showError: showPageError,
  setMaintenanceMode
});

function initializeLoadingAnimation() {
  if (typeof window.lottie?.loadAnimation !== "function") {
    return;
  }
  const container = document.getElementById("loading-animation");
  if (!container || loadingAnimation) {
    return;
  }
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  const config = {
    container,
    renderer: "svg",
    loop: !prefersReducedMotion,
    autoplay: !prefersReducedMotion
  };
  if (window.RESTOQR_LOADING_LOTTIE) {
    config.animationData = window.RESTOQR_LOADING_LOTTIE;
  } else {
    config.path = "assets/restoqr_loading.json";
  }
  loadingAnimation = window.lottie.loadAnimation(config);
  loadingAnimation.addEventListener("data_failed", () => {
    console.error("Could not load the RestoQR loading animation.");
  });
}

document.getElementById("error-screen-retry").addEventListener("click", () => {
  window.location.reload();
});

initializeLoadingAnimation();
