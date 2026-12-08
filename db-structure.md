# Supabase Database & Cloud Functions Structure

**Project:** `AhmedAbdElrahman117's Project` (`kmzvxuzparxejoiawtoy`)  
**Region:** `eu-west-1` | **Postgres:** `17.6.1.063`

> [!WARNING]
> **Security Advisory:** Row Level Security (RLS) is currently **disabled** on all 17 `public` tables. Any client with the `anon` key can read or modify all rows until RLS is enabled and policies are added.

---

## 1. Database Tables (`public` schema)

### `public.users` (1 row)
Stores restaurant owner / operator profile records linked to `auth.users`.

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | — | PK (`profiles_pkey`), FK → `auth.users(id)` |
| `email` | `text` | NO | — | |
| `phone` | `text` | NO | — | |
| `user_name` | `text` | YES | — | |
| `created_at` | `timestamptz` | YES | `now()` | |

---

### `public.restaurants` (4 rows)
Stores restaurant business details, geolocation, and generated menu URL. *(Note: `rating` was removed from `restaurants`; ratings are now stored per review in `public.comments`.)*

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| `owner_id` | `uuid` | NO | — | FK → `public.users(id)` |
| `restaurant_name` | `text` | NO | — | |
| `restaurant_address` | `text` | NO | — | |
| `restaurant_logo_url` | `text` | NO | — | |
| `restaurant_description` | `text` | YES | — | |
| `created_at` | `timestamptz` | YES | `now()` | |
| `menu_url` | `text` | YES | — | Populated by `on_restaurant_created` trigger |
| `latitude` | `double precision` (`float8`) | YES | — | |
| `longitude` | `double precision` (`float8`) | YES | — | |
| `opens_at` | `time with time zone` (`timetz`) | NO | — | Opening time with timezone offset |
| `closes_at` | `time with time zone` (`timetz`) | NO | — | Closing time with timezone offset |

---

### `public.menus` (4 rows)
Stores the digital menu record for each restaurant (1:1 with `restaurants`).

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| `restaurant_id` | `uuid` | NO | — | FK → `public.restaurants(id)`, UNIQUE |
| `title` | `text` | NO | `'Main Menu'` | |
| `created_at` | `timestamptz` | YES | `now()` | |
| `views_count` | `integer` (`int4`) | NO | `0` | |

---

### `public.menu_theme` (4 rows)
Stores UI theme configuration for a restaurant's menu (1:1 with `menus`).

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| `menu_id` | `uuid` | NO | — | FK → `public.menus(id)`, UNIQUE |
| `primary_color` | `text` | NO | `'#FF0EA5E9'` | |
| `background_color` | `text` | NO | `'#FFFFFF'` | |
| `font_family` | `text` | NO | `'Roboto'` | |
| `card_radius` | `integer` (`int4`) | NO | `12` | |
| `card_elevation` | `integer` (`int4`) | NO | `12` | |
| `created_at` | `timestamptz` | YES | `now()` | |

---

### `public.categories` (13 rows)
Stores menu categories and cached item counts.

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| `menu_id` | `uuid` | NO | — | FK → `public.menus(id)` |
| `name` | `text` | NO | — | |
| `image_url` | `text` | YES | — | |
| `is_visible` | `boolean` | NO | `true` | |
| `created_at` | `timestamptz` | YES | `now()` | |
| `items_count` | `smallint` (`int2`) | YES | `'0'::smallint` | Maintained by `trigger_update_category_items_count` |

---

