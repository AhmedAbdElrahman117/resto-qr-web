# 🛡️ RestoQR Web — Top 20 Website Security Threats (2024–2026) & Hardening Plan

This document maps the **Top 20 security threats targeting modern web applications in 2024–2026** (aligned with OWASP Top 10, OWASP API Security Top 10, and real-world 2024–2026 attack trends) directly against **RestoQR Web**, rates each threat's **Danger Level**, documents how it could be abused against this site, and records the **exact security controls implemented and verified**.

---

## 📊 Executive Summary

| Severity | Count | Status in RestoQR |
| :--- | :---: | :--- |
| 🔴 **CRITICAL** | 4 | **4 / 4 Remediated & Attack-Tested** |
| 🟠 **HIGH** | 7 | **6 / 7 Remediated**, 1 Requires 1-Click Supabase Dashboard Toggle (HIBP) |
| 🟡 **MEDIUM** | 8 | **6 / 8 Remediated**, 2 Production Edge/Hosting Recommendations (CORS Origin Lock + Turnstile) |
| 🟢 **LOW–MEDIUM** | 1 | **Mitigated at DB/API Layer** + Production Bot Protection Recommended |

---

## 🔴 CRITICAL Threats (1–4)

### 1. Broken Authentication — Unauthenticated Account Takeover (Password Reset Bypass)
- **Danger Level:** 🔴 **CRITICAL**
- **Could it hit RestoQR?** **Yes — directly exploitable before hardening.** The `change_password` Edge Function previously accepted `{ email, new_password }` with no proof that the caller had actually verified an OTP, allowing anyone to overwrite any user's password in one HTTP POST.
- **Security Measures Implemented:**
  - Added `reset_token_hash` and `reset_expires_at` to `public.otp_codes` (`security_hardening_otp_comments_privacy` migration).
  - Updated `verify_otp` Edge Function to mint a cryptographically random 32-byte (64-hex) single-use `reset_token` on successful verification, storing only its SHA-256 hash (`10 min` TTL).
  - Updated `change_password` Edge Function to require and atomically consume `reset_token` via `service_role`-only RPC `public.consume_reset_token(p_email, p_token_hash)`.
  - Updated `js/supabase-client.js` to keep `reset_token` strictly in an in-memory `Map` and delete it in `finally`.
- **Verification:** Live attack test against `POST /functions/v1/change_password` without a token and with a forged 64-hex token both returned `401 Unauthorized`.

---

### 2. Sensitive Data & Password-Hash Exposure via Over-Privileged `SECURITY DEFINER` RPCs
- **Danger Level:** 🔴 **CRITICAL**
- **Could it hit RestoQR?** **Yes — directly exploitable before hardening.** `public.get_user_by_email(user_email)` was `SECURITY DEFINER` and executable by `anon`, returning `to_jsonb(auth.users)` — including `encrypted_password`, recovery tokens, phone, and internal auth metadata for any email.
- **Security Measures Implemented:**
  - Revoked `EXECUTE` on `public.get_user_by_email(text)` from `PUBLIC`, `anon`, and `authenticated` (restricted strictly to `service_role` for Edge Functions).
  - Created minimal least-privilege RPC `public.get_account_providers(user_email)` returning only `{ exists, provider, providers, has_password }`.
  - Updated `js/supabase-client.js` (`getAccountProvidersByEmail`) to call `get_account_providers`.
- **Verification:** Live PostgREST call `POST /rest/v1/rpc/get_user_by_email` as `anon` returned `401` (`42501 permission denied`).

---

