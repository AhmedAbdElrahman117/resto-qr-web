<div align="center">

# 🍽️ RestoQR Web

**Every Local Menu, Easy to Browse.**

A fast, zero-bundler, multi-language restaurant discovery & digital QR menu web application engineered with **Vanilla ES6+ JavaScript**, **Supabase (PostgreSQL RPCs, Auth & Edge Functions)**, a **Custom CSS Design System**, **Self-Hosted Anime.js v4 & Lottie Web**, **Defense-in-Depth Security**, and **Sharp**.

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](#)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](#)
[![JavaScript](https://img.shields.io/badge/JavaScript_ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](#)
[![Security](https://img.shields.io/badge/Security-Hardened_CSP_%2B_RLS-dc2626?style=for-the-badge)](#️-security--defense-in-depth)
[![Supabase](https://img.shields.io/badge/Supabase_v2-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](#)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL_RPCs-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](#)
[![Node.js](https://img.shields.io/badge/Node.js_18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](#)
[![Sharp](https://img.shields.io/badge/Sharp_WebP-99CC00?style=for-the-badge&logo=sharp&logoColor=black)](#)

[✨ Features](#-core-features) • [🛡️ Security](#️-security--defense-in-depth) • [🧰 Tech Stack](#-tech-stack-libraries--tools) • [🏗️ Architecture](#️-system-architecture) • [⚡ Deep Dives](#-advanced-engineering-techniques) • [📸 Screenshots](#-screenshots) • [🚀 Getting Started](#-getting-started)

</div>

---

## ✨ Core Features

| Area | Highlights |
| :--- | :--- |
| **🏠 Discovery & Directory** | Featured top-rated restaurants on Home, full searchable & sortable restaurant directory, live **Open / Closed** badges, ratings, and direct Google Maps links. |
| **📖 Interactive Restaurant Menus** | Category pills, dedicated **Offers** filter with real total original vs. offer pricing, diagonal **red corner discount ribbons**, promotional banner carousel with spring dots, **Grid & List** view modes (persisted per user), dish detail pages, and timed discounts. |
| **🎨 Per-Restaurant Custom Themes** | Restaurants can define custom brand palettes (`menu.theme`) that dynamically skin the menu & dish detail pages while preserving Light/Dark mode contrast, golden stars, and red favorite hearts. |
| **⭐ Ratings & Reviews** | 5-star interactive rating picker, live review composer, edit/delete for your own reviews, owner-first sorting from PostgreSQL, privacy-scoped customer phone storage, and automatic draft preservation when prompted to log in. |
| **❤️ Synced Favorites & 🛒 Order Cart** | Save favorite restaurants and dishes synced to Supabase for logged-in accounts; plan orders with a multi-item cart, live discount calculations, and quantity controls. |
| **🔐 Full Authentication Suite** | Email/Password (8+ char minimum), two-step **Google OAuth** profile completion, Guest browsing mode with account-gated reviews & favorites, hardened Forgot/Reset Password with hashed 4-digit OTP + single-use reset tokens, and full Profile & Account Deletion management. |
| **🛡️ Defense-in-Depth Security** | Audited against the **Top 20 Web Threats (2024–2026)**: strict `script-src 'self'` CSP, zero third-party script CDNs, column-level PII isolation, atomic OTP brute-force lockout, DNS-verified SSRF protection, and full production security headers (`firebase.json`). |
| **🌍 7 Languages + Native RTL** | Instant switching between **English, العربية (RTL), Deutsch, Español, Français, 日本語, and 中文** with localized formatting and Western numerals (`ar-EG-u-nu-latn`). |
| **📱 Responsive & Animated UI** | Tailored Desktop, Tablet, and Mobile layouts, Lottie loading indicator, shimmer skeleton loaders, Anime.js micro-interactions, and a sliding active navigation indicator. |

---

## 🧰 Tech Stack, Languages, Libraries & Tools

| Category | Technologies & Versions | Role in RestoQR |
| :--- | :--- | :--- |
| **Frontend Languages** | **HTML5**, **CSS3** (Custom Properties, Logical Properties, Grid/Flexbox), **JavaScript (ES6+)** | Zero-bundler Single-Page Application (`index.html` + modular `js/*.js`) with hash routing and instant load times. |
| **Styling & Design System** | **Custom CSS Design System** (`css/main.css`) | Light & Dark theme tokens, custom per-restaurant menu theming, red discount ribbons, responsive breakpoints, and full RTL mirroring (zero runtime CSS-in-JS or CDN compilers). |
| **Backend & Database** | **Supabase JS SDK `v2.120.0`** (self-hosted), **PostgreSQL** (RPCs, Indexes, RLS, Column-Level Grants), **Supabase Auth**, **Supabase Edge Functions** (Deno/TS) | Single-call menu bundling (`get_restaurant_details`), paginated search/sort, Email & Google OAuth, and hardened serverless OTP/password/account endpoints. |
| **Motion & Loading** | **Anime.js `v4.3.6`** (self-hosted), **Lottie Light `v5.13.0`** (self-hosted) | Spring-eased UI transitions, sliding nav bar, heart pop physics, modal animations, and expression-free SVG vector loading screen (`assets/restoqr_loading.json`). |
| **Security & Headers** | **Strict CSP (`script-src 'self'`)**, **`firebase.json`**, **`server.mjs`**, **`SECURITY_PLAN.md`** | Zero third-party script execution, HSTS, clickjacking protection (`DENY` + `frame-ancestors 'none'`), COOP/CORP isolation, DNS-verified SSRF & path-traversal defenses. |
| **Typography & Icons** | **Google Fonts** (`Red Hat Text`, `Instrument Sans`, `Red Hat Mono`, `Cairo`) + **Material Symbols Outlined** | Expressive headings, clean UI copy, tabular monospace pricing/OTP digits, crisp Arabic typography, and vector icons. |
| **Image Pipeline & Tooling** | **Node.js `v18+`** (ESM HTTP server `server.mjs`), **Sharp `^0.35.6`**, **`scripts/optimize-images.mjs`** | On-the-fly WebP resizing with SSRF protection & 1-hour LRU/TTL cache in dev, plus static pre-build WebP optimization for Firebase Hosting / GitHub Pages. |
| **Browser Platform APIs** | `Fetch API`, `AbortController`, `localStorage`, `sessionStorage`, `Intl.NumberFormat`, `Intl.DateTimeFormat`, `<dialog>` | Request cancellation, 2-tier caching, draft/route persistence, locale-aware numbers/timezones, and accessible native modals. |

---

## 🛡️ Security & Defense-in-Depth

RestoQR Web was audited and hardened against the **Top 20 Website Security Threats of 2024–2026** (OWASP Top 10, OWASP API Security Top 10, and modern supply-chain / auth / SSRF vectors). See the complete threat matrix, danger ratings, and attack-test results in [**`SECURITY_PLAN.md`**](SECURITY_PLAN.md).

| Layer | Implemented Protections |
| :--- | :--- |
| **🔑 Auth & Password Reset** | Single-use 64-hex `reset_token` (SHA-256 hashed, `10 min` TTL, atomic `consume_reset_token`, kept in memory only); CSPRNG 4-digit OTPs (`crypto.getRandomValues`) stored as salted SHA-256 hashes; atomic row-locked **5-attempt lockout** (`verify_otp_attempt`); `20s` cooldown + `5/hr` send cap; `8–72` char password enforcement across all 7 languages. |
| **🗄️ Database, RLS & Privacy** | RLS enabled on **100% of `public` tables (17/17)**; revoked `get_user_by_email` from `anon`/`authenticated` (replaced with minimal `get_account_providers`); column-level `SELECT` on `public.comments` hiding `guest_id` and `user_phone` from public reads; `user_phone` scoped privately to comment authors & restaurant owners; server-side review rate limit (`5/hr`) and `CHECK` constraints. |
| **🧩 Supply Chain & XSS** | Zero third-party JS CDNs (removed `cdn.tailwindcss.com` and external script CDNs); pinned vendor libraries self-hosted under `js/vendor/` (`anime.umd.min.js`, expression-free `lottie_light.min.js`, `supabase.umd.js`); zero `innerHTML`/`eval` sinks; strict `Content-Security-Policy` with `script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`. |
| **🌐 Server, SSRF & Headers** | DNS-verified HTTPS-only host allowlist on `/api/image` blocking all private/loopback/link-local/IPv6-mapped IPs, `redirect: "error"`, `image/*` check, `8 MB` & `40M`-pixel Sharp decompression-bomb limits; strict static file allowlist blocking dotfiles/traversal; production `firebase.json` + `server.mjs` headers (`HSTS`, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `COOP`, `CORP`, `nosniff`, `Permissions-Policy`). |

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    UI["Browser SPA (index.html + js/*.js)"] --> Cache["2-Tier Cache (Memory Map + localStorage TTL)"]
    Cache -->|Cache Hit| UI
    Cache -->|Cache Miss| Client["Supabase Client (js/supabase-client.js)"]
    Client -->|"Single RPC: get_restaurant_details"| PG[("PostgreSQL + Indexes")]
    Client -->|"Paginated Search & Sort"| PG
    Client -->|"Email / Google OAuth"| Auth["Supabase Auth"]
    Client -->|"OTP & Account Ops"| Edge["Supabase Edge Functions"]
    UI -->|"Batched Events"| Analytics["Smart Analytics (js/analytics.js)"]
    Analytics --> PG
    UI -->|"Dev / Static Build"| Sharp["Sharp WebP Pipeline (server.mjs / optimize-images.mjs)"]
```

---

## ⚡ Advanced Engineering Techniques

Click any section below to inspect how each subsystem is engineered under the hood.

<details>
<summary><strong>🔍 1. Search, Filtering & Sorting Engine</strong> — <code>600ms</code> debounce, <code>AbortController</code>, sequence guards</summary>

<br>

- **Debounced Server-Side Queries**: Both the Restaurant Directory (`js/directory.js`) and Restaurant Menu (`js/menu.js`) debounce user keystrokes (`600ms`) before querying Supabase, avoiding redundant network traffic while typing.
- **In-Flight Request Cancellation (`AbortController`)**: Every new search, category switch, sort change, or page turn aborts the previous in-flight `fetch` request across dedicated controllers (`directoryAbortController`, `menuAbortController`, `menuBundleAbortController`, `menuBannersAbortController`, `menuCommentsAbortController`).
- **Race-Condition Immunity**: Monotonic request-sequence guards ensure that even if an older response resolves late, it can never overwrite fresher UI state.
- **Persistent Layout Preferences**: Grid/List layout choices are persisted in `localStorage` (`RestoQRLayoutPrefs`) and applied before paint without layout flicker.

</details>

<details>
<summary><strong>⚡ 2. Data Fetching, Single-RPC Bundling & 2-Tier Caching</strong> — <code>get_restaurant_details</code>, tiered TTLs, error envelopes</summary>

<br>

- **Single-Round-Trip Menu Hydration**: Opening a restaurant calls a single PostgreSQL RPC (`get_restaurant_details`) that returns restaurant metadata, `opens_at`/`closes_at`/`is_open_now`, `server_now`, custom `menu.theme`, categories, active banners, offers, initial menu items, and reviews (with the logged-in user's review prioritized first) in one network hop.
- **Structured Error Envelope**: RPC responses follow a standardized `{ ok: true, data }` / `{ ok: false, error }` contract wired into `js/error-reporter.js` (Sentry-ready) with graceful UI fallbacks.
- **2-Tier TTL Cache (`js/cache.js`)**:
  - **L1 In-Memory `Map`** for zero-parse instant reads during SPA navigation.
  - **L2 `localStorage`** persistence across reloads with safe fallback in private browsing / quota limits.
  - **Smart Tiered TTLs**:
    - `1 minute` — Menu items & offer prices (high freshness).
    - `10 minutes` — Restaurant details, categories, banners, and reviews.
    - `30 minutes` — Featured restaurants on the Home page.
  - **Targeted Prefix Invalidation**: Mutations (posting, editing, or deleting a review) invalidate only the affected keys via `invalidatePrefix(...)`.

</details>

<details>
<summary><strong>🔐 3. Authentication, OTP Cooldowns & Account Protection</strong> — Two-step OAuth, progressive rate-limiting, draft preservation</summary>

<br>

- **Three Session States**: Full Customer Account, Guest Mode (`isGuest`), and Logged Out.
- **Shared Account-Gating Modal (`openAccountLoginDialog`)**: Attempting to **post a review** or **favorite a restaurant/dish** while logged out or browsing as a guest opens a unified, localized login dialog (`#review-login-dialog`) that adapts its icon (`rate_review` vs `favorite`) and copy to the trigger.
- **Seamless Return & Draft Preservation**:
  - Redirecting to `#login` saves the exact return route (`saveAuthReturnRoute`).
  - If triggered from the review composer, the user's star rating and typed comment are preserved in `sessionStorage` (`savePendingReviewDraft`) and automatically restored after sign-in.
- **Two-Step Google OAuth**: New Google sign-ins missing a phone number are automatically routed to `#complete-profile` to finish onboarding cleanly.
- **Auto-Submitting 4-Digit OTP + Progressive Cooldowns**:
  - Entering or pasting the 4th OTP digit automatically triggers verification via Supabase Edge Functions (`send-otp-email`, `verify-otp-code`, `change-password`).
  - Resending enforces progressive cooldown tiers (`30s → 30s → 60s → 60s → 120s → 180s`) with live countdown UI.

</details>

<details>
<summary><strong>⏱️ 4. Live Open/Closed Status & 4-Layer Timed Offer Expiry</strong> — Zero polling, server clock sync</summary>

<br>

- **Server Clock Skew Synchronization (`syncServerClock`)**: Every bundle response includes PostgreSQL's `server_now`, letting the client calculate `serverOffsetMs` so countdowns and expirations never drift due to wrong device clocks.
- **4-Layer Live Expiry**:
  1. **Database-level filtering** in SQL RPCs.
  2. **Client-side hydration pruning** (`pruneExpiredOfferList`, `pruneExpiredDishList`, `pruneExpiredBannerList`).
  3. **Exact event-driven `setTimeout` scheduling** for the next upcoming expiration timestamp (zero `setInterval` polling).
  4. **Visibility-change reconciliation** when the user returns to a backgrounded browser tab.
- **Live Open / Closed Transitions**: `getNextRestaurantHoursTransitionMs()` schedules exact transitions at `opens_at` and `closes_at` (including overnight schedules) and updates status badges live across Home, Directory, and Menu pages.

</details>

<details>
<summary><strong>🎨 5. Dynamic Per-Restaurant Theming & Motion System</strong> — CSS custom properties, Anime.js v4, Lottie Web</summary>

<br>

- **Scoped Theme Injection (`js/theme.js`)**: Applying a restaurant's `menu.theme` overrides CSS custom properties (`--brand`, `--brand-strong`, surfaces, accents) on menu & dish detail routes, and cleanly resets on route leave—including on cached fast-path re-entry.
- **Intentional Semantic Invariants**: Favorite hearts always remain crimson (`var(--heart-active)`) and rating stars remain golden regardless of custom restaurant themes.
- **Micro-Interactions (`js/animations.js`)**: Powered by **Anime.js v4.3.6** with spring-eased sliding header navigation indicators, banner dot animations, favorite heart pop physics, primary-color hover glow borders, and full `prefers-reduced-motion` support.

</details>

<details>
<summary><strong>📊 6. Smart Batched Analytics with Pre-Sync Cancellation</strong> — Noise-free restaurant insights</summary>

<br>

- **Session Batching (`js/analytics.js`)**: Aggregates menu views, item views, favorite counts (`favorite_restaurant_counts`, `favorite_item_counts`), and cart interactions before syncing to Supabase.
- **Pre-Sync Cancellation**: If a diner taps favorite and immediately unfavorites—or adds an item to the cart and removes it before the batch flushes—`cancelRestaurantFavorite`, `cancelDishFavorite`, `cancelItemAddToCart`, and `cancelOfferAddToCart` cancel the pending event cleanly so restaurant owners get accurate, noise-free metrics.

</details>

<details>
<summary><strong>🌍 7. Internationalization (7 Languages + Native RTL)</strong> — Instant switching, logical CSS, Western numerals</summary>

<br>

- **7 Full Locales (`js/i18n.js`)**: English (`en`), Arabic (`ar`), German (`de`), Spanish (`es`), French (`fr`), Japanese (`ja`), and Chinese (`zh`).
- **True RTL Architecture**: Switching to Arabic flips `document.documentElement.dir = "rtl"`, mirrors directional icons/arrows, applies `dir="auto"` on user-generated content and inputs, and formats numbers with Western digits (`ar-EG-u-nu-latn`) for consistent pricing and ratings.

</details>

<details>
<summary><strong>🖼️ 8. Image Optimization Pipeline</strong> — SSRF-safe Sharp proxy + static WebP builder</summary>

<br>

- **Local Dev Server (`server.mjs`)**: Serves the app on port `5500` with full security headers, a strict static file allowlist, and an SSRF-hardened `/api/image` Sharp WebP proxy (HTTPS-only allowlisted host, DNS resolution private-IP rejection, `redirect: "error"`, `8 MB` / `40M`-pixel caps, and 150-entry / 1-hour LRU cache).
- **Static Hosting Build (`scripts/optimize-images.mjs`)**: Pre-converts local assets into optimized `.webp` files for zero-backend deployments on **Firebase Hosting** or **GitHub Pages**.

</details>

---

## 📸 Screenshots

### 🖥️ Desktop Experience (Light & Dark Mode)

| Home Page (Light Mode) | Restaurant Menu + Banners (Dark Mode) |
| :---: | :---: |
| ![Home Page Light](docs/screenshots/home-light.png) | ![Menu Page Dark](docs/screenshots/menu-dark.png) |

| Restaurant Directory & Live Search | Dish Detail & Pricing View |
| :---: | :---: |
| ![Restaurants Directory](docs/screenshots/directory.png) | ![Dish Detail](docs/screenshots/dish-detail.png) |

<details>
<summary><strong>📱 View More Screenshots — About Page, Login Prompt Modal, Auth Flow & Mobile Arabic RTL</strong></summary>

<br>

| About Page & Feature Cards | Ratings, Reviews & Account Login Dialog |
| :---: | :---: |
| ![About Page](docs/screenshots/about.png) | ![Reviews and Dialog](docs/screenshots/reviews-dialog.png) |

| Authentication Page (Dark Mode) | Mobile Responsive + Arabic RTL (`390×844`) |
| :---: | :---: |
| ![Auth Page](docs/screenshots/auth.png) | <img src="docs/screenshots/mobile-rtl.png" alt="Mobile Arabic RTL" width="280" /> |

</details>

---

## 📁 Project Structure

```text
resto_qr_web/
├── index.html                  # Single-page application markup (strict CSP, all routes & <dialog>s)
├── firebase.json               # Production Firebase Hosting config (HSTS, CSP, framing & cache headers)
├── SECURITY_PLAN.md            # Top 20 Website Security Threats (2024–2026) & hardening audit report
├── server.mjs                  # Hardened local dev server (port 5500) with SSRF-safe Sharp WebP proxy
├── package.json                # npm scripts & Sharp dev dependency
├── css/
│   └── main.css                # Complete design system, Light/Dark themes, ribbons, RTL & responsive rules
├── js/
│   ├── vendor/                 # Self-hosted pinned libs (anime.umd.min.js, lottie_light.min.js, supabase.umd.js)
│   ├── head-init.js            # Early theme/direction bootstrap (prevents FOUC)
│   ├── i18n.js                 # 7-language dictionary & locale formatters
│   ├── state.js                # Global runtime state & active route references
│   ├── cache.js                # 2-tier Memory + localStorage TTL cache & layout prefs
│   ├── supabase-client.js      # RPCs, Auth, Edge Functions, server clock & expiry helpers
│   ├── error-reporter.js       # Structured error normalization & telemetry hook
│   ├── analytics.js            # Batched analytics with pre-sync event cancellation
│   ├── theme.js                # Dynamic per-restaurant menu theming & dark mode toggle
│   ├── animations.js           # Anime.js v4 transitions, springs & dialog animations
│   ├── app-state.js            # Lottie loading screen, error & maintenance states
│   ├── favorites.js            # Restaurant & dish favorites synced with Supabase
│   ├── cart.js                 # Order cart state, quantity controls & confirmation dialogs
│   ├── home-about.js           # Home featured grid, About cards & live open/closed timers
│   ├── directory.js            # Debounced restaurant search, sort & pagination
│   ├── menu.js                 # Menu hydration, banners, offers, dish detail & reviews
│   ├── auth.js                 # Login, Sign Up, Google OAuth, OTP & Profile management
│   └── app.js                  # Hash router, header/mobile nav & app initialization
├── scripts/
│   └── optimize-images.mjs     # Static WebP build optimizer for Firebase / GitHub Pages
├── docs/
│   └── screenshots/            # Captured desktop, modal, auth & mobile RTL screenshots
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

### 2. Run Locally (with Live Sharp WebP Optimization)
```bash
npm start
```
Open **`http://localhost:5500/`** in your browser.

### 3. Pre-Optimize Images for Static Hosting (Firebase Hosting / GitHub Pages)
```bash
npm run optimize:images
```
Then deploy the static root (`index.html`, `css/`, `js/`, `assets/`) directly to **Firebase Hosting**, **GitHub Pages**, **Cloudflare Pages**, or **Netlify**.

---

<div align="center">

Built with care for fast, effortless dining discovery — **RestoQR © 2026**

</div>