### `public.menu_items` (17 rows)
Stores individual dishes/items belonging to a category and restaurant.

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| `category_id` | `uuid` | NO | — | FK → `public.categories(id)` |
| `restaurant_id` | `uuid` | NO | — | FK → `public.restaurants(id)` |
| `owner_id` | `uuid` | NO | — | FK → `public.users(id)` |
| `name` | `text` | NO | — | |
| `description` | `text` | YES | — | |
| `price` | `text` | NO | — | |
| `image_urls` | `text[]` (`ARRAY`) | YES | — | |
| `is_visible` | `boolean` | NO | `true` | |
| `created_at` | `timestamptz` | YES | `now()` | |
| `views_count` | `integer` (`int4`) | NO | `0` | |
| `discount` | `text` | YES | — | |
| `expires_at` | `timestamptz` | YES | — | |
| `discount_percent` | `text` | YES | — | |
| `ingredients` | `text[]` (`ARRAY`) | YES | — | |

---

### `public.banners` (8 rows)
Stores promotional banner images for a menu, with optional redirect URL and expiration.

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| `menu_id` | `uuid` | NO | — | FK → `public.menus(id)` |
| `image_url` | `text` | NO | — | |
| `redirect_url` | `text` | YES | — | |
| `is_live` | `boolean` | NO | `true` | |
| `created_at` | `timestamptz` | YES | `now()` | |
| `interactions` | `smallint` (`int2`) | YES | `'0'::smallint` | |
| `expires_at` | `timestamptz` | YES | — | |

---

### `public.offers` (2 rows)
Stores promotional bundle/special offers for a menu.

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint` (`int8`) | NO | — | PK |
| `menu_id` | `uuid` | NO | — | FK → `public.menus(id)` |
| `restaurant_id` | `uuid` | NO | — | FK → `public.restaurants(id)` |
| `owner_id` | `uuid` | NO | — | FK → `public.users(id)` |
| `name` | `text` | NO | — | |
| `description` | `text` | NO | — | |
| `price` | `text` | NO | — | |
| `image_url` | `text` | NO | — | |
| `is_visible` | `boolean` | YES | `true` | |
| `views_count` | `bigint` (`int8`) | YES | `'0'::bigint` | |
| `starts_at` | `timestamptz` | YES | — | |
| `ends_at` | `timestamptz` | YES | — | |
| `created_at` | `timestamptz` | YES | `now()` | |

---

### `public.offer_items` (3 rows)
Junction table linking `offers` to `menu_items`.

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint` (`int8`) | NO | — | PK |
| `offer_id` | `bigint` (`int8`) | NO | — | FK → `public.offers(id)` |
| `item_id` | `uuid` | NO | — | FK → `public.menu_items(id)` |
| `created_at` | `timestamptz` | YES | `now()` | |

---

### `public.events`
Stores analytics events using the `public."Event-Type"` enum (`banner-interaction`, `menu-visit`, `item-visit`, `item-add-to-cart`, `offer-visit`, `offer-add-to-cart`, `unknown`).

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| `menu_id` | `uuid` | NO | — | FK → `public.menus(id)` |
| `restaurant_id` | `uuid` | YES | — | FK → `public.restaurants(id)` |
| `event_type` | `public."Event-Type"` (`enum`) | NO | `'unknown'::"Event-Type"` | Enum value |
| `item_id` | `uuid` | YES | — | FK → `public.menu_items(id)` |
| `offer_id` | `bigint` (`int8`) | YES | — | FK → `public.offers(id)` |
| `banner_id` | `uuid` | YES | — | FK → `public.banners(id)` |
| `session_id` | `uuid` | YES | — | Persistent browser session UUID |
| `metadata` | `jsonb` | YES | — | Optional event context payload |
| `created_at` | `timestamptz` | YES | `now()` | |

---

### `public.otp_codes` (3 rows)
Stores temporary 4-digit email verification OTP codes (15-minute expiry).

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| `email` | `text` | NO | — | |
| `code` | `text` | NO | — | |
| `created_at` | `timestamptz` | YES | `now()` | |
| `expires_at` | `timestamptz` | YES | — | |

---

