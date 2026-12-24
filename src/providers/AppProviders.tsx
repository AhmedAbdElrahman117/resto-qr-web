"use client";

import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import { I18nProvider } from "@/providers/I18nProvider";
import { ThemeProvider, useTheme } from "@/providers/ThemeProvider";
import { AppStateProvider } from "@/providers/AppStateProvider";
import { AuthProvider, isAuthPath } from "@/providers/AuthProvider";
import { CartProvider } from "@/providers/CartProvider";
import { FavoritesProvider } from "@/providers/FavoritesProvider";
import { RestoQRAnalytics } from "@/lib/analytics";

function RouteLifecycleSync({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { clearMenuTheme } = useTheme();

  // Initialize batched analytics once
  useEffect(() => {
    RestoQRAnalytics.init();
    return () => RestoQRAnalytics.destroy();
  }, []);

  // Sync body route classes & clear custom menu theme when leaving /menu or /dish routes
  useEffect(() => {
    const isMenuOrDish = pathname.startsWith("/menu/") || pathname.startsWith("/dish/");
    if (!isMenuOrDish) {
      clearMenuTheme();
    }
    document.body.classList.toggle("cart-route", pathname === "/cart");
    document.body.classList.toggle("favorites-route", pathname === "/favorites");
    document.body.classList.toggle("profile-route", pathname === "/profile");
    document.body.classList.toggle("auth-route", isAuthPath(pathname));
  }, [pathname, clearMenuTheme]);

  return <>{children}</>;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <ThemeProvider>
        <AppStateProvider>
          <AuthProvider>
            <CartProvider>
              <FavoritesProvider>
                <RouteLifecycleSync>{children}</RouteLifecycleSync>
              </FavoritesProvider>
            </CartProvider>
          </AuthProvider>
        </AppStateProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}