### 3. Broken Object Level Authorization (BOLA / IDOR) & PII / Bearer-Secret Leakage
- **Danger Level:** 🔴 **CRITICAL**
- **Could it hit RestoQR?** **Yes — directly exploitable before hardening.** `public.comments` had `SELECT` granted on all columns to `anon` and `authenticated`, allowing anyone to query `GET /rest/v1/comments?select=guest_id,user_phone` — leaking customer phone numbers (PII) and guest bearer UUIDs (`guest_id`) that could be used to edit or delete other guests' reviews.
- **Security Measures Implemented:**
  - Revoked table-wide `SELECT` on `public.comments` from `anon` and `authenticated`, and granted column-level `SELECT` on safe public columns only: `(id, restaurant_id, comment, rating, created_at, user_id, user_name)`.
  - Created `public.comment_private_info(p_restaurant_id, p_guest_id)` to compute `is_owner` and scope `user_phone` strictly to the comment author or restaurant owner (`auth.uid() = c.user_id OR auth.uid() = r.owner_id`).
  - Updated `get_comments` and `get_restaurant_details` to never expose `guest_id` and to return `user_phone` only to authorized owners/authors.
- **Verification:** Live `GET /rest/v1/comments?select=guest_id,user_phone` as `anon` returned `401` (`42501 permission denied`), while public comment fields remained readable (`200 OK`).

---

### 4. Third-Party CDN & Supply-Chain Script Compromise (Polyfill.io-Style Attacks)
- **Danger Level:** 🔴 **CRITICAL**
- **Could it hit RestoQR?** **Yes — directly applicable.** `index.html` previously loaded `https://cdn.tailwindcss.com` (unpinned live runtime compiler), `animejs`, `lottie-web`, and `@supabase/supabase-js@2` (floating major tag) directly from external CDNs without Subresource Integrity (SRI). A compromised CDN or hijacked package tag would gain full JS execution inside the origin.
- **Security Measures Implemented:**
  - Removed `cdn.tailwindcss.com` completely (only 2 utility classes were used on `<body>`; replaced with 3 lines in `css/main.css`).
  - Self-hosted pinned vendor bundles locally under `js/vendor/`:
    - `js/vendor/anime.umd.min.js` (`v4.3.6`)
    - `js/vendor/lottie_light.min.js` (`v5.13.0` — expression-free light player, avoiding `eval`-like Lottie expressions)
    - `js/vendor/supabase.umd.js` (`v2.120.0`)
  - Locked `Content-Security-Policy` to `script-src 'self'` so no external script can ever execute.

---

## 🟠 HIGH Threats (5–11)

### 5. Cross-Site Scripting (XSS — Stored & DOM-Based)
- **Danger Level:** 🟠 **HIGH**
- **Could it hit RestoQR?** **Yes** — restaurant names, dish descriptions, banner links, and customer reviews come from database/user input.
- **Security Measures Implemented:**
  - Audited entire `js/*.js` codebase: zero `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, or `new Function` sinks; all dynamic text uses `textContent` / `createTextNode`.
  - Replaced inline `<script>window.__RESTOQR_SHARP_PROXY__ = true;</script>` injection in `server.mjs` with an external same-origin script (`/__dev-flag.js`) so `script-src 'self'` works with **zero `'unsafe-inline'`** for scripts.
  - Deployed strict `Content-Security-Policy` in `index.html`, `server.mjs`, and `firebase.json` (`default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'`).

---

### 6. OTP Brute-Force, Code Replay & Email Bombing
- **Danger Level:** 🟠 **HIGH**
- **Could it hit RestoQR?** **Yes — directly exploitable before hardening.** Previously, 4-digit OTPs (`9,000` possibilities) were generated with `Math.random()`, stored in plaintext, had **no retry limit** on wrong guesses in `verify_otp`, and `send_otp` had no server-side rate limit.
- **Security Measures Implemented:**
  - `send_otp` Edge Function: switched to `crypto.getRandomValues`, stores only `SHA-256(email:otp)`, invalidates older unverified codes, and enforces server-side rate limits (**20s cooldown** + **max 5 sends/hour per email**).
  - `verify_otp` Edge Function + `public.verify_otp_attempt` RPC: atomic `FOR UPDATE` row lock with a hard **5-attempt lockout** (deletes the OTP immediately on 5th wrong guess), preventing race-condition parallel brute-forcing.

---