### `public.versions` (0 rows)
Stores app version metadata and mandatory update flags.

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint` (`int8`) | NO | — | PK |
| `version` | `text` | NO | — | |
| `mandatory` | `boolean` | NO | `false` | |
| `url` | `text` | NO | — | |
| `created_at` | `timestamptz` | NO | `now()` | |

---

### `public.maintenance` (1 row)
Stores global maintenance mode flag.

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint` (`int8`) | NO | — | PK |
| `is_under_maintenance` | `boolean` | NO | `false` | |
| `updated_at` | `timestamptz` | NO | `now()` | |

---

### `public.comments` (10 rows)
Stores diner reviews, 1–5 star ratings, and comments per restaurant.

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigint` (`int8`) | NO | — | PK (`comments_pkey`) |
| `restaurant_id` | `uuid` | YES | — | FK → `public.restaurants(id)` |
| `comment` | `text` | YES | — | |
| `rating` | `smallint` (`int2`) | YES | — | 1 to 5 stars |
| `created_at` | `timestamptz` | NO | `now()` | |
| `user_id` | `uuid` | YES | — | FK → `public.users(id)` |
| `guest_id` | `uuid` | YES | — | Browser-generated guest UUID for anonymous review ownership (indexed) |
| `user_name` | `text` | NO | — | Synced from `users.user_name` via `on_user_name_updated` |

---

### `public.analytics_processed_batches` (7 rows)
Idempotency log preventing duplicate processing of retried analytics batches (cleaned hourly via `pg_cron` job `cleanup_analytics_processed_batches` for rows older than 24h).

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `batch_id` | `uuid` | NO | — | PK |
| `processed_at` | `timestamptz` | NO | `now()` | Indexed |

---

### `public.favorite_restaurants` (0 rows)
Stores customer-favorited restaurants (composite PK per user and restaurant).

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `user_id` | `uuid` | NO | — | Composite PK, FK → `public.users(id)` |
| `restaurant_id` | `uuid` | NO | — | Composite PK, FK → `public.restaurants(id)` |
| `created_at` | `timestamptz` | NO | `now()` | |

---

### `public.favorite_menu_items` (0 rows)
Stores customer-favorited menu items/dishes (composite PK per user and menu item).

| Column | Type | Nullable | Default | Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `user_id` | `uuid` | NO | — | Composite PK, FK → `public.users(id)` |
| `menu_item_id` | `uuid` | NO | — | Composite PK, FK → `public.menu_items(id)` |
| `created_at` | `timestamptz` | NO | `now()` | |

---

## 2. Database Enums (`public` schema)

| Enum Name | Values | Used By |
| :--- | :--- | :--- |
| `"Event-Type"` | `banner-interaction`, `menu-visit`, `item-visit`, `item-add-to-cart`, `offer-visit`, `offer-add-to-cart`, `add-to-favorite`, `add-restaurant-to-favorite`, `unknown` | `public.events.event_type` (default `'unknown'`) |

---

## 3. Database Triggers

| Trigger | Table | Timing & Event | Function Executed | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `on_restaurant_created` | `public.restaurants` | `BEFORE INSERT` | `set_restaurant_menu_url()` | Sets `new.menu_url` to `'https://yourdomain.com/menu/' \|\| new.id`. |
| `trigger_update_category_items_count` | `public.menu_items` | `AFTER INSERT / UPDATE / DELETE` | `update_category_items_count()` | Increments `categories.items_count` on insert, decrements on delete, and moves count between old and new `category_id` on update. |
| `on_user_name_updated` | `public.users` | `AFTER UPDATE` | `sync_comment_user_name()` | Updates `comments.user_name` whenever a user's `user_name` changes. |

---

## 4. Database Functions (`public` schema)

| Function | Arguments | Returns | Security | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `complete_signup` | `p_id`, `p_email`, `p_user_name`, `p_phone`, `p_restaurant_name`, `p_restaurant_address`, `p_restaurant_logo_url`, `p_restaurant_description`, `p_latitude`, `p_longitude`, `p_opens_at DEFAULT NULL`, `p_closes_at DEFAULT NULL` | `jsonb` | `DEFINER` | Inserts `users`, `restaurants` (including `opens_at`/`closes_at`), default `menus`, and default `menu_theme` rows in one transaction and returns a flat JSON profile with `opens_at`, `closes_at`, and `is_open_now`. |
| `user_login` | `p_id uuid` | `jsonb` | `DEFINER` | Fetches user profile joined with `restaurants` (including `opens_at`, `closes_at`, `is_open_now`), `menus`, and `menu_theme` for login hydration. |
| `login_customer` | — | `SETOF users` | `DEFINER` | Requires `auth.uid()` (raises `28000` if unauthenticated) and returns the signed-in customer's row (`id`, `email`, `phone`, `user_name`, `created_at`) from `public.users`. |
| `sign_in_customer` | `p_id uuid`, `p_user_name text`, `p_email text`, `p_phone text` | `SETOF users` | `DEFINER` | Validates required fields (`22004`), caller ownership (`42501`), and matching `auth.users` `(id, email)` (`23503`), then upserts the customer profile into `public.users` and returns the row. |
| `update_profile` | `p_id`, `p_user_name`, `p_phone`, `p_restaurant_name`, `p_restaurant_address`, `p_restaurant_logo_url`, `p_restaurant_description`, `p_latitude`, `p_longitude`, `p_opens_at DEFAULT NULL`, `p_closes_at DEFAULT NULL` | `jsonb` | `DEFINER` | Updates `users` and `restaurants` (including lat/lng and `opens_at`/`closes_at`) and returns the updated profile JSON with `is_open_now`. |
| `check_email_exists` | `email_input text` | `boolean` | `DEFINER` | Checks if an email exists in `auth.users` (called by `is_user_exists` edge function). |
| `get_user_by_email` | `user_email text` | `jsonb` | `DEFINER` | Returns `auth.users` row as JSONB by email (called by `change_password` edge function). |
| `add_category` | `p_menu_id`, `p_name`, `p_image_url`, `p_is_visible` | `categories` | `INVOKER` | Inserts a new category and returns the created row. |
| `update_category` | `p_id`, `p_name`, `p_image_url`, `p_is_visible` | `categories` | `INVOKER` | Updates a category and returns the updated row. |
| `get_categories` | `p_menu_id uuid` | `SETOF categories` | `INVOKER` | Returns categories for a menu ordered by `created_at desc`. |
| `get_categories_with_items` | `p_menu_id uuid` | `jsonb` | `DEFINER` | Returns visible categories with nested `items` array (where `is_visible = true`). |
| `add_item` | `p_category_id`, `p_restaurant_id`, `p_owner_id`, `p_name`, `p_price`, `p_description`, `p_image_url[]`, `p_is_visible`, `p_discount`, `p_expires_at`, `p_ingredients[]` | `menu_items` | `DEFINER` | Inserts a new menu item and returns the created row. |
| `update_item` *(overload 1)* | `p_id`, `p_category_id`, `p_name`, `p_price`, `p_description`, `p_image_urls[]`, `p_is_visible`, `p_discount`, `p_expires_at` | `menu_items` | `DEFINER` | Legacy overload (note: references `p_item_id` / `p_ingredients` which are not in its parameter list). |
| `update_item` *(overload 2)* | `p_item_id`, `p_category_id`, `p_name`, `p_price`, `p_description`, `p_image_urls[]`, `p_is_visible`, `p_discount`, `p_expires_at`, `p_ingredients[]` | `menu_items` | `DEFINER` | Updates a menu item by `p_item_id` and returns the updated row. |
| `get_items` | `p_category_id uuid` | `SETOF menu_items` | `INVOKER` | Returns items for a category ordered by `created_at desc`. |
| `get_all_menu_items` | `p_menu_id uuid` | `SETOF menu_items` | `DEFINER` | Returns all items for a menu ordered alphabetically by `name asc`. |
| `add_banner` | `p_menu_id`, `p_image_url`, `p_redirect_url`, `p_is_live`, `p_expires_at` | `banners` | `INVOKER` | Inserts a new banner and returns the created row. |
| `update_banner` | `p_banner_id`, `p_image_url`, `p_redirect_url`, `p_is_live`, `p_expires_at` | `banners` | `INVOKER` | Updates a banner and returns the updated row. |
| `get_active_banners` | `p_menu_id uuid` | `SETOF banners` | `DEFINER` | Returns non-expired banners (`expires_at is null or expires_at > now()`) for a menu. |
| `add_offer` | `p_menu_id`, `p_restaurant_id`, `p_owner_id`, `p_item_ids[]`, `p_name`, `p_description`, `p_price`, `p_image_url`, `p_is_visible`, `p_starts_at`, `p_ends_at` | `jsonb` | `DEFINER` | Inserts an offer, links `offer_items`, and returns offer JSON with nested `items`. |
| `update_offer` | `p_offer_id`, `p_item_ids[]`, `p_name`, `p_description`, `p_price`, `p_image_url`, `p_is_visible`, `p_starts_at`, `p_ends_at` | `jsonb` | `DEFINER` | Updates an offer, replaces its `offer_items`, and returns offer JSON with nested `items`. |
| `get_offers` | `p_menu_id uuid` | `jsonb` | `DEFINER` | Returns all offers for a menu with nested `items` ordered by `created_at desc`. |
| `get_all_standard_stats` | `p_menu_id uuid` | `json` | `DEFINER` | Computes `day`, `week`, and `month` analytics (`totalMenuViews`, `totalItemViews`, `totalPromoClicks`, `growthPercentage`, `chartData`) from `events`. *(Note: still filters with underscores `'menu_visit'`/`'item_visit'`/`'banner_interaction'` rather than the new hyphenated `"Event-Type"` enum values.)* |
| `get_custom_dashboard_stats` | `p_menu_id`, `p_start_time`, `p_end_time` | `json` | `DEFINER` | Computes analytics for a custom date range with adaptive hourly/daily/monthly `chartData` buckets. *(Note: still filters with underscores `'menu_visit'`/`'item_visit'`/`'banner_interaction'`.)* |
| `set_restaurant_menu_url` | — | `trigger` | `INVOKER` | Trigger function for `on_restaurant_created`. |
| `update_category_items_count` | — | `trigger` | `INVOKER` | Trigger function for `trigger_update_category_items_count`. |
| `add_comment` | `p_restaurant_id uuid`, `p_comment text`, `p_rating smallint`, `p_user_name text DEFAULT NULL`, `p_guest_id uuid DEFAULT NULL` | `comments` | `DEFINER` | Inserts a new review with required rating (1–5) and optional comment. Uses `auth.uid()` + `public.users.user_name` when signed in, or requires `p_user_name` + `p_guest_id` for guest visitors. |
| `get_comments` | `p_restaurant_id uuid`, `p_limit int DEFAULT 20`, `p_offset int DEFAULT 0`, `p_guest_id uuid DEFAULT NULL` | `TABLE(..., is_owner boolean)` | `DEFINER` | Returns paginated comments for a restaurant ordered by `created_at desc, id asc` with `is_owner` matching `auth.uid()` or `p_guest_id`. |
| `update_comment` | `p_comment_id bigint`, `p_comment text DEFAULT NULL`, `p_rating smallint DEFAULT NULL`, `p_guest_id uuid DEFAULT NULL` | `comments` | `DEFINER` | Updates comment text/rating if owned by `auth.uid()` or matching `p_guest_id`. |
| `remove_comment` | `p_comment_id bigint`, `p_guest_id uuid DEFAULT NULL` | `boolean` | `DEFINER` | Deletes a comment if `auth.uid()` is the author/restaurant owner or if `guest_id` matches `p_guest_id`. |
| `sync_comment_user_name` | — | `trigger` | `DEFINER` | Trigger function for `on_user_name_updated`; keeps `comments.user_name` in sync with `users.user_name`. |
| `track_events` | `p_batch_id uuid`, `p_events jsonb DEFAULT '[]'`, `p_counters jsonb DEFAULT '{}'` | `jsonb` | `DEFINER` | Idempotent bulk analytics RPC (granted to `anon`, `authenticated`). Deduplicates via `analytics_processed_batches`, clamps counter increments (`1..50`), validates entity ownership, increments existing entity counters (`menu_items.views_count`, `offers.views_count`, `banners.interactions`, `menus.views_count`), and inserts all discrete events into `public.events`. |
| `is_restaurant_open_now` | `p_opens_at timetz`, `p_closes_at timetz`, `p_now timestamptz DEFAULT now()` | `boolean` | `INVOKER` | Evaluates whether a restaurant is open in Supabase server time (`UTC`-normalized `timetz`), handling same-day hours, overnight wraparound (e.g. `18:00`–`02:00`), 24-hour (`opens_at = closes_at`), and `NULL` hours. |
| `get_restaurant_details` | `p_restaurant_id uuid`, `p_comments_limit integer DEFAULT 15`, `p_guest_id uuid DEFAULT NULL` | `jsonb` | `INVOKER` | Single-call restaurant menu payload wrapped in `{ ok, data | error }` (granted to `anon`, `authenticated`): returns `server_now`, `restaurant` (with owner `phone`, `opens_at`, `closes_at`, `is_open_now`, `is_favorite`), `menu` + nested `theme`, visible `categories` with nested visible `items` (discount nulled when expired) & `is_favorite`, live `banners`, active `offers` with nested `items`, `rating_summary`, and `recent_comments` (owner comments first, newest-first, with `guest_id` & `is_owner`). |

---

## 5. Cloud Edge Functions

**Base URL:** `https://kmzvxuzparxejoiawtoy.supabase.co/functions/v1/<slug>`

