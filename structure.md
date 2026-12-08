# Project Structure

Overview of every file in `e:\resto_qr_web` and the logic/content it holds.

## Root Files

- **`main.html`** — Single-page application shell containing the semantic HTML structure for all routes (`#top`, `#restaurants`, `#menu/<id>`, `#dish/<restaurantId>/<itemId>`, `#about`, `#cart`), global state screens (loading, error, maintenance), confirmation `<dialog>` modals, header/footer, and script/style links (`css/main.css`, `js/head-init.js`, `js/main.js`).
- **`dialog.html`** — Standalone reference/prototype markup and script for the "Clear your cart?" confirmation `<dialog>`.
- **`remove-item-dialog.html`** — Standalone reference/prototype markup and script for the "Remove this item?" confirmation `<dialog>`.
- **`PRODUCT.md`** — Product specification covering users, purpose, capabilities, constraints, and principles.
- **`restoqr_design_system.md`** — Design system documentation (light/dark color tokens, typography, spacing, elevation, radii, motion, and voice).
- **`structure.md`** — This file; documents the project file layout and responsibilities.

## Styles (`css/`)

- **`css/main.css`** — Complete application stylesheet extracted from `main.html`: light/dark CSS custom properties, typography, layout grids, header/footer, home/directory/menu/dish-detail/about/cart pages, banner carousel, inline menu cart stepper/delete controls, confirmation dialogs, responsive breakpoints (`1023px`, `767px`, `480px`), and RTL logical properties.

## JavaScript (`js/`)

- **`js/head-init.js`** — Synchronous `<head>` bootstrap script: reads saved theme (`restoqr_theme`) or system `prefers-color-scheme` to set `data-theme` and `<meta name="theme-color">` before first paint; reads saved language (`restoqr_language`) or `navigator.languages` to set `<html lang>` and `dir` (`rtl` for `ar`); configures `tailwind.theme`.
- **`js/main.js`** — Single entry-point loader injected in `main.html`; sequentially loads all JS modules (`async = false`) in dependency order.
- **`js/landing-page.js`** — Static seed dataset (`LANDING_PAGE_DATA`) and `window.RestoQRData.getLandingPageData()` provider (navigation, hero, statistics, restaurants, menus, directory config, about page, cart defaults, footer).
- **`js/i18n.js`** — Localization module (`window.RestoQRI18n`): language metadata (`en`, `ar`, `de`, `es`, `fr`, `ja`, `zh`), UI string dictionaries, `LANDING_PAGE_DATA` translations, browser language detection, `localStorage` persistence (`restoqr_language`), and `localizePageData()`.
- **`js/state.js`** — Shared runtime state variables (`basePageData`, `currentPageData`, `cartPageData`, `cartItems`, `directoryRestaurants`, `topRatedRestaurantsState`, `activeMenuData`, `activeFoodItem`, `activeLanguage`, etc.) plus shared helpers (`setSafeHref`, `uiStrings`, `activeLocale`, `roundCurrency`, `formatCurrency`, `createCartIcon`).
- **`js/cache.js`** — 1-hour TTL cache (`window.RestoQRCache`) backed by an in-memory `Map` + `localStorage` (`restoqr_cache_v1:*`) with automatic expiry invalidation, `invalidate()`, `invalidatePrefix()`, and `purgeExpired()`.
- **`js/error-reporter.js`** — Typed `RestoQRFetchError` (separating user-friendly copy from detailed developer diagnostics) and Sentry-ready `reportError()` (`window.RestoQRErrorReporter`) that logs structured diagnostics to console and forwards to `window.Sentry.captureException` when Sentry is connected.
- **`js/supabase-client.js`** — Supabase REST client (`window.RestoQRSupabase`) with `fetchTopRatedRestaurants({ limit, timeoutMs })` querying `public.restaurants` ordered by `rating DESC NULLS LAST` with offline, timeout, HTTP/PostgREST, JSON, and row-validation exception handling.
- **`js/animations.js`** — Animation layer wrapping Anime.js and `prefers-reduced-motion`: `initializeAnimationLibraries`, `animate`, `animateList`, `animateRoute`, `animateHover`, `animateDialog`, `animateStateContent`, `animateCartFeedback`, `animateHeader`, `animateFooterOnView`, and `bindHoverAnimations`.
- **`js/loading-animation-data.js`** — Bundled Lottie JSON (`window.RESTOQR_LOADING_LOTTIE`) generated from `assets/restoqr_loading.json` so `lottie-web` renders synchronously without `file://` XHR/CORS failures.
- **`js/app-state.js`** — Global screen state management (`setRoutePagesHidden`, `showLoading`, `hideLoading`, `showPageError`, `setMaintenanceMode`, `window.RestoQRUI`, Lottie loading animation setup, and error retry handler).
- **`js/theme.js`** — Theme management: `getSavedTheme`, `getPreferredTheme`, `syncThemeToggleAttributes`, `applyTheme` (updates `data-theme`, `<meta name="theme-color">`, `localStorage` `restoqr_theme`, and toggle icon animation), live `prefers-color-scheme` change listener, and `#theme-toggle` click handler.
- **`js/cart.js`** — Cart domain logic: `validateCartItem`, `createCartItem`, `updateCartBadge`, `renderCart`, `bindCartControls` (quantity +/-, item remove dialog, clear cart dialog), and cart mutation helpers (`addMenuItemToCart`, `setMenuItemCartQuantity`, `removeMenuItemFromCart`).
- **`js/home-about.js`** — Home and About page renderers: `createNavigationLink`, `renderNavigation`, `renderStatistics`, `createRestaurantCard`, `renderRestaurants`, `createAboutFeatureCard`, `createContactCard`, and `renderAboutPage`.
- **`js/directory.js`** — Restaurant directory logic: `createDirectoryRestaurantCard`, `renderSortOptions`, `updateDirectoryResults` (search + sort by name/rating/recent), `updateDirectorySort`, and `bindDirectoryControls`.
- **`js/menu.js`** — Restaurant menu and dish detail logic: category filter pills (`createMenuFilter`, `renderMenuFilters`), menu item cards with inline cart stepper and delete button (`getCartItemQuantity`, `createMenuCartControl`, `createMenuItemCard`, `updateMenuItems`), sliding banner carousel (`layoutBannerSlides`, `renderMenuBanner`, `setMenuBanner`, `renderMenuGallery`), embedded Google Map (`renderMenuPage`), `bindMenuControls`, and dish detail view (`createFoodIngredient`, `renderFoodDetailPage`, `bindFoodDetailControls`).
- **`js/app.js`** — Application orchestration: hash router (`updatePageRoute`), full page renderer (`renderLandingPage`), `syncCartItemsWithData`, `applyStaticTranslations`, `setLanguage`, `hashchange` listener, and `startApp` bootstrap.

## Assets (`assets/`)

- **`assets/restoqr_loading.json`** — Lottie JSON animation for the loading screen.
- **`assets/server-down.png`** — Illustration for the error state screen.
- **`assets/maintenance.png`** — Illustration for the maintenance state screen.
- **`assets/figma/`** — UI icons (`icon-1.svg`–`icon-6.svg`, `icon-cart-dark.svg`, `icon-qr-dark.svg`, `icon-qr-mobile-dark.svg`, `icon-sun.svg`), restaurant photos, menu banner photos, and dish images.
