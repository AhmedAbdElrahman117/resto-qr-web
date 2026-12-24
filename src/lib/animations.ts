import { animate as animeAnimate } from "animejs";

type ActiveAnim = ReturnType<typeof animeAnimate>;

const activeHoverAnimations = new WeakMap<Element, ActiveAnim>();

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function runAnime(
  targets: Element | Element[] | NodeListOf<Element> | string | null | undefined,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  params: Record<string, any>
): ActiveAnim | null {
  if (prefersReducedMotion() || !targets) return null;
  if (Array.isArray(targets) && targets.length === 0) return null;
  if (targets instanceof NodeList && targets.length === 0) return null;
  try {
    return animeAnimate(targets, params);
  } catch {
    return null;
  }
}

export function animateDialogEntrance(dialog: HTMLDialogElement | null): void {
  if (!dialog) return;
  runAnime(dialog, {
    opacity: [0, 1],
    scale: [0.97, 1],
    y: [10, 0],
    duration: 220,
    ease: "out(3)"
  });
}

export function animateHeartPop(element: Element | null): void {
  if (!element) return;
  const icon = element.querySelector(".heart-icon") || element;
  runAnime(icon, {
    scale: [1, 1.28, 0.92, 1],
    duration: 280,
    ease: "out(3)"
  });
}

export function animateListEntrance(container: Element | null, selector = ":scope > *"): void {
  if (!container) return;
  const items = Array.from(container.querySelectorAll(selector));
  if (!items.length) return;
  runAnime(items, {
    opacity: [0, 1],
    y: [10, 0],
    delay: (_el: unknown, index: number) => Math.min(index * 32, 160),
    duration: 280,
    ease: "out(3)"
  });
}

export function animateDropdownOpen(menu: Element | null): void {
  if (!menu) return;
  runAnime(menu, {
    opacity: [0, 1],
    y: [-6, 0],
    duration: 180,
    ease: "out(3)"
  });
}

export function animateThemeChange(activeIcon: Element | null): void {
  if (typeof document !== "undefined") {
    runAnime(document.body, {
      opacity: [0.94, 1],
      duration: 200,
      ease: "out(2)"
    });
  }
  if (activeIcon) {
    runAnime(activeIcon, {
      rotate: [-20, 0],
      scale: [0.9, 1],
      duration: 260,
      ease: "out(3)"
    });
  }
}

export function animateFeedback(el: Element | null, tone: "error" | "success"): void {
  if (!el) return;
  runAnime(
    el,
    tone === "success"
      ? { opacity: [0, 1], y: [-4, 0], duration: 180, ease: "out(3)" }
      : { opacity: [0, 1], x: [-4, 4, -2, 2, 0], duration: 240, ease: "out(2)" }
  );
}

export function animateOtpPop(input: Element | null): void {
  if (!input) return;
  runAnime(input, {
    scale: [0.92, 1.06, 1],
    duration: 150,
    ease: "out(3)"
  });
}

export function animateCountTick(
  el: Element | null,
  mode: "enter" | "up" | "down"
): void {
  if (!el) return;
  if (mode === "enter") {
    runAnime(el, {
      scale: [0.55, 1.25, 1],
      y: [6, 0],
      duration: 260,
      ease: "out(3)"
    });
    return;
  }
  runAnime(el, {
    y: [mode === "up" ? 7 : -7, 0],
    scale: [0.8, 1.22, 1],
    duration: 220,
    ease: "out(3)"
  });
}

export function animateSwapIn(el: Element | null): void {
  if (!el) return;
  runAnime(el, {
    opacity: [0, 1],
    scale: [0.93, 1],
    duration: 200,
    ease: "out(3)"
  });
}

export function animateExit(el: Element | null, onComplete: () => void): void {
  if (!el || prefersReducedMotion()) {
    onComplete();
    return;
  }
  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    onComplete();
  };
  const anim = runAnime(el, {
    opacity: [1, 0],
    scale: [1, 0.93],
    duration: 150,
    ease: "in(2)",
    onComplete: done
  });
  if (!anim) {
    done();
  }
}

function animateAuthPage(page: Element | null): void {
  if (!page) return;
  const cards = Array.from(page.querySelectorAll(".auth-card, .auth-owner-callout"));
  if (cards.length) {
    runAnime(cards, {
      opacity: [0, 1],
      y: [14, 0],
      scale: [0.985, 1],
      delay: (_el: unknown, index: number) => index * 55,
      duration: 260,
      ease: "out(3)"
    });
  }

  const badge = page.querySelector(".auth-icon-badge");
  if (badge) {
    runAnime(badge, {
      opacity: [0, 1],
      scale: [0.82, 1.06, 1],
      delay: 60,
      duration: 320,
      ease: "out(3)"
    });
  }

  const otpInputs = Array.from(page.querySelectorAll(".auth-otp-input"));
  if (otpInputs.length) {
    runAnime(otpInputs, {
      opacity: [0, 1],
      y: [8, 0],
      delay: (_el: unknown, index: number) => 50 + index * 28,
      duration: 220,
      ease: "out(3)"
    });
  }
}