> [!WARNING]
> **Edge Functions Security Advisory:** 8 of 9 deployed functions have `verify_jwt: false`. In particular, `change_password` and `delete_user` invoke Supabase Auth Admin APIs (`SUPABASE_SERVICE_ROLE_KEY`) without JWT verification or server-side OTP token validation, and `upload_image` / `delete_image` / `delete_multiple_images` expose Cloudinary upload/delete operations without caller authentication.

### Overview

| Slug | Status | `verify_jwt` | CORS | External / DB Dependencies | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `send_otp` | ACTIVE (v12) | `false` | Full | `public.otp_codes`, Resend API | Generates a 4-digit OTP (15-min expiry), stores it, and emails it via Resend. |
| `verify_otp` | ACTIVE (v8) | `false` | Full | `public.otp_codes` | Verifies the latest OTP for an email and deletes it on match or expiry. |
| `is_user_exists` | ACTIVE (v6) | `false` | Full | RPC `check_email_exists` | Checks whether an email exists in `auth.users`. |
| `change_password` | ACTIVE (v6) | `false` | Full | RPC `get_user_by_email`, Auth Admin | Resets a user's password by email using `auth.admin.updateUserById`. |
| `delete_user` | ACTIVE (v4) | `false` | None | Auth Admin | Permanently deletes a user from `auth.users` by `user_id`. |
| `upload_image` | ACTIVE (v11) | `false` | Full | Cloudinary Upload API | Uploads a `multipart/form-data` image to a specified Cloudinary folder. |
| `delete_image` | ACTIVE (v5) | `false` | Full | Cloudinary Admin API | Deletes a single Cloudinary image by its full URL. |
| `delete_multiple_images` | ACTIVE (v5) | `false` | Full | Cloudinary Admin API | Bulk-deletes an array of Cloudinary images by their URLs. |
| `get_map_key` | ACTIVE (v2) | `true` | None | Env secret `MAP_KEY` | Returns the Maps API key to authenticated callers. |

