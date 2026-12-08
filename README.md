<div align="center">

# 🍽️ RestoQR Web

**Every Local Menu, Easy to Browse.**

A fast, zero-framework, multi-language restaurant discovery & digital QR menu web application powered by **Vanilla JavaScript**, **Supabase (PostgreSQL RPCs, Auth & Edge Functions)**, **Anime.js**, and **Sharp**.

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](#)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](#)
[![JavaScript](https://img.shields.io/badge/JavaScript_ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](#)
[![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](#)
[![Languages](https://img.shields.io/badge/i18n-7_Languages_+_RTL-0ea5e9?style=for-the-badge)](#)
[![Theme](https://img.shields.io/badge/Theme-Light_%2F_Dark_%2F_Custom-6366f1?style=for-the-badge)](#)

[✨ Features](#-core-features) • [🏗️ Architecture](#️-system-architecture) • [⚡ Engineering Deep Dives](#-advanced-engineering-techniques) • [📸 Screenshots](#-screenshots) • [🚀 Getting Started](#-getting-started)

</div>

---

## ✨ Core Features

| Area | Highlights |
| :--- | :--- |
| **🏠 Discovery & Directory** | Featured top-rated restaurants on Home, full searchable & sortable restaurant directory, live **Open / Closed** badges, ratings, and direct Google Maps links. |
| **📖 Interactive Restaurant Menus** | Category pills, dedicated **Offers** filter, promotional banner carousel with spring dot indicators, **Grid & List** view modes (persisted per user), dish detail pages, and timed discounts. |
| **🎨 Per-Restaurant Custom Themes** | Restaurants can define custom brand palettes (`menu.theme`) that dynamically skin the menu & dish detail pages while preserving Light/Dark mode contrast, golden stars, and red favorite hearts. |
| **⭐ Ratings & Reviews** | 5-star interactive rating picker, live review composer, edit/delete for your own reviews, owner-first sorting from the database, and draft preservation if prompted to log in. |
| **❤️ Synced Favorites & 🛒 Order Cart** | Save favorite restaurants and dishes synced to Supabase for logged-in accounts; plan orders with a multi-item cart, live discount calculations, and quantity controls. |
| **🔐 Full Authentication Suite** | Email/Password, two-step **Google OAuth** profile completion, Guest browsing mode, Forgot/Reset Password with 4-digit OTP auto-submit, and full Profile & Account Deletion management. |
| **🌍 7 Languages + Native RTL** | Seamless instant switching between **English, العربية (RTL), Deutsch, Español, Français, 日本語, and 中文** with localized formatting and Western numerals (`ar-EG-u-nu-latn`). |
| **📱 Responsive & Animated UI** | Tailored Desktop, Tablet, and Mobile layouts, Lottie loading indicator, shimmer skeleton loaders, Anime.js micro-interactions, and a sliding active navigation indicator. |

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    UI["Browser SPA (main.html + js/*.js)"] --> Cache["2-Tier Cache (Memory Map + localStorage TTL)"]
    Cache -->|Cache Hit| UI
    Cache -->|Cache Miss| Client["Supabase Client (js/supabase-client.js)"]
    Client -->|"Single RPC: get_restaurant_details"| PG[("PostgreSQL + Indexes")]
    Client -->|"Paginated Search & Sort"| PG
    Client -->|"Auth & OAuth"| Auth["Supabase Auth"]
    Client -->|"OTP & Account Ops"| Edge["Supabase Edge Functions"]
    UI -->|"Batched Events"| Analytics["Smart Analytics (js/analytics.js)"]
    Analytics --> PG
    UI -->|"Local Dev / Build"| Sharp["Sharp WebP Pipeline (server.mjs / optimize-images.mjs)"]
```

---

## ⚡ Advanced Engineering Techniques

Click any section below to explore how each subsystem is engineered under the hood.

<details>
<summary><strong>🔍 1. Search, Filtering & Sorting Engine</strong> — <code>600ms</code> debounce, <code>AbortController</code>, sequence guards</summary>

<br>

- **Debounced Server-Side Queries**: Both the Restaurant Directory (`js/directory.js`) and Restaurant Menu (`js/menu.js`) debounce user keystrokes (`600ms`) before hitting Supabase, eliminating unnecessary queries while typing.
- **In-Flight Request Cancellation (`AbortController`)**: Every new search, category switch, sort change, or page turn aborts the previous in-flight `fetch` request across dedicated controllers (`directoryAbortController`, `menuAbortController`, `menuBundleAbortController`, `menuBannersAbortController`, `menuCommentsAbortController`).
- **Race-Condition Immunity**: Even if an aborted response resolves late, monotonic request-sequence counters ensure stale responses can never overwrite fresher UI state.
- **Persistent Layout Preferences**: Grid/List layout choices are stored in `localStorage` (`RestoQRLayoutPrefs`) and synchronized across restaurant menus without layout flicker.

</details>

<details>
<summary><strong>⚡ 2. Data Fetching, Single-RPC Bundling & 2-Tier Caching</strong> — <code>get_restaurant_details</code>, tiered TTLs, error envelopes</summary>

<br>

- **Single-Round-Trip Menu Hydration**: Opening a restaurant calls a single PostgreSQL RPC (`get_restaurant_details`) that returns restaurant metadata, `opens_at`/`closes_at`/`is_open_now`, `server_now`, custom `menu.theme`, categories, active banners, offers, initial menu items, and reviews (with the logged-in user's review prioritized first) in one network hop.
- **Structured Error Envelope**: RPC responses use a standardized `{ ok: true, data }` / `{ ok: false, error }` contract wired into `js/error-reporter.js` (Sentry-ready) with graceful UI fallbacks.
- **2-Tier TTL Cache (`js/cache.js`)**:
  - **L1 In-Memory `Map`** for zero-parse instant reads during SPA navigation.
  - **L2 `localStorage`** persistence across reloads with safe fallback in private browsing / quota limits.
  - **Smart Tiered TTLs**:
    - `1 minute` — Menu items & offer prices (high freshness).
    - `10 minutes` — Restaurant details, categories, banners, and reviews.
    - `30 minutes` — Featured restaurants on the Home page.
  - **Targeted Prefix Invalidation**: Mutations (e.g., posting/editing/deleting a review) invalidate only the affected cache keys via `invalidatePrefix(...)`.

</details>

<details>
<summary><strong>🔐 3. Authentication, OTP Cooldowns & Account Protection</strong> — Two-step OAuth, progressive rate-limiting, draft preservation</summary>

<br>

- **Three Session States**: Full Customer Account, Guest Mode (`isGuest`), and Logged Out.
- **Shared Account-Gating Dialog**: Attempting to **post a review** or **favorite a restaurant/dish** while logged out or browsing as a guest opens a unified, localized login modal (`openAccountLoginDialog`) that adapts its icon and copy to the trigger.
- **Seamless Return & Draft Preservation**:
  - Redirecting to `#login` saves the exact return route (`saveAuthReturnRoute`).
  - If triggered from the review composer, the user's star rating and typed comment are saved in `sessionStorage` (`savePendingReviewDraft`) and automatically restored after sign-in.
- **Two-Step Google OAuth**: New Google sign-ins without a phone number are automatically routed to `#complete-profile` to finish onboarding cleanly.
- **Auto-Submitting 4-Digit OTP + Progressive Cooldowns**:
  - Entering or pasting the 4th OTP digit automatically submits verification via Supabase Edge Functions (`send-otp-email`, `verify-otp-code`, `change-password`).
  - Resend button enforces progressive cooldown tiers (`30s → 30s → 60s → 60s → 120s → 180s`) to prevent abuse while giving clear countdown feedback.

</details>

<details>
<summary><strong>⏱️ 4. Live Open/Closed Status & 4-Layer Timed Offer Expiry</strong> — Zero polling, server clock sync</summary>

<br>

- **Server Clock Skew Synchronization (`syncServerClock`)**: Every bundle response includes PostgreSQL's `server_now`, letting the client calculate `serverOffsetMs` so countdowns and expirations never drift due to wrong device clocks.
- **4-Layer Live Expiry**:
  1. **Database-level filtering** in SQL RPCs.
  2. **Client-side hydration pruning** (`pruneExpiredOfferList`, `pruneExpiredDishList`, `pruneExpiredBannerList`).
  3. **Exact event-driven `setTimeout` scheduling** for the next upcoming expiration timestamp (no `setInterval` polling!).
  4. **Visibility-change reconciliation** when the user returns to a backgrounded browser tab.
- **Live Open / Closed Transitions**: `getNextRestaurantHoursTransitionMs()` schedules exact transitions at `opens_at` and `closes_at` (including overnight schedules) and updates badges live across Home, Directory, and Menu pages.

</details>

<details>
<summary><strong>🎨 5. Dynamic Per-Restaurant Theming & Motion System</strong> — CSS custom properties, Anime.js, Lottie</summary>

<br>

- **Scoped Theme Injection (`js/theme.js`)**: Applying a restaurant's `menu.theme` overrides CSS custom properties (`--brand`, `--brand-strong`, surfaces, accents) on menu & dish detail routes, and cleanly resets on route leave—including on cached fast-path re-entry.
- **Intentional Semantic Invariants**: Favorite hearts always remain crimson (`var(--heart-active)`) and rating stars remain golden regardless of custom restaurant themes.
- **Micro-Interactions (`js/animations.js`)**: Powered by Anime.js with spring-eased sliding header navigation indicators, banner dot animations, favorite heart pop physics, card hover glow borders, and full `prefers-reduced-motion` support.

</details>

<details>
<summary><strong>📊 6. Smart Batched Analytics with Pre-Sync Cancellation</strong> — Noise-free restaurant insights</summary>

<br>

- **Session Batching (`js/analytics.js`)**: Aggregates menu views, item views, favorite counts (`favorite_restaurant_counts`, `favorite_item_counts`), and cart interactions before syncing to Supabase.
- **Pre-Sync Cancellation**: If a diner taps favorite and immediately unfavorites—or adds an item to the cart and removes it before the batch flushes—`cancelRestaurantFavorite`, `cancelDishFavorite`, `cancelItemAddToCart`, and `cancelOfferAddToCart` cancel the pending event cleanly so restaurant owners get accurate, noise-free metrics.

</details>

<details>
<summary><strong>🌍 7. Internationalization (7 Languages + Native RTL)</strong> — Instant switching, logical CSS, localized digits</summary>

<br>

- **7 Full Locales (`js/i18n.js`)**: English (`en`), Arabic (`ar`), German (`de`), Spanish (`es`), French (`fr`), Japanese (`ja`), and Chinese (`zh`).
- **True RTL Architecture**: Switching to Arabic flips `document.documentElement.dir = "rtl"`, mirrors directional icons/arrows, applies `dir="auto"` on user-generated content and inputs, and formats numbers with Western digits (`ar-EG-u-nu-latn`) for clean pricing and ratings.

</details>

<details>
<summary><strong>🖼️ 8. Image Optimization Pipeline</strong> — On-the-fly & static WebP conversion</summary>

<br>

- **Local Dev Server (`server.mjs`)**: Intercepts image requests with `?w=...&q=...` query parameters and serves cached, resized **WebP** images via `sharp`.
- **Static Hosting Build (`scripts/optimize-images.mjs`)**: Pre-converts assets into optimized `.webp` files for zero-backend deployments on **Firebase Hosting** or **GitHub Pages**.

</details>

---

## 📸 Screenshots

> **Tip:** Drop your captured screenshots into `docs/screenshots/` using the filenames below and GitHub will render the entire gallery automatically!

### 🖥️ Desktop Experience (Light & Dark Mode)

| Home Page (Light Mode) | Restaurant Menu + Custom Theme (Dark Mode) |
| :---: | :---: |
| ![Home Page Light](docs/screenshots/home-light.png) | ![Menu Page Dark](docs/screenshots/menu-dark.png) |

| Restaurant Directory & Live Search | Dish Detail & Timed Offer View |
| :---: | :---: |
| ![Restaurants Directory](docs/screenshots/directory.png) | ![Dish Detail](docs/screenshots/dish-detail.png) |

<details>
<summary><strong>📱 View More Screenshots — Auth Flows, About Page, Mobile & RTL Views</strong></summary>

<br>

| About Page & Feature Cards | Ratings, Reviews & Login Prompt Dialog |
| :---: | :---: |
| ![About Page](docs/screenshots/about.png) | ![Reviews and Dialog](docs/screenshots/reviews-dialog.png) |

| Authentication & OTP Verification | Mobile Responsive & Arabic RTL View |
| :---: | :---: |
| ![Auth Page](docs/screenshots/auth.png) | ![Mobile RTL](docs/screenshots/mobile-rtl.png) |

</details>

---

## 📁 Project Structure

```text
resto_qr_web/
├── index.html                  # Entry redirect / shell
├── main.html                   # Single-page application markup (all routes & dialogs)
├── server.mjs                  # Local dev server with Sharp WebP image optimization
├── package.json                # Scripts & Sharp dev dependency
├── css/
│   └── main.css                # Complete design system, Light/Dark themes, RTL & responsive rules
├── js/
│   ├── head-init.js            # Early theme/direction bootstrap (prevents FOUC)
│   ├── i18n.js                 # 7-language dictionary & locale formatters
│   ├── state.js                # Global runtime state & active route references
│   ├── cache.js                # 2-tier Memory + localStorage TTL cache & layout prefs
│   ├── supabase-client.js      # RPCs, Auth, Edge Functions, server clock & expiry helpers
│   ├── error-reporter.js       # Structured error normalization & telemetry hook
│   ├── analytics.js            # Batched analytics with pre-sync event cancellation
│   ├── theme.js                # Dynamic per-restaurant menu theming & dark mode toggle
│   ├── animations.js           # Anime.js transitions, springs & dialog animations
│   ├── app-state.js            # Lottie loading screen, error & maintenance states
│   ├── favorites.js            # Restaurant & dish favorites synced with Supabase
│   ├── cart.js                 # Order cart state, quantity controls & dialogs
│   ├── home-about.js           # Home featured grid, About cards & live open/closed timers
│   ├── directory.js            # Debounced restaurant search, sort & pagination
│   ├── menu.js                 # Menu hydration, banners, offers, dish detail & reviews
│   ├── auth.js                 # Login, Sign Up, Google OAuth, OTP & Profile management
│   └── app.js                  # Hash router, header/mobile nav & app initialization
├── scripts/
│   └── optimize-images.mjs     # Static WebP build optimizer for Firebase / GitHub Pages
└── assets/                     # Optimized WebP images, SVG icons & Lottie JSON
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) **v18+**

### 1. Clone & Install
```bash
git clone https://github.com/<your-username>/resto_qr_web.git
cd resto_qr_web
npm install
```

### 2. Run Locally (with Live Image Optimization)
```bash
npm start
```
Open **`http://localhost:3000/main.html`** in your browser.

### 3. Pre-Optimize Images for Static Hosting (Firebase Hosting / GitHub Pages)
```bash
npm run optimize:images
```
Then deploy the static root (`index.html`, `main.html`, `css/`, `js/`, `assets/`) directly to **Firebase Hosting**, **GitHub Pages**, **Cloudflare Pages**, or **Netlify**.

---

<div align="center">

Built with care for fast, effortless dining discovery — **RestoQR © 2026**

</div>