export function animateMenuPageEntrance(): void {
  if (typeof document === "undefined" || prefersReducedMotion()) return;
  const menuPage = document.getElementById("menu-page");
  if (!menuPage) return;

  runAnime(menuPage, {
    opacity: [0, 1],
    duration: 220,
    ease: "out(3)"
  });

  const summary = menuPage.querySelector(".menu-restaurant-summary");
  if (summary) {
    runAnime(summary, {
      opacity: [0, 1],
      y: [14, 0],
      scale: [0.99, 1],
      duration: 300,
      ease: "out(3)"
    });
  }

  const gallery = menuPage.querySelector(".menu-banner-gallery");
  if (gallery) {
    runAnime(gallery, {
      opacity: [0, 1],
      y: [14, 0],
      delay: 60,
      duration: 320,
      ease: "out(3)"
    });
  }

  const controls = Array.from(menuPage.querySelectorAll(".menu-toolbar, .menu-search-sort-bar"));
  if (controls.length) {
    runAnime(controls, {
      opacity: [0, 1],
      y: [10, 0],
      delay: 100,
      duration: 280,
      ease: "out(3)"
    });
  }

  const itemCards = Array.from(menuPage.querySelectorAll("#menu-items > *"));
  if (itemCards.length) {
    runAnime(itemCards, {
      opacity: [0, 1],
      y: [14, 0],
      scale: [0.985, 1],
      delay: (_el: unknown, index: number) => 130 + Math.min(index * 38, 260),
      duration: 320,
      ease: "out(3)"
    });
  }

  const reviews = document.getElementById("menu-reviews-section");
  if (reviews) {
    runAnime(reviews, {
      opacity: [0, 1],
      y: [12, 0],
      delay: 180,
      duration: 300,
      ease: "out(3)"
    });
  }
}

export function animateRouteEntrance(pathname: string): void {
  if (typeof document === "undefined" || prefersReducedMotion()) return;
  if (document.body.classList.contains("app-state-active")) return;

  const page = document.querySelector("main:not(.global-state-screen)");
  if (!page) return;

  runAnime(page, {
    opacity: [0, 1],
    y: [8, 0],
    duration: 220,
    ease: "out(3)"
  });

  if (pathname === "/") {
    animateListEntrance(document.getElementById("restaurant-list"));
    animateListEntrance(document.getElementById("statistics-list"));
  } else if (pathname === "/restaurants") {
    animateListEntrance(document.getElementById("directory-restaurant-list"));
  } else if (pathname === "/about") {
    animateListEntrance(document.getElementById("about-feature-list"));
    animateListEntrance(document.getElementById("about-contact-list"));
  } else if (pathname === "/cart") {
    animateListEntrance(document.getElementById("cart-item-list"));
  } else if (pathname === "/favorites") {
    animateListEntrance(document.getElementById("favorites-grid"));
  } else if (pathname === "/profile") {
    animateListEntrance(document.getElementById("profile-layout"), ".profile-card");
  } else if (page.classList.contains("auth-page")) {
    animateAuthPage(page);
  }
}

export function animateCartFeedback(source: Element | null): void {
  if (source) {
    runAnime(source, {
      scale: [1, 1.04, 1],
      duration: 240,
      ease: "out(3)"
    });
  }
  const cartLink = typeof document !== "undefined" ? document.getElementById("cart-link") : null;
  if (cartLink) {
    runAnime(cartLink, {
      scale: [1, 1.08, 1],
      duration: 300,
      ease: "out(3)"
    });
  }
}

export function animateStateContent(screen: Element | null): void {
  if (!screen) return;
  const content = screen.querySelector(".global-state-content");
  if (!content) return;
  runAnime(content, {
    opacity: [0, 1],
    y: [10, 0],
    duration: 260,
    ease: "out(3)"
  });
}

export function animateHeader(): void {
  if (typeof document === "undefined" || prefersReducedMotion()) return;
  const headerItems = Array.from(
    document.querySelectorAll(".brand, .desktop-nav a, .header-actions > *, .mobile-nav a")
  );
  if (!headerItems.length) return;
  runAnime(headerItems, {
    opacity: [0, 1],
    y: [-6, 0],
    delay: (_el: unknown, index: number) => Math.min(index * 35, 175),
    duration: 260,
    ease: "out(3)"
  });
}

