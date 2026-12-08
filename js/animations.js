let animationApi = null;
let canAnimate = false;
const activeHoverAnimations = new WeakMap();
let lastAnimatedRoute = "";

function initializeAnimationLibraries() {
  animationApi = window.anime;
  canAnimate = typeof animationApi?.animate === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.toggle("has-anime", canAnimate);
  initializeLoadingAnimation();
  bindHoverAnimations();
}

function animate(targets, parameters) {
  if (!canAnimate || !targets || !targets.length && !(targets instanceof Element)) {
    return null;
  }
  return animationApi.animate(targets, parameters);
}

function animateList(container, selector = ":scope > *") {
  if (!container) {
    return;
  }
  const items = Array.from(container.querySelectorAll(selector));
  if (!items.length) {
    return;
  }
  animate(items, {
    opacity: [0, 1],
    y: [10, 0],
    delay: (element, index) => Math.min(index * 32, 160),
    duration: 280,
    ease: "out(3)"
  });
}

function animateAuthPage(page) {
  if (!page) {
    return;
  }
  const cards = Array.from(page.querySelectorAll(".auth-card, .auth-owner-callout"));
  if (cards.length) {
    animate(cards, {
      opacity: [0, 1],
      y: [14, 0],
      scale: [0.985, 1],
      delay: (element, index) => index * 55,
      duration: 260,
      ease: "out(3)"
    });
  }

  const badge = page.querySelector(".auth-icon-badge");
  if (badge) {
    animate(badge, {
      opacity: [0, 1],
      scale: [0.82, 1.06, 1],
      delay: 60,
      duration: 320,
      ease: "out(3)"
    });
  }

  const otpInputs = Array.from(page.querySelectorAll(".auth-otp-input"));
  if (otpInputs.length) {
    animate(otpInputs, {
      opacity: [0, 1],
      y: [8, 0],
      delay: (element, index) => 50 + index * 28,
      duration: 220,
      ease: "out(3)"
    });
  }
}

function animateMenuPageEntrance() {
  const menuPage = document.getElementById("menu-page");
  if (!menuPage || menuPage.hidden || !canAnimate) {
    return;
  }

  animate(menuPage, {
    opacity: [0, 1],
    duration: 220,
    ease: "out(3)"
  });

  const summary = menuPage.querySelector(".menu-restaurant-summary");
  if (summary && !summary.hidden) {
    animate(summary, {
      opacity: [0, 1],
      y: [14, 0],
      scale: [0.99, 1],
      duration: 300,
      ease: "out(3)"
    });
  }

  const gallery = menuPage.querySelector(".menu-banner-gallery");
  if (gallery && !gallery.hidden) {
    animate(gallery, {
      opacity: [0, 1],
      y: [14, 0],
      delay: 60,
      duration: 320,
      ease: "out(3)"
    });
  }

  const controls = Array.from(menuPage.querySelectorAll(".menu-toolbar, .menu-search-sort-bar"))
    .filter((el) => !el.hidden);
  if (controls.length) {
    animate(controls, {
      opacity: [0, 1],
      y: [10, 0],
      delay: 100,
      duration: 280,
      ease: "out(3)"
    });
  }

  const itemCards = Array.from(menuPage.querySelectorAll("#menu-items-grid > *"));
  if (itemCards.length) {
    animate(itemCards, {
      opacity: [0, 1],
      y: [14, 0],
      scale: [0.985, 1],
      delay: (element, index) => 130 + Math.min(index * 38, 260),
      duration: 320,
      ease: "out(3)"
    });
  }

  const reviews = document.getElementById("menu-reviews-section");
  if (reviews && !reviews.hidden) {
    animate(reviews, {
      opacity: [0, 1],
      y: [12, 0],
      delay: 180,
      duration: 300,
      ease: "out(3)"
    });
  }
}

function animateRoute(page) {
  if (!page || document.body.classList.contains("app-state-active")) {
    return;
  }
  const route = window.location.hash || "#top";
  if (route !== lastAnimatedRoute) {
    lastAnimatedRoute = route;
    animate(page, {
      opacity: [0, 1],
      y: [8, 0],
      duration: 220,
      ease: "out(3)"
    });
  }

  if (route === "#top") {
    animateList(document.getElementById("restaurant-list"));
    animateList(document.getElementById("statistics-list"));
  } else if (route === "#restaurants") {
    animateList(document.getElementById("directory-restaurant-list"));
  } else if (route === "#about") {
    animateList(document.getElementById("about-feature-list"));
    animateList(document.getElementById("about-contact-list"));
  } else if (route === "#cart") {
    animateList(document.getElementById("cart-item-list"));
  } else if (route === "#favorites") {
    animateList(document.getElementById("favorites-grid"));
  } else if (route === "#profile") {
    animateList(document.getElementById("profile-layout"), ".profile-card");
  } else if (page.classList.contains("auth-page")) {
    animateAuthPage(page);
  }
}