---

### 5.1 Auth & OTP Functions

#### `send_otp` (v11)
- **Auth:** `verify_jwt: false`
- **CORS:** Handles `OPTIONS` (`Access-Control-Allow-Origin: *`), but `POST` responses omit CORS headers.
- **Secrets:** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`
- **Request (`POST` JSON):**
  ```json
  { "email": "user@example.com" }
  ```
- **Behavior:**
  1. Generates a random 4-digit numeric OTP (`1000`–`9999`).
  2. Inserts `{ email, code, expires_at: now + 15min }` into `public.otp_codes` via Service Role client.
  3. Sends an HTML verification email via `POST https://api.resend.com/emails` (`from: "restqr@resend.dev"`).
- **Responses:**
  - `200`: `{ "status": 200, "message": "OTP sent successfully", "data": { "id": "<resend_id>" } }`
  - `400`: Missing `email`.
  - `500`: `{ "status": 500, "message": "Failed to send OTP", "error": ... }`

#### `verify_otp` (v7)
- **Auth:** `verify_jwt: false`
- **CORS:** None
- **Secrets:** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- **Request (`POST` JSON):**
  ```json
  { "email": "user@example.com", "code": "1234" }
  ```
- **Behavior:**
  1. Queries the latest row in `public.otp_codes` for `email` (`order by created_at desc limit 1`).
  2. If not found → returns `404`.
  3. If expired (`now > expires_at`) → deletes the row and returns `400` (`"Expired"`).
  4. If `record.code === code` → deletes the row and returns `200`.
  5. If mismatched (and not expired) → keeps the row to allow retries and returns `400` (`"Invalid Code"`).
