"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LANGUAGES, SUPPORTED_LANGUAGES } from "@/i18n";
import { useI18n } from "@/providers/I18nProvider";
import { useTheme } from "@/providers/ThemeProvider";
import { useCart } from "@/providers/CartProvider";
import { useFavorites } from "@/providers/FavoritesProvider";
import { useAuth, isAuthPath } from "@/providers/AuthProvider";
import { formatNumber } from "@/lib/formatters";
import { animateDropdownOpen, animateHover, animateThemeIcon } from "@/lib/animations";
import type { Locale } from "@/i18n/types";

function SlidingNav({
  id,
  className,
  ariaLabel,
  activeLinkId,
  links
}: {
  id: string;
  className: string;
  ariaLabel: string;
  activeLinkId: "home" | "restaurants" | "about" | null;
  links: Array<{ id: "home" | "restaurants" | "about"; label: string; href: string }>;
}) {
  const navRef = useRef<HTMLElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const hasPositionedRef = useRef(false);

  const syncIndicator = useCallback((instant = false) => {
    const nav = navRef.current;
    const indicator = indicatorRef.current;
    if (!nav || !indicator) return;

    const activeLink = nav.querySelector('a[aria-current="page"]') as HTMLElement | null;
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

    if (instant || !hasPositionedRef.current || indicator.style.opacity === "0" || !indicator.style.width) {
      indicator.classList.add("is-instant");
      indicator.style.width = `${width}px`;
      indicator.style.transform = `translate3d(${offsetX}px, 0, 0)`;
      indicator.style.opacity = "1";
      void indicator.offsetWidth;
      indicator.classList.remove("is-instant");
      hasPositionedRef.current = true;
    } else {
      indicator.classList.remove("is-instant");
      indicator.style.width = `${width}px`;
      indicator.style.transform = `translate3d(${offsetX}px, 0, 0)`;
      indicator.style.opacity = "1";
    }
  }, []);

  useLayoutEffect(() => {
    syncIndicator(false);
  }, [activeLinkId, links, syncIndicator]);

  useEffect(() => {
    const onResize = () => syncIndicator(true);
    window.addEventListener("resize", onResize);
    void document.fonts?.ready?.then(() => syncIndicator(true));
    return () => window.removeEventListener("resize", onResize);
  }, [syncIndicator]);

  return (
    <nav ref={navRef} className={`${className} has-nav-indicator`} id={id} aria-label={ariaLabel}>
      {links.map((link) => (
        <Link
          key={link.id}
          href={link.href}
          aria-current={activeLinkId === link.id ? "page" : undefined}
        >
          {link.label}
        </Link>
      ))}
      <span ref={indicatorRef} className="nav-active-indicator is-instant" aria-hidden="true" />
    </nav>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { language, meta, ui, page, auth, setLanguage } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { totalCount: cartCount } = useCart();
  const { totalCount: favCount } = useFavorites();
  const { user, setLogoutDialogOpen } = useAuth();

  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [authMenuOpen, setAuthMenuOpen] = useState(false);
  const langWrapRef = useRef<HTMLDivElement | null>(null);
  const langMenuRef = useRef<HTMLDivElement | null>(null);
  const authWrapRef = useRef<HTMLDivElement | null>(null);
  const authBtnRef = useRef<HTMLButtonElement | null>(null);
  const authMenuRef = useRef<HTMLDivElement | null>(null);
  const themeBtnRef = useRef<HTMLButtonElement | null>(null);

  const isCart = pathname === "/cart";
  const isFavorites = pathname === "/favorites";
  const isProfile = pathname === "/profile";
  const isAuth = isAuthPath(pathname);
  const isDirectoryOrMenu =
    pathname === "/restaurants" || pathname.startsWith("/menu/") || pathname.startsWith("/dish/");
  const isAbout = pathname === "/about";

  const activeLinkId: "home" | "restaurants" | "about" | null =
    isCart || isFavorites || isProfile || isAuth
      ? null
      : isDirectoryOrMenu
        ? "restaurants"
        : isAbout
          ? "about"
          : "home";

  const navLinks: Array<{ id: "home" | "restaurants" | "about"; label: string; href: string }> = [
    { id: "home", label: page.nav.home || "Home", href: "/" },
    { id: "restaurants", label: page.nav.restaurants || "Restaurants", href: "/restaurants" },
    { id: "about", label: page.nav.about || "About", href: "/about" }
  ];

  // Close dropdowns on outside click, Escape, or route change
  useEffect(() => {
    setLangMenuOpen(false);
    setAuthMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (langWrapRef.current && !langWrapRef.current.contains(target)) {
        setLangMenuOpen(false);
      }
      if (authWrapRef.current && !authWrapRef.current.contains(target)) {
        setAuthMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLangMenuOpen(false);
        setAuthMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const handleSelectLanguage = async (code: Locale) => {
    setLangMenuOpen(false);
    await setLanguage(code, { persist: true });
  };

  useEffect(() => {
    animateHover(langWrapRef.current, langMenuOpen);
    if (langMenuOpen) {
      animateDropdownOpen(langMenuRef.current);
    }
  }, [langMenuOpen]);

  useEffect(() => {
    animateHover(authBtnRef.current, authMenuOpen);
    if (authMenuOpen) {
      animateDropdownOpen(authMenuRef.current);
    }
  }, [authMenuOpen]);

  const handleThemeToggle = () => {
    toggleTheme();
    const icon = themeBtnRef.current?.querySelector(
      theme === "light" ? ".theme-icon-sun" : ".theme-icon-moon"
    );
    animateThemeIcon(icon || null);
  };

  const isAuthenticated = Boolean(user && !user.isGuest);
  const isGuest = Boolean(user && user.isGuest);

  const authBtnClass =
    "header-auth-btn" +
    (isAuthenticated ? " is-authenticated" : "") +
    (isGuest ? " is-guest" : "") +
    (authMenuOpen ? " is-open" : "");

  const favAriaLabel =
    favCount > 0 && typeof ui.favoritesCountAria === "function"
      ? ui.favoritesCountAria(formatNumber(favCount, meta.locale))
      : ui.favoritesAriaLabel || "Favorites";

  const cartAriaLabel =
    typeof ui.cartAriaLabel === "function"
      ? ui.cartAriaLabel(page.cart.label, cartCount)
      : `${page.cart.label}, ${cartCount}`;

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label={ui.homeAriaLabel || "RestoQR home"}>
          <span className="brand-mark" aria-hidden="true">
            <img className="qr-desktop qr-light" src="/assets/figma/icon-3.svg" width={20} height={20} alt="" />
            <img className="qr-desktop qr-dark" src="/assets/figma/icon-qr-dark.svg" width={20} height={20} alt="" />
            <img className="qr-mobile qr-light" src="/assets/figma/icon-6.svg" width={16} height={16} alt="" />
            <img className="qr-mobile qr-dark" src="/assets/figma/icon-qr-mobile-dark.svg" width={16} height={16} alt="" />
          </span>
          <span className="brand-copy">
            <span className="brand-name">{page.brand.name || "RestoQR"}</span>
            <span className="brand-tagline">{page.brand.headerTagline}</span>
          </span>
        </Link>

        <SlidingNav
          id="desktop-navigation"
          className="desktop-nav"
          ariaLabel={ui.mainNavAriaLabel || "Main navigation"}
          activeLinkId={activeLinkId}
          links={navLinks}
        />

        <div className="header-actions">
          <div ref={langWrapRef} className="language-select-wrap" id="language-select-wrap">
            <button
              className={`language-trigger${langMenuOpen ? " is-open" : ""}`}
              id="language-select"
              type="button"
              aria-label={ui.languageAriaLabel || "Select language"}
              aria-haspopup="menu"
              aria-expanded={langMenuOpen}
              onClick={() => {
                setAuthMenuOpen(false);
                setLangMenuOpen((prev) => !prev);
              }}
            >
              <span className="material-symbols-outlined" aria-hidden="true">translate</span>
              <span className="language-code" id="language-code">{meta.shortLabel}</span>
            </button>
            <div
              ref={langMenuRef}
              className="header-auth-menu language-dropdown-menu"
              id="language-dropdown-menu"
              role="menu"
              aria-labelledby="language-select"
              hidden={!langMenuOpen}
            >
              {SUPPORTED_LANGUAGES.map((code) => {
                const langMeta = LANGUAGES[code];
                const isSelected = code === language;
                return (
                  <button
                    key={code}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    className={`header-auth-menu-item language-menu-item${isSelected ? " is-selected" : ""}`}
                    onClick={() => void handleSelectLanguage(code)}
                  >
                    <img
                      className="language-flag-icon"
                      src={langMeta.flagSrc}
                      alt=""
                      width={18}
                      height={14}
                      aria-hidden="true"
                    />
                    <span className="language-menu-native">{langMeta.nativeName}</span>
                    <span className="language-menu-code">{langMeta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            ref={themeBtnRef}
            className="icon-button"
            id="theme-toggle"
            type="button"
            aria-label={theme === "dark" ? ui.switchToLight : ui.switchToDark}
            aria-pressed={theme === "dark"}
            onClick={handleThemeToggle}
          >
            <img className="theme-icon theme-icon-moon" src="/assets/figma/icon-5.svg" width={20} height={20} alt="" />
            <img className="theme-icon theme-icon-sun" src="/assets/figma/icon-sun.svg" width={20} height={20} alt="" />
          </button>

          <Link
            className={`icon-button header-favorites-btn${favCount > 0 ? " has-favorites" : ""}${isFavorites ? " is-active" : ""}`}
            id="header-favorites-btn"
            href="/favorites"
            aria-label={favAriaLabel}
            aria-current={isFavorites ? "page" : undefined}
          >
            <svg className="heart-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M12 20.65l-1.35-1.23C5.4 14.66 2 11.57 2 7.8 2 4.72 4.42 2.3 7.5 2.3c1.74 0 3.41.81 4.5 2.09 1.09-1.28 2.76-2.09 4.5-2.09 3.08 0 5.5 2.42 5.5 5.5 0 3.77-3.4 6.86-8.65 11.63L12 20.65z" />
            </svg>
          </Link>

          <Link className="cart-link" id="cart-link" href="/cart" aria-label={cartAriaLabel}>
            <img className="cart-icon" src="/assets/figma/icon-2.svg" width={16} height={16} alt="" />
            <img className="cart-icon-dark" src="/assets/figma/icon-cart-dark.svg" width={16} height={16} alt="" />
            <span id="cart-label">{page.cart.label}</span>
            <span className="cart-count" id="cart-count" aria-hidden="true">
              {formatNumber(cartCount, meta.locale)}
            </span>
          </Link>

          <div ref={authWrapRef} className="header-auth-wrap" id="header-auth-wrap">
            <button
              ref={authBtnRef}
              className={authBtnClass}
              id="header-auth-btn"
              type="button"
              aria-label={user ? user.fullName || user.firstName : auth.signInBtn || "Login"}
              aria-haspopup={user ? "menu" : undefined}
              aria-expanded={user ? authMenuOpen : false}
              onClick={() => {
                if (!user) {
                  router.push("/login");
                  return;
                }
                setLangMenuOpen(false);
                setAuthMenuOpen((prev) => !prev);
              }}
            >
              <span className="material-symbols-outlined header-auth-icon" id="header-auth-icon" aria-hidden="true">
                {user ? "person" : "login"}
              </span>
              <span className="header-auth-label" id="header-auth-label">
                {user ? user.firstName : auth.signInBtn || "Login"}
              </span>
            </button>

            <div
              ref={authMenuRef}
              className="header-auth-menu"
              id="header-auth-menu"
              role="menu"
              aria-labelledby="header-auth-btn"
              hidden={!authMenuOpen || !user}
            >
              {isAuthenticated && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    className="header-auth-menu-item"
                    onClick={() => {
                      setAuthMenuOpen(false);
                      router.push("/profile");
                    }}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">person</span>
                    <span>{auth.profileMenuLabel || "Profile"}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="header-auth-menu-item is-danger"
                    onClick={() => {
                      setAuthMenuOpen(false);
                      setLogoutDialogOpen(true);
                    }}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">logout</span>
                    <span>{auth.logoutMenuLabel || "Logout"}</span>
                  </button>
                </>
              )}
              {isGuest && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    className="header-auth-menu-item"
                    onClick={() => {
                      setAuthMenuOpen(false);
                      router.push("/login");
                    }}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">login</span>
                    <span>{auth.signInBtn || "Login"}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="header-auth-menu-item is-danger"
                    onClick={() => {
                      setAuthMenuOpen(false);
                      setLogoutDialogOpen(true);
                    }}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">logout</span>
                    <span>{auth.logoutMenuLabel || "Logout"}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <SlidingNav
        id="mobile-navigation"
        className="mobile-nav"
        ariaLabel={ui.mobileNavAriaLabel || "Mobile navigation"}
        activeLinkId={activeLinkId}
        links={navLinks}
      />
    </header>
  );
}