function animateHover(element, isHovered) {
  if (!canAnimate || !element) {
    return;
  }
  const isDropdownActive =
    element.getAttribute("aria-expanded") === "true" ||
    Boolean(element.querySelector && element.querySelector('[aria-expanded="true"]'));
  const effectiveActive = Boolean(isHovered || isDropdownActive);
  const currentAnimation = activeHoverAnimations.get(element);
  if (currentAnimation) {
    currentAnimation.cancel();
  }
  const isCard = element.matches(
    ".restaurant-card, .directory-card, .menu-card, .menu-list-card, .contact-card, .cart-item-card, " +
    ".about-feature-card, .stat-card, .favorites-card"
  );
  const animation = animate(element, {
    scale: effectiveActive ? (isCard ? 1.008 : 1.025) : 1,
    y: effectiveActive ? (isCard ? -2 : -1) : 0,
    duration: effectiveActive ? 160 : 120,
    ease: "out(3)"
  });
  if (animation) {
    activeHoverAnimations.set(element, animation);
  }
}

function animateDialog(dialog) {
  animate(dialog, {
    opacity: [0, 1],
    scale: [0.97, 1],
    y: [10, 0],
    duration: 220,
    ease: "out(3)"
  });
}

function animateStateContent(screen) {
  animate(screen.querySelector(".global-state-content"), {
    opacity: [0, 1],
    y: [10, 0],
    duration: 260,
    ease: "out(3)"
  });
}

function animateCartFeedback(source) {
  animate(source, {
    scale: [1, 1.04, 1],
    duration: 240,
    ease: "out(3)"
  });
  animate(document.getElementById("cart-link"), {
    scale: [1, 1.08, 1],
    duration: 300,
    ease: "out(3)"
  });
}

function animateHeader() {
  const headerItems = document.querySelectorAll(
    ".brand, .desktop-nav a, .header-actions > *, .mobile-nav a"
  );
  animate(Array.from(headerItems), {
    opacity: [0, 1],
    y: [-6, 0],
    delay: (element, index) => Math.min(index * 35, 175),
    duration: 260,
    ease: "out(3)"
  });
}

function animateFooterOnView() {
  const footer = document.getElementById("site-footer");
  const animateFooterItems = () => {
    animateList(footer.querySelector(".footer-inner"));
  };
  if (!("IntersectionObserver" in window)) {
    animateFooterItems();
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      animateFooterItems();
      observer.disconnect();
    }
  });
  observer.observe(footer);
}

function bindHoverAnimations() {
  const hoverable = [
    ".desktop-nav a", ".mobile-nav a", ".footer-nav a", ".header-actions > *",
    ".primary-action", ".view-all", ".restaurant-card", ".directory-card",
    ".directory-search", ".sort-option", ".menu-filter", ".menu-view-button",
    ".menu-card", ".menu-list-card", ".menu-card-action", ".menu-card-stepper-btn", ".menu-card-delete",
    ".language-select-wrap", ".menu-directions", ".food-detail-back",
    ".food-detail-stepper-btn", ".food-detail-delete", ".food-detail-add", ".food-detail-favorite",
    ".card-favorite-btn", ".cart-item-card", ".favorites-card", ".favorites-tab",
    ".favorites-visit-btn", ".favorites-remove-btn", ".favorites-dish-add", ".favorites-details-btn",
    ".profile-reset-btn", ".profile-save-btn", ".profile-delete-btn",
    ".cart-quantity button", ".cart-remove", ".cart-clear", ".contact-card",
    ".cart-confirmation-cancel", ".cart-confirmation-confirm",
    ".about-feature-card", ".stat-card", ".global-state-action",
    ".auth-primary-btn", ".auth-secondary-btn", ".auth-play-btn", ".auth-back-link"
  ].join(", ");

  document.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch" || !(event.target instanceof Element)) {
      return;
    }
    const element = event.target.closest(hoverable);
    if (element && (!event.relatedTarget || !element.contains(event.relatedTarget))) {
      animateHover(element, true);
    }
  });
  document.addEventListener("pointerout", (event) => {
    if (event.pointerType === "touch" || !(event.target instanceof Element)) {
      return;
    }
    const element = event.target.closest(hoverable);
    if (element && (!event.relatedTarget || !element.contains(event.relatedTarget))) {
      animateHover(element, false);
    }
  });
  document.addEventListener("focusin", (event) => {
    if (event.target instanceof Element) {
      const element = event.target.closest(hoverable);
      if (element) {
        animateHover(element, true);
      }
    }
  });
  document.addEventListener("focusout", (event) => {
    if (event.target instanceof Element) {
      const element = event.target.closest(hoverable);
      if (element) {
        animateHover(element, false);
      }
    }
  });
}