- **Responses:**
  - `200`: `{ "status": 200, "message": "Verification successful.", "data": { "verified": true } }`
  - `400`: Missing fields, expired code, or invalid code.
  - `404`: No OTP found for the email.

#### `is_user_exists` (v6)
- **Auth:** `verify_jwt: false`
- **CORS:** Full (`Access-Control-Allow-Origin: *`, `Access-Control-Allow-Headers: authorization, x-client-info, apikey, content-type`)
- **Secrets:** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- **Request (`POST` JSON):**
  ```json
  { "email": "user@example.com" }
  ```
- **Behavior:** Calls `check_email_exists({ email_input: email })` RPC using the Service Role client.
- **Responses:**
  - `200`: `{ "exists": true | false }`
  - `400`: `{ "error": "<message>" }`

#### `change_password` (v6)
- **Auth:** `verify_jwt: false`
- **CORS:** Full (`Access-Control-Allow-Origin: *`, `Access-Control-Allow-Headers: authorization, x-client-info, apikey, content-type`)
- **Secrets:** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- **Request (`POST` JSON):**
  ```json
  { "email": "user@example.com", "new_password": "newStrongPassword" }
  ```
- **Behavior:** Looks up the user via `get_user_by_email({ user_email: email })` RPC, then updates their password with `supabaseAdmin.auth.admin.updateUserById(userId, { password: new_password })`.
- **Responses:**
  - `200`: `{ "success": true, "userId": "<uuid>" }`
  - `400`: `{ "error": "<message>" }`
