"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const STATIC_HASH_MAP: Record<string, string> = {
  "#top": "/",
  "#restaurants": "/restaurants",
  "#about": "/about",
  "#cart": "/cart",
  "#favorites": "/favorites",
  "#profile": "/profile",
  "#login": "/login",
  "#signup": "/signup",
  "#forgot-password": "/forgot-password",
  "#verify-code": "/verify-code",
  "#reset-password": "/reset-password",
  "#change-password": "/reset-password",
  "#password-changed": "/password-changed",
  "#account-created": "/account-created",
  "#complete-profile": "/complete-profile"
};

/**
 * Ensures printed restaurant QR codes & legacy bookmarks using `#menu/<uuid>`
 * or `#dish/<rid>/<iid>` transparently route to Next.js App Router URLs.
 */
export function HashRedirectBridge() {
  const router = useRouter();

  useEffect(() => {
    const checkHash = () => {
      const hash = window.location.hash;
      if (!hash || hash.startsWith("#access_token=") || hash.startsWith("#error=")) {
        return;
      }
      if (hash in STATIC_HASH_MAP) {
        router.replace(STATIC_HASH_MAP[hash]!);
        return;
      }
      if (hash.startsWith("#menu/")) {
        const restaurantId = hash.slice("#menu/".length);
        if (restaurantId) {
          router.replace(`/menu/${restaurantId}`);
        }
        return;
      }
      if (hash.startsWith("#dish/")) {
        const rest = hash.slice("#dish/".length);
        const [restaurantId, itemId] = rest.split("/");
        if (restaurantId && itemId) {
          router.replace(`/dish/${restaurantId}/${itemId}`);
        }
      }
    };

    checkHash();
    window.addEventListener("hashchange", checkHash);
    return () => window.removeEventListener("hashchange", checkHash);
  }, [router]);

  return null;
}
