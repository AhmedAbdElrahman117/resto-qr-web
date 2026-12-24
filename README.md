<div align="center">

# 🍽️ RestoQR Web

**Every Local Menu, Easy to Browse.**

A fast, full-featured, multi-language restaurant discovery & digital QR menu web application built with **Next.js 16 (App Router + Turbopack)**, **React 19**, **TypeScript 7 (Strict)**, **Tailwind CSS v4**, **Supabase (PostgreSQL RPCs, Auth & Edge Functions)**, **Anime.js v4**, **Lottie Light**, and **Defense-in-Depth Security**.

[![Next.js](https://img.shields.io/badge/Next.js_16.5-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](#)
[![React](https://img.shields.io/badge/React_19.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](#)
[![TypeScript](https://img.shields.io/badge/TypeScript_7.1-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](#)
[![Supabase](https://img.shields.io/badge/Supabase_v2-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](#)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL_RPCs-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](#)
[![Security](https://img.shields.io/badge/Security-Hardened_CSP_%2B_RLS-dc2626?style=for-the-badge)](#️-security--defense-in-depth)
[![Sharp](https://img.shields.io/badge/next%2Fimage_Sharp-99CC00?style=for-the-badge&logo=sharp&logoColor=black)](#)

[✨ Features](#-core-features) • [🛡️ Security](#️-security--defense-in-depth) • [🧰 Tech Stack](#-tech-stack-libraries--tools) • [🏗️ Architecture](#️-system-architecture) • [⚡ Deep Dives](#-advanced-engineering-techniques) • [📸 Screenshots](#-screenshots) • [🚀 Getting Started](#-getting-started)

</div>

---

## ✨ Core Features

| Area | Highlights |
| :--- | :--- |
| **🏠 Discovery & Directory** | Featured top-rated restaurants on Home (`/`), full searchable & sortable restaurant directory (`/restaurants`), live **Open / Closed** badges synced to server time, ratings, and direct Google Maps links. |
| **📖 Interactive Restaurant Menus** | Clean App Router URLs (`/menu/[restaurantId]`, `/dish/[restaurantId]/[itemId]`) with automatic **legacy `#menu/<uuid>` QR redirect bridge**, category pills, dedicated **Offers** filter with real total original vs. offer pricing, diagonal **red corner discount ribbons**, swipeable banner carousel, persisted **Grid & List** views, and timed discounts. |
| **🎨 Per-Restaurant Custom Themes** | Restaurants can define custom brand palettes (`menu.theme` with Flutter `#AARRGGBB` support and dynamic Google Fonts) scoped via Tailwind v4 `@theme inline` tokens—preserving Light/Dark contrast, golden stars, and crimson favorite hearts. |
| **⭐ Ratings & Reviews** | 5-star interactive rating picker, live review composer, edit/delete for your own reviews, owner-first sorting from PostgreSQL, privacy-scoped customer `user_phone` storage, and automatic draft preservation when prompted to log in. |
| **❤️ Synced Favorites & 🛒 Order Cart** | Save favorite restaurants and dishes (`/favorites`) synced to Supabase for logged-in accounts; plan orders (`/cart`) with live tax calculation, inline quantity steppers, cross-tab sync, and accessible native `<dialog>` confirmations. |
| **🔐 Full Authentication Suite** | 8 dedicated App Router auth flows (`/(auth)/*`): Email/Password (8+ char min), two-step **Google OAuth** profile completion guardrail, Guest browsing mode with shared account-gating modal, hardened Forgot/Reset Password with hashed 4-digit OTP auto-submit & single-use reset tokens, and full `/profile` & account deletion management. |
| **🛡️ Defense-in-Depth Security** | Audited against the **Top 20 Web Threats (2024–2026)**: strict CSP, `next.config.ts` production security headers (`HSTS`, `X-Frame-Options: DENY`, `COOP`, `CORP`, `Permissions-Policy`), zero external JS CDNs, column-level PII isolation, atomic OTP brute-force lockout, and SSRF-locked `next/image`. |
| **🌍 7 Languages + Native RTL** | Lazy-loaded, compile-time type-checked locale bundles for **English, العربية (RTL), Deutsch, Español, Français, 日本語, and 中文** with instant switching and Western numerals (`ar-EG-u-nu-latn`). |
| **📱 Responsive & Animated UI** | Tailored Desktop, Tablet, and Mobile layouts, lifecycle-safe `lottie_light` loading screen, shimmer skeleton loaders, Anime.js v4 micro-interactions, and a sliding active navigation indicator. |

---

## 🛡️ Security & Defense-in-Depth

RestoQR Web was audited and hardened against the **Top 20 Website Security Threats of 2024–2026** (OWASP Top 10, OWASP API Security Top 10, and modern supply-chain / auth / SSRF vectors). See the complete threat matrix, danger ratings, and attack-test results in [**`SECURITY_PLAN.md`**](SECURITY_PLAN.md).

| Layer | Implemented Protections |
| :--- | :--- |
| **🔑 Auth & Password Reset** | Single-use 64-hex `reset_token` (SHA-256 hashed, `10 min` TTL, atomic `consume_reset_token`, kept strictly in memory); CSPRNG 4-digit OTPs (`crypto.getRandomValues`) stored as salted SHA-256 hashes; atomic row-locked **5-attempt lockout** (`verify_otp_attempt`); `20s` cooldown + `5/hr` send cap; `8–72` char password enforcement across all 7 languages. |
| **🗄️ Database, RLS & Privacy** | RLS enabled on **100% of `public` tables (17/17)**; revoked `get_user_by_email` from `anon`/`authenticated` (replaced with minimal `get_account_providers`); column-level `SELECT` on `public.comments` hiding `guest_id` and `user_phone` from public reads; `user_phone` scoped privately to comment authors & restaurant owners; server-side review rate limit (`5/hr`) and `CHECK` constraints. |
| **🧩 Supply Chain & XSS** | Zero third-party JS CDNs (all runtime libraries installed & bundled via pinned npm packages); expression-free `lottie_light`; zero `dangerouslySetInnerHTML`/`eval` sinks; `getSafeHref` protocol allowlist; zero-inline blocking `/head-init.js` TypeScript Route Handler; strict environment-aware `Content-Security-Policy` in `next.config.ts` (no `'unsafe-eval'` in production). |
| **🌐 Headers & Image SSRF Lock** | `next.config.ts` enforces `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `COOP`, `CORP`, `Referrer-Policy`, and `Permissions-Policy`; `next/image` `remotePatterns` strictly allowlists `https://kmzvxuzparxejoiawtoy.supabase.co` only. |

---

## 🧰 Tech Stack, Languages, Libraries & Tools

| Category | Technologies & Versions | Role in RestoQR |
| :--- | :--- | :--- |
| **Framework & Runtime** | **Next.js `16.5.3`** (App Router, Turbopack), **React `19.3.1`**, **Node.js `20.9+`** | Hybrid App Router architecture (17 routes including static `/head-init.js`), dynamic `/menu/[restaurantId]` & `/dish/[restaurantId]/[itemId]` deep-linking, and built-in Sharp image optimization. |
| **Language & Quality Gates** | **TypeScript `7.1.2`** (`@typescript/native` Go compiler, side-by-side with `@typescript/typescript6` for `typescript-eslint`), **ESLint `10`** (native `eslint-config-next` flat config), **Knip `6.58`** | End-to-end strict type safety across Supabase RPC contracts, 7 locale bundles, and automated zero-dead-code enforcement (`npm run audit:deadcode`). |
| **Styling & Design System** | **Tailwind CSS `4.3.5`** (`@tailwindcss/postcss`) + **CSS Custom Properties** (`src/app/globals.css`, `src/styles/design-system.css`) | `@theme inline` token binding for Light/Dark modes, dynamic per-restaurant menu theming, red discount ribbons, responsive breakpoints, and full RTL mirroring. |
| **Backend & Database** | **Supabase JS SDK `2.120.0`**, **PostgreSQL** (RPCs, Indexes, RLS, Column-Level Grants), **Supabase Auth**, **Supabase Edge Functions** (Deno/TS) | Single-call menu bundling (`get_restaurant_details`), paginated search/sort, Email & Google OAuth, and hardened serverless OTP/password/account endpoints. |
| **Motion & Loading** | **Anime.js `4.3.6`**, **Lottie Web `5.13.0`** (`lottie_light`) | Global spring-hover physics (`AnimationBootstrap`), route/menu/auth entrances, cart stepper ticks, OTP pops, feedback shake (`AnimatedFeedback`), 5-slot sliding banner carousel, sliding navbar indicator, and lifecycle-safe SVG loading (`public/assets/restoqr_loading.json`). |
| **Typography & Icons** | **`next/font/google`** (`Red Hat Text`, `Instrument Sans`, `Red Hat Mono`, `Cairo`) + **Material Symbols Outlined** | Build-time self-hosted Google Fonts (zero FOUT/CLS), tabular monospace pricing/OTP digits, crisp Arabic typography, and vector icons. |
| **Images & Hosting** | **`next/image`** + **Sharp `^0.35.6`**, **`next.config.ts`** security headers | Automatic AVIF/WebP image optimization, SSRF-locked remote patterns, and production-ready deployment on **Vercel** or **Firebase App Hosting**. |

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    UI["Next.js 16 App Router (src/app + React 19)"] --> Providers["Context Providers (I18n, Theme, Auth, Cart, Favorites)"]
    Providers --> Cache["2-Tier Cache (Memory Map + localStorage TTL)"]
    Cache -->|Cache Hit| UI
    Cache -->|Cache Miss| Supa["Typed Supabase Services (src/lib/supabase/*)"]
    Supa -->|"Single RPC: get_restaurant_details"| PG[("PostgreSQL + RLS + Indexes")]
    Supa -->|"Paginated Search & Sort"| PG
    Supa -->|"Email / Google OAuth"| Auth["Supabase Auth"]
    Supa -->|"Hardened OTP & Account Ops"| Edge["Supabase Edge Functions"]
    UI -->|"Batched Events + Pre-Sync Cancel"| Analytics["Smart Analytics (src/lib/analytics.ts)"]
    Analytics --> PG
    UI -->|"AVIF / WebP"| NextImg["next/image (Sharp + SSRF Allowlist)"]
```

---

## ⚡ Advanced Engineering Techniques

Click any section below to inspect how each subsystem is engineered under the hood.

<details>
<summary><strong>🔍 1. Search, Filtering & Sorting Engine</strong> — <code>600ms</code> debounce, <code>AbortController</code>, sequence guards</summary>

<br>

- **Debounced Server-Side Queries (`useDebouncedValue`)**: Both `/restaurants` and `/menu/[restaurantId]` debounce keystrokes (`600ms`) before querying Supabase, avoiding redundant network traffic while typing.
- **In-Flight Request Cancellation (`AbortController`)**: Every new search, category switch, sort change, or page turn aborts the previous in-flight `fetch` inside React `useEffect` cleanup.
- **Race-Condition Immunity**: Monotonic sequence refs (`reqSeqRef` / `itemsSeqRef`) guarantee stale responses can never overwrite fresher UI state.
- **Persistent Layout Preferences**: Grid/List layout choices are persisted in `localStorage` (`restoqr_menu_layout`) via `RestoQRLayoutPrefs`.

</details>

<details>
<summary><strong>⚡ 2. Data Fetching, Single-RPC Bundling & 2-Tier Caching</strong> — <code>get_restaurant_details</code>, tiered TTLs, deep-link hydration</summary>

<br>

- **Single-Round-Trip Menu Hydration**: Opening `/menu/[restaurantId]` calls `public.get_restaurant_details` to fetch restaurant metadata, `opens_at`/`closes_at`/`is_open_now`, `server_now`, custom `menu.theme`, categories, active banners, offers (with real original item sums), menu items, and owner-first reviews in one network hop.
- **Direct Deep-Link Support**: Opening `/dish/[restaurantId]/[itemId]` directly via URL hydrates the restaurant bundle, locates the dish or offer across all categories, and applies the restaurant's custom theme automatically.
- **Legacy Printed QR Bridge (`HashRedirectBridge`)**: Existing printed QR codes pointing to `#menu/<uuid>` or `#dish/<rid>/<iid>` transparently redirect to `/menu/<uuid>` and `/dish/<rid>/<iid>`.
- **2-Tier Zero-Flash TTL Cache (`src/lib/cache.ts`)**:
  - **L1 In-Memory `Map`** + **L2 `localStorage`** (with LRU quota eviction and 100% preserved legacy storage keys).
  - **Zero-Flash Hydration & Scroll Restoration**: Cache hits on Home, Directory, Menu, and Dish Detail hydrate immediately without flashing shimmers, and returning from Dish Detail restores the exact category filter, sort, page, banner slide, and scroll position (`scrollY`).
  - **Smart Tiered TTLs**: `1m` items/offers, `10m` details/categories/banners/comments, `30m` Home featured restaurants, plus targeted invalidation on comment mutations.

</details>

<details>
<summary><strong>🔐 3. Authentication, Hardened OTP & Account Guardrails</strong> — Single-use reset tokens, progressive cooldowns, draft preservation</summary>

<br>

- **Three Session States**: Full Customer Account, Guest Mode (`isGuest`), and Logged Out.
- **Route Guardrails (`AuthProvider`)**:
  - Forces `/complete-profile` if a Google OAuth session lacks a `public.users` row.
  - Redirects guests/logged-out visitors from `/profile` to `/login` while preserving return route.
- **Shared Account-Gating Modal (`AppDialogs`)**: Attempting to **post a review** or **favorite a restaurant/dish** while logged out or browsing as a guest opens a unified, localized native `<dialog>` that adapts its icon (`rate_review` vs `favorite`) and copy, preserves review drafts in `sessionStorage`, and returns cleanly after sign-in.
- **Hardened 4-Digit OTP + Single-Use Reset Token**:
  - Auto-submits on 4th digit / paste, enforces atomic 5-attempt lockout on the server, and stores the single-use 64-hex `reset_token` strictly in an in-memory `Map`.
  - Progressive resend cooldown UI (`30s → 30s → 60s → 60s → 120s → 180s`).

</details>

<details>
<summary><strong>⏱️ 4. Live Open/Closed Status & 4-Layer Timed Offer Expiry</strong> — Zero polling, server clock sync</summary>

<br>

- **Server Clock Sync (`src/lib/supabase/clock.ts`)**: Synchronizes `serverTimeOffsetMs` from PostgreSQL's `server_now` so timers never drift on misconfigured devices.
- **4-Layer Live Expiry**:
  1. SQL RPC filtering.
  2. Client hydration pruning (`pruneExpiredBannerList`, `pruneExpiredOfferList`, `pruneExpiredDishList`).
  3. Exact single `setTimeout` scheduled for the next upcoming expiration (zero `setInterval` polling).
  4. `visibilitychange` reconciliation when returning to a backgrounded tab.
- **Live Open / Closed Badges (`RestaurantStatusBadge`)**: Schedules exact transitions at `opens_at` / `closes_at` (including overnight hours) across Home, Directory, and Menu.

</details>

<details>
<summary><strong>🎨 5. Dynamic Per-Restaurant Theming & Motion System</strong> — Tailwind v4 <code>@theme inline</code>, Anime.js v4, Lottie Light</summary>

<br>

- **Scoped Theme Injection (`ThemeProvider`)**: Parses Flutter `#AARRGGBB` / `#RRGGBB` colors, dynamically loads custom Google Fonts, and injects scoped CSS variables onto `<main data-menu-themed="true">` so Tailwind utilities (`bg-brand`, `text-brand-strong`, etc.) inherit the restaurant's identity automatically and reset cleanly on route leave.
- **Semantic Invariants**: Favorite hearts remain crimson, rating stars remain golden, and diagonal red corner discount ribbons (`DiscountRibbon`) stay high-contrast regardless of custom restaurant themes.
- **Global Motion Engine (`AnimationBootstrap` + `src/lib/animations.ts`)**: Full Anime.js v4 parity with spring hover/focus physics across 45+ interactive selectors (`html.has-anime`), staggered header/footer/route/menu/auth entrances, cart quantity ticks & swap transitions, OTP digit pops, heart pop physics, animated error/success feedback banners (`AnimatedFeedback`), persistent 5-slot sliding `BannerCarousel`, and a sliding active navbar underline (`.nav-active-indicator`) — all honoring `prefers-reduced-motion`.
- **Centered Accessible Native Dialogs (`AppDialogs`)**: All 6 modals (clear cart, remove item, delete review, log out, delete account, and shared review/favorite login gate) render via native `<dialog>.showModal()` with explicit viewport centering (`dialog:modal { margin: auto; }`), backdrop blur, Escape/backdrop dismissal, and Anime.js entrance.
- **Zero-FOUC Bootstrap (`src/app/head-init.js/route.ts`)**: Statically prerendered TypeScript Route Handler serving `/head-init.js`, reusing `SUPPORTED_LANGUAGES` and `STORAGE_KEYS` to apply Light/Dark theme and `lang`/`dir` before first paint with zero inline script execution.
- **Lifecycle-Safe `LottieLoader`**: Uses `lottie_light` + `structuredClone`, calls `resize()` + `goToAndPlay(0, true)` when shown, `pause()` when hidden, and `destroy()` on unmount.

</details>

<details>
<summary><strong>📊 6. Smart Batched Analytics with Pre-Sync Cancellation</strong> — Noise-free restaurant insights</summary>

<br>

- **Session Batching (`src/lib/analytics.ts`)**: Aggregates views, favorites, and cart events across `localStorage` with `navigator.locks` multi-tab safety, `50 KB` keepalive payload guard, bot/prerender filtering, and idempotent `batch_id` rollback on network error.
- **Pre-Sync Cancellation**: Toggling a favorite off or removing a cart item before the batch flushes cleanly cancels the pending event (`cancelRestaurantFavorite`, `cancelDishFavorite`, `cancelItemAddToCart`, `cancelOfferAddToCart`, `cancelCartRemoval`).

</details>

<details>
<summary><strong>🌍 7. Lazy-Loaded Internationalization (7 Languages + Native RTL)</strong> — Compile-time checked locales, Western numerals</summary>

<br>

- **7 Modular TypeScript Locales (`src/i18n/locales/*.ts`)**: English (`en`), Arabic (`ar`), German (`de`), Spanish (`es`), French (`fr`), Japanese (`ja`), and Chinese (`zh`) dynamically imported on demand so the initial bundle stays lightweight.
- **True RTL Architecture**: Switching to Arabic sets `dir="rtl"`, mirrors directional icons and diagonal discount ribbons, applies `dir="auto"` on user content, isolates prices/ratings/OTP inputs in LTR (`unicode-bidi: isolate`), and formats Arabic numbers with Western digits (`ar-EG-u-nu-latn`).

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
├── next.config.ts              # Security headers, AVIF/WebP Sharp images & SSRF remotePatterns
├── tsconfig.json               # Strict TypeScript config (noUnusedLocals, noUnusedParameters)
├── postcss.config.mjs          # Tailwind CSS v4 PostCSS plugin
├── eslint.config.mjs           # ESLint 10 + Next.js Core Web Vitals & TypeScript rules
├── knip.json                   # Automated zero-dead-code & unused-dependency audit config
├── package.json                # Dependencies & scripts (dev, build, start, lint, typecheck, audit:deadcode)
├── SECURITY_PLAN.md            # Top 20 Website Security Threats (2024–2026) & hardening audit report
├── public/
│   └── assets/                 # Verified WebP images, SVG icons, flags & Lottie JSON
├── docs/
│   └── screenshots/            # Captured desktop, modal, auth & mobile RTL screenshots
└── src/
    ├── app/
    │   ├── layout.tsx          # Root layout, next/font/google, Providers, Header, Footer & Dialogs
    │   ├── globals.css         # Tailwind CSS v4 @import + @theme inline design tokens
    │   ├── head-init.js/route.ts # Static TypeScript Route Handler serving zero-FOUC /head-init.js
    │   ├── error.tsx           # Global React error boundary + telemetry reporting
    │   ├── page.tsx            # Home (Hero, Live Stats, Featured Restaurants)
    │   ├── restaurants/        # Debounced searchable, sortable, paginated Directory
    │   ├── menu/[restaurantId]/# Menu page (Custom Theme, Banners, Offers, Grid/List, Reviews, Map)
    │   ├── dish/[restaurantId]/[itemId]/ # Deep-linkable Dish & Offer Detail page
    │   ├── about/              # About Hero, 9 Feature Cards, 7-Lang/Device Card & Contacts
    │   ├── cart/               # Order Cart, live tax summary & confirmation dialogs
    │   ├── favorites/          # Synced Favorite Restaurants & Dishes tabs
    │   ├── profile/            # Account Info, dirty-tracked form, Change Password & Delete Account
    │   └── (auth)/             # login, signup, forgot-password, verify-code, reset-password,
    │                           # password-changed, account-created, complete-profile
    ├── components/
    │   ├── layout/             # SiteHeader, SiteFooter, AnimationBootstrap, GlobalStateScreens, LottieLoader, HashRedirectBridge
    │   ├── dialogs/            # Accessible BaseDialog + all global native <dialog> modals
    │   ├── shared/             # RestaurantStatusBadge, FavoriteHeartButton, DiscountRibbon, QuantityControl, Pagination, AnimatedFeedback
    │   ├── menu/               # BannerCarousel (5-slot sliding), DishCards (Grid & List), ReviewsSection
    │   └── auth/               # PasswordInput
    ├── providers/              # AppProviders, I18nProvider, ThemeProvider, AppStateProvider, AuthProvider, CartProvider, FavoritesProvider
    ├── hooks/                  # useDebouncedValue
    ├── i18n/                   # Locale registry + 7 lazy-loaded typed bundles (locales/{en,ar,de,es,fr,ja,zh}.ts)
    ├── lib/
    │   ├── constants/          # Preserved localStorage / sessionStorage keys
    │   ├── supabase/           # client, clock, expiry, mappers, auth, restaurants, menu, favorites
    │   ├── analytics.ts        # Batched tracker with navigator.locks & pre-sync cancellation
    │   ├── animations.ts       # Anime.js v4 presets respecting prefers-reduced-motion
    │   ├── cache.ts            # 2-tier Memory + localStorage TTL cache & LayoutPrefs
    │   ├── enums.ts            # EventType enum mirroring public."Event-Type"
    │   ├── error-reporter.ts   # RestoQRFetchError + Sentry-ready telemetry
    │   ├── formatters.ts       # Currency, locale numbers, ratings, initials & discount %
    │   └── url-safety.ts       # Protocol allowlist & UUID validation
    ├── styles/
    │   └── design-system.css   # Complete Light/Dark, RTL, ribbon, shimmer & responsive styling
    └── types/                  # Strict TypeScript domain, auth, cart, favorites & RPC contracts
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) **v20.9+**

### 1. Clone & Install
```bash
git clone https://github.com/<your-username>/resto_qr_web.git
cd resto_qr_web
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and set your Supabase project values:
```bash
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
```

### 3. Run in Development (Turbopack)
```bash
npm run dev
```
Open **`http://localhost:3000/`** in your browser.

### 4. Quality Gates & Production Build
```bash
npm run typecheck       # Strict TypeScript check (tsc --noEmit)
npm run lint            # ESLint + Next.js Core Web Vitals
npm run audit:deadcode  # Knip unused files, exports & dependencies check
npm run build           # Optimized Next.js production build
npm start               # Serve production build locally on port 3000
```

Deploy directly to **Vercel** or **Firebase App Hosting** for automatic edge caching, built-in `next/image` Sharp optimization, and full production HTTP security headers.

---

<div align="center">

Built with care for fast, effortless dining discovery — **RestoQR © 2026**

</div>