- **Note:** Does not validate a server-side OTP verification token before changing the password.

#### `delete_user` (v4)
- **Auth:** `verify_jwt: false`
- **CORS:** None
- **Secrets:** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- **Request (`POST` JSON):**
  ```json
  { "user_id": "<uuid>" }
  ```
- **Behavior:** Calls `supabaseAdmin.auth.admin.deleteUser(user_id)`.
- **Responses:**
  - `200`: `{ "message": "User deleted successfully", "user": ... }`
  - `400`: Missing `user_id`.
  - `500`: `{ "error": "<message>" }`

---

### 5.2 Media / Cloudinary Functions

#### `upload_image` (v11)
- **Auth:** `verify_jwt: false`
- **CORS:** Full (`OPTIONS` + `Access-Control-Allow-Origin: *` on responses)
- **Secrets:** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`
- **Request (`POST` `multipart/form-data`):**
  - `path` (string): Target Cloudinary folder path (sent to Cloudinary as `folder`).
  - `file` (File/Blob): Image file to upload.
- **Behavior:** Forwards the file and unsigned `upload_preset` to `POST https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`.
- **Responses:**
  - `200`: `{ "image_url": "<cloudinary_secure_url>" }`
  - `400`: `{ "error": "<message>" }` (missing `path`/`file` or Cloudinary error).

#### `delete_image` (v5)
- **Auth:** `verify_jwt: false`
- **CORS:** Full (`OPTIONS` + `Access-Control-Allow-Origin: *` on responses)
- **Secrets:** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- **Request (`POST` JSON):**
  ```json
  { "image_url": "https://res.cloudinary.com/<cloud>/image/upload/v123/folder/img.jpg" }
  ```
- **Behavior:**
  1. Extracts Cloudinary `public_id` by splitting on `/upload/`, stripping optional transformation segments and the `v<digits>/` version prefix (`/^(?:.*?\/)?v\d+\//`), and removing the file extension.
  2. Sends `DELETE https://api.cloudinary.com/v1_1/${cloudName}/resources/image/upload?public_ids[]=<encodedPublicId>` authenticated via HTTP Basic Auth (`apiKey:apiSecret`).