### 7. Server-Side Request Forgery (SSRF) & Cloud Metadata Exfiltration
- **Danger Level:** 🟠 **HIGH**
- **Could it hit RestoQR?** **Yes — when running `server.mjs`.** Previously, `/api/image?url=...` used only string-prefix checks (`10.`, `192.168.`), which can be bypassed via DNS rebinding, IPv6-mapped IPv4 (`::ffff:127.0.0.1`), `0.0.0.0`, `100.64.0.0/10`, HTTP 302 redirects to `169.254.169.254`, or arbitrary external hosts.
- **Security Measures Implemented:**
  - Hardened `server.mjs` (`isSafeRemoteImageUrl`): HTTPS-only, strict hostname allowlist (`kmzvxuzparxejoiawtoy.supabase.co`), full `dns.lookup(..., { all: true })` verifying every resolved IPv4/IPv6 address is public, `redirect: "error"`, `Content-Type: image/*` enforcement, `8 MB` download cap, and Sharp `limitInputPixels: 40_000_000` (anti-decompression bomb).
- **Verification:** Probes for `http://169.254.169.254/latest/meta-data` and `https://example.com/x.png` both returned `403 Forbidden`.

---

### 8. Path Traversal & Sensitive File Disclosure
- **Danger Level:** 🟠 **HIGH**
- **Could it hit RestoQR?** **Yes — when running `server.mjs` or misconfigured static hosts.** Previously, `server.mjs` served any file under `ROOT_DIR`, exposing `server.mjs`, `package.json`, `.git/config`, `node_modules/`, and `.md` docs.
- **Security Measures Implemented:**
  - `server.mjs`: added strict allowlist (`isAllowedStaticPath`) permitting only `index.html` and files inside `css/`, `js/`, `assets/`, and `docs/`, rejecting dotfiles, null bytes, malformed percent-encoding (`400`), and traversal (`403`).
  - `firebase.json`: explicitly ignores `firebase.json`, `**/.*`, `**/node_modules/**`, `server.mjs`, `scripts/**`, `package*.json`, `*.md`, and `docs/**`.
- **Verification:** Probes for `/package.json`, `/server.mjs`, `/.git/config`, `/node_modules/sharp/package.json`, `/README.md`, and `/%2e%2e/%2e%2e/windows/win.ini` all returned `403 Forbidden`.

---

### 9. Broken Access Control & Row-Level Security (RLS) Misconfiguration
- **Danger Level:** 🟠 **HIGH**
- **Could it hit RestoQR?** **Yes** — Supabase exposes `public` tables directly via PostgREST.
- **Security Measures Implemented:**
  - Audited all 17 `public` tables: **100% have RLS enabled**.
  - Verified ownership policies (`auth.uid() = user_id` / `owner_id`) across `users`, `restaurants`, `menus`, `menu_items`, `offers`, `offer_items`, `banners`, `favorite_restaurants`, `favorite_menu_items`, `events`, and `comments`.
  - Restricted sensitive internal `SECURITY DEFINER` functions (`verify_otp_attempt`, `consume_reset_token`, `get_user_by_email`) strictly to `service_role` and pinned `SET search_path` on all modified functions.

---

### 10. Credential Stuffing, Weak Passwords & Compromised Credentials
- **Danger Level:** 🟠 **HIGH**
- **Could it hit RestoQR?** **Yes** — Supabase Security Advisor flagged `auth_leaked_password_protection` as disabled, and minimum password length was 6 characters.
- **Security Measures Implemented:**
  - Raised minimum password length to **8 characters** (max 72 for bcrypt safety) in `change_password` Edge Function, `index.html`, `js/auth.js` (signup & reset, while preserving login for legacy accounts), and all 7 languages in `js/i18n.js`.
- **Recommended Action (Supabase Dashboard):**
  - Go to **Supabase Dashboard → Authentication → Providers / Attack Protection** and enable **Leaked Password Protection (HaveIBeenPwned)** and set minimum password length to `8`.

---