export function animateFooterOnView(): () => void {
  if (typeof document === "undefined" || prefersReducedMotion()) return () => {};
  const footer = document.getElementById("site-footer");
  if (!footer) return () => {};
  const animateFooterItems = () => {
    animateListEntrance(footer.querySelector(".footer-inner"));
  };
  if (!("IntersectionObserver" in window)) {
    animateFooterItems();
    return () => {};
  }
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      animateFooterItems();
      observer.disconnect();
    }
  });
  observer.observe(footer);
  return () => observer.disconnect();
}

const HOVERABLE_SELECTOR = [
  ".desktop-nav a", ".mobile-nav a", ".footer-nav a", ".header-actions > *",
  ".primary-action", ".view-all", ".restaurant-card", ".directory-card",
  ".directory-search", ".sort-option", ".menu-filter", ".menu-view-button",
  ".menu-card", ".menu-list-card", ".menu-card-action", ".menu-card-stepper-btn", ".menu-card-delete",
  ".language-select-wrap", ".food-detail-back",
  ".food-detail-stepper-btn", ".food-detail-delete", ".food-detail-add", ".food-detail-favorite",
  ".card-favorite-btn", ".cart-item-card", ".favorites-card", ".favorites-tab",
  ".favorites-visit-btn", ".favorites-remove-btn", ".favorites-dish-add", ".favorites-details-btn",
  ".profile-reset-btn", ".profile-save-btn", ".profile-delete-btn",
  ".cart-quantity button", ".cart-remove", ".cart-clear", ".contact-card",
  ".cart-confirmation-cancel", ".cart-confirmation-confirm",
  ".about-feature-card", ".stat-card", ".global-state-action",
  ".auth-primary-btn", ".auth-secondary-btn", ".auth-play-btn", ".auth-back-link"
].join(", ");

const CARD_SELECTOR = [
  ".restaurant-card", ".directory-card", ".menu-card", ".menu-list-card",
  ".contact-card", ".cart-item-card", ".about-feature-card", ".stat-card", ".favorites-card"
].join(", ");

export function animateHover(element: Element | null, isHovered: boolean): void {
  if (prefersReducedMotion() || !element) return;
  if (element.className && typeof element.className === "string" && element.className.includes("-shimmer")) {
    return;
  }
  const isDropdownActive =
    element.getAttribute("aria-expanded") === "true" ||
    Boolean(element.querySelector('[aria-expanded="true"]'));
  const effectiveActive = Boolean(isHovered || isDropdownActive);
  const current = activeHoverAnimations.get(element);
  if (current) {
    current.cancel();
  }
  const isCard = element.matches(CARD_SELECTOR);
  const anim = runAnime(element, {
    scale: effectiveActive ? (isCard ? 1.008 : 1.025) : 1,
    y: effectiveActive ? (isCard ? -2 : -1) : 0,
    duration: effectiveActive ? 160 : 120,
    ease: "out(3)"
  });
  if (anim) {
    activeHoverAnimations.set(element, anim);
  }
}

export function bindHoverAnimations(): () => void {
  if (typeof document === "undefined") return () => {};
  const canAnimate = !prefersReducedMotion();
  document.documentElement.classList.toggle("has-anime", canAnimate);
  if (!canAnimate) return () => {};

  const onPointerOver = (event: PointerEvent) => {
    if (event.pointerType === "touch" || !(event.target instanceof Element)) return;
    const element = event.target.closest(HOVERABLE_SELECTOR);
    if (element && (!event.relatedTarget || !(event.relatedTarget instanceof Node) || !element.contains(event.relatedTarget))) {
      animateHover(element, true);
    }
  };

  const onPointerOut = (event: PointerEvent) => {
    if (event.pointerType === "touch" || !(event.target instanceof Element)) return;
    const element = event.target.closest(HOVERABLE_SELECTOR);
    if (element && (!event.relatedTarget || !(event.relatedTarget instanceof Node) || !element.contains(event.relatedTarget))) {
      animateHover(element, false);
    }
  };

  const onFocusIn = (event: FocusEvent) => {
    if (!(event.target instanceof Element)) return;
    const element = event.target.closest(HOVERABLE_SELECTOR);
    if (element) animateHover(element, true);
  };

  const onFocusOut = (event: FocusEvent) => {
    if (!(event.target instanceof Element)) return;
    const element = event.target.closest(HOVERABLE_SELECTOR);
    if (element) animateHover(element, false);
  };

  document.addEventListener("pointerover", onPointerOver);
  document.addEventListener("pointerout", onPointerOut);
  document.addEventListener("focusin", onFocusIn);
  document.addEventListener("focusout", onFocusOut);

  return () => {
    document.removeEventListener("pointerover", onPointerOver);
    document.removeEventListener("pointerout", onPointerOut);
    document.removeEventListener("focusin", onFocusIn);
    document.removeEventListener("focusout", onFocusOut);
    document.documentElement.classList.remove("has-anime");
  };
}