- **Responses:**
  - `200`: `{ "success": true, "deleted": { "<public_id>": "deleted" | "not_found" } }`
  - `400`: `{ "error": "<message>" }`

#### `delete_multiple_images` (v5)
- **Auth:** `verify_jwt: false`
- **CORS:** Full (`OPTIONS` + `Access-Control-Allow-Origin: *` on responses)
- **Secrets:** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- **Request (`POST` JSON):**
  ```json
  { "image_urls": ["https://res.cloudinary.com/.../a.jpg", "https://res.cloudinary.com/.../b.png"] }
  ```
- **Behavior:**
  1. Validates `image_urls` is a non-empty array and extracts valid `public_id`s (silently skips unparseable URLs; strips leading `^v\d+\/` and file extension, without stripping transformation segments).
  2. Chains `public_ids[]=<id>` query params and sends a bulk `DELETE` to Cloudinary Admin API with Basic Auth.
- **Responses:**
  - `200`: `{ "success": true, "deleted": { "<public_id>": "deleted" | "not_found", ... } }`
  - `400`: `{ "error": "<message>" }` (empty array, no valid URLs, or Cloudinary error).

---

### 5.3 Config / Secrets Functions

#### `get_map_key` (v2)
- **Auth:** `verify_jwt: true` (requires a valid Supabase JWT in `Authorization: Bearer <token>`)
- **CORS:** None (intended for native/Flutter clients; uses `Deno.serve` with `jsr:@supabase/functions-js/edge-runtime.d.ts`)
- **Secrets:** `MAP_KEY`
- **Request:** Authenticated request (no body required).
- **Behavior:** Reads `Deno.env.get('MAP_KEY')` and returns it.
- **Responses:**
  - `200`: `{ "mapKey": "<key>" }`
  - `404`: `{ "error": "Secret MAP_KEY not found in environment." }`

---

### 5.4 Environment Secrets Required

| Secret | Used By |
| :--- | :--- |
| `SUPABASE_URL` | `send_otp`, `verify_otp`, `is_user_exists`, `change_password`, `delete_user` |
| `SUPABASE_SERVICE_ROLE_KEY` | `send_otp`, `verify_otp`, `is_user_exists`, `change_password`, `delete_user` |
| `RESEND_API_KEY` | `send_otp` |
| `CLOUDINARY_CLOUD_NAME` | `upload_image`, `delete_image`, `delete_multiple_images` |
| `CLOUDINARY_UPLOAD_PRESET` | `upload_image` |
| `CLOUDINARY_API_KEY` | `delete_image`, `delete_multiple_images` |
| `CLOUDINARY_API_SECRET` | `delete_image`, `delete_multiple_images` |
| `MAP_KEY` | `get_map_key` |