### 11. SQL Injection & PostgREST Query/Filter Injection
- **Danger Level:** 🟠 **HIGH**
- **Could it hit RestoQR?** **Low–Medium risk** via search inputs and RPC parameters.
- **Security Measures Implemented:**
  - All PostgreSQL RPCs use parameterized PL/pgSQL / SQL bindings (zero dynamic `EXECUTE` string concatenation).
  - Client search sanitizes wildcard characters (`*`, `%`) and validates UUIDs (`isUuid()`) before querying.
  - Added database `CHECK` constraints on `public.comments` (`char_length(comment) <= 1000`, `char_length(user_name) BETWEEN 1 AND 80`, phone regex validation) plus server-side validation in `add_comment` and `update_comment`.

---

## 🟡 MEDIUM Threats (12–19)

### 12. Denial of Service (DoS), Resource Exhaustion & Review/Analytics Spam
- **Danger Level:** 🟡 **MEDIUM–HIGH**
- **Could it hit RestoQR?** **Yes** — public review submission, analytics batching, and image resizing endpoints can be flooded.
- **Security Measures Implemented:**
  - `add_comment` RPC enforces a server-side rate limit (**max 5 reviews/hour** per user or guest) and `1000`-character limit.
  - `track_events` RPC enforces idempotent `batch_id` deduplication and caps batches at `200` events / `50` counter delta.
  - `server.mjs` enforces `16 KB` max JSON body (`413`), `8 MB` / `40M`-pixel image caps, `requestTimeout = 30s`, `headersTimeout = 15s`, and `150`-entry bounded LRU image cache.

---

### 13. Clickjacking & UI Redressing
- **Danger Level:** 🟡 **MEDIUM**
- **Could it hit RestoQR?** **Yes** — without framing headers, an attacker can embed `#login` or `#profile` in a hidden iframe to trick users into clicking "Delete Account" or submitting credentials.
- **Security Measures Implemented:**
  - Added `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'` to both `server.mjs` and `firebase.json`.

---

### 14. Cross-Site Request Forgery (CSRF) & Cross-Origin Leaks (XS-Leaks)
- **Danger Level:** 🟡 **MEDIUM**
- **Could it hit RestoQR?** **Low–Medium** — auth uses `Authorization: Bearer <JWT>` (immune to ambient cookie CSRF), but cross-origin window isolation & CORS still matter.
- **Security Measures Implemented:**
  - Added `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Referrer-Policy: strict-origin-when-cross-origin`, and CSP `form-action 'self'` in `server.mjs` and `firebase.json`.
- **Recommended Action (Before Production Launch):**
  - Lock `Access-Control-Allow-Origin` in Supabase Edge Functions (`send_otp`, `verify_otp`, `change_password`, `delete_user`, `is_user_exists`) from `*` to your exact production origin(s) once your final domain is live.

---

### 15. Open Redirect & Unsafe URL Protocol Injection (`javascript:` / `data:`)
- **Danger Level:** 🟡 **MEDIUM**
- **Could it hit RestoQR?** **Yes** — banner `redirect_url`, restaurant phone/maps links, and `/api/image` 302 fallback handle external URLs.
- **Security Measures Implemented:**
  - `setSafeHref()` in `js/state.js` strictly allows only `#`, same-origin `/`, `https:`, `http:`, `mailto:`, and `tel:` (blocking `javascript:`, `data:`, `vbscript:`).
  - Banner clicks in `js/menu.js` validate `parsed.protocol === "https:" || "http:"` and always open with `"noopener,noreferrer"`.
  - `server.mjs` `/api/image` 302 fallback can only redirect to a validated local asset or an allowlisted host.

---

### 16. Account Enumeration via Auth & Email-Check Endpoints
- **Danger Level:** 🟡 **MEDIUM**
- **Could it hit RestoQR?** **Yes** — `is_user_exists`, `check_email_exists`, and `get_account_providers` reveal whether an email is registered (standard UX trade-off for signup/Google-provider guidance).
- **Security Measures Implemented:**
  - Stripped all sensitive data (only boolean/provider name returned; `get_user_by_email` revoked from public).
  - Rate-limited `send_otp` per email.
- **Recommended Action:** Enable **Cloudflare Turnstile** (supported natively in Supabase Auth) on Login, Sign Up, and Forgot Password before public launch to stop automated email harvesting.

---

### 17. Transport Downgrade, MIME Sniffing & Browser Feature Abuse
- **Danger Level:** 🟡 **MEDIUM**
- **Could it hit RestoQR?** **Yes** — missing HSTS, `nosniff`, and `Permissions-Policy` leave browsers open to SSL-stripping and MIME confusion.
- **Security Measures Implemented:**
  - Added `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `upgrade-insecure-requests`, `X-Content-Type-Options: nosniff`, and `Permissions-Policy: camera=(), microphone=(), payment=(), usb=(), geolocation=(self)` in `firebase.json` (and all non-HTTPS-only headers in `server.mjs`).

---

### 18. Client-Side Token Theft & Verbose Error / Stack-Trace Leakage
- **Danger Level:** 🟡 **MEDIUM**
- **Could it hit RestoQR?** **Yes** — previously Edge Functions returned raw `error.message` on `500` responses, and any XSS could read `localStorage` tokens.
- **Security Measures Implemented:**
  - Hardened Edge Functions (`send_otp`, `verify_otp`, `change_password`) to log details server-side via `console.error` and return generic safe error messages to clients.
  - Password reset tokens are never written to `localStorage` or `sessionStorage` (in-memory only, deleted immediately after use).
  - Strict `script-src 'self'` CSP blocks injected scripts from reading Supabase session storage.

---

### 19. Vulnerable Third-Party Dependencies (`npm` / Native Image Libraries)
- **Danger Level:** 🟡 **MEDIUM**
- **Could it hit RestoQR?** **Low in production** — the deployed website is pure static HTML/CSS/JS with zero runtime npm packages (`sharp` is a `devDependency` used only in local dev/build).
- **Security Measures Implemented:**
  - Pinned exact vendor versions under `js/vendor/` and committed `package-lock.json`.
  - `firebase.json` excludes `node_modules/`, `server.mjs`, and `scripts/` from production deployments.
  - **Ongoing hygiene:** Run `npm audit` monthly and update `sharp` / vendor bundles when advisories drop.

---

## 🟢 LOW–MEDIUM Threats (20)

### 20. Automated Scraping, Bot Abuse & AI-Driven API Probing (2025–2026 Trend)
- **Danger Level:** 🟢 **LOW–MEDIUM**
- **Could it hit RestoQR?** **Yes** — automated bots and scrapers target public directories, review forms, and OTP endpoints.
- **Security Measures Implemented:**
  - Server-side rate limits on `send_otp` (20s cooldown, 5/hr), `verify_otp` (5 attempts), and `add_comment` (5/hr).
  - PII (`user_phone`) and `guest_id` stripped from public reads so scrapers cannot harvest customer contact info.
  - Analytics RPC (`track_events`) enforces idempotent batching and strict per-batch caps.
- **Recommended Action (Production):** Place your production domain behind **Cloudflare** (free WAF + Bot Fight Mode + rate-limiting rules) or enable **Supabase Auth CAPTCHA (Turnstile)**.

---

## ✅ Remaining 1-Click Production Checklist (Outside Repo)
1. **Supabase Dashboard → Auth → Attack Protection:** Enable **Leaked Password Protection (HaveIBeenPwned)** and set minimum password length to **8**.
2. **Supabase Dashboard → Auth → Bot Protection:** Enable **Cloudflare Turnstile** for Sign Up / Login / Password Reset.
3. **Edge Functions CORS:** Once your final production domain is live, replace `"Access-Control-Allow-Origin": "*"` in Edge Functions with your production domain.
4. **Static Hosting:** Deploy with [firebase.json](file:///e:/resto_qr_web/firebase.json) (or mirror its headers on Cloudflare Pages / Netlify / Vercel) so HSTS, CSP, and framing headers are active in production.
