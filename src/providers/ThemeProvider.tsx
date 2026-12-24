"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { STORAGE_KEYS } from "@/lib/constants/storage-keys";
import { runAnime } from "@/lib/animations";
import type { MenuTheme } from "@/types/domain";

export type ThemeMode = "light" | "dark";

interface ThemeContextValue {
  theme: ThemeMode;
  activeMenuTheme: MenuTheme | null;
  menuThemeStyle: React.CSSProperties;
  isMenuThemed: boolean;
  setTheme: (next: ThemeMode, options?: { persist?: boolean; animateChange?: boolean }) => void;
  toggleTheme: () => void;
  applyMenuTheme: (menuTheme: MenuTheme | null | undefined) => void;
  clearMenuTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const loadedMenuThemeFonts = new Set<string>();

export function parseFlutterHexColor(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;
  const argbMatch = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value);
  if (argbMatch) {
    const alpha = Number.parseInt(argbMatch[1]!, 16) / 255;
    const r = Number.parseInt(argbMatch[2]!, 16);
    const g = Number.parseInt(argbMatch[3]!, 16);
    const b = Number.parseInt(argbMatch[4]!, 16);
    if (alpha >= 0.995) {
      return `#${argbMatch[2]}${argbMatch[3]}${argbMatch[4]}`.toLowerCase();
    }
    return `rgba(${r}, ${g}, ${b}, ${Math.round(alpha * 1000) / 1000})`;
  }
  if (/^#([0-9a-f]{6}|[0-9a-f]{3})$/i.test(value)) {
    return value.toLowerCase();
  }
  return null;
}

function normalizeMenuFontFamily(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const clean = raw.trim().replace(/['"]/g, "");
  if (!clean) return "";
  const compact = clean.toLowerCase().replace(/[\s_-]+/g, "");
  if (compact === "roboto") return "Roboto";
  if (compact === "opensans") return "Open Sans";
  if (compact === "lato") return "Lato";
  return /^[a-z0-9\s-]+$/i.test(clean) ? clean : "";
}

function ensureMenuThemeGoogleFont(fontFamily: string): void {
  if (typeof document === "undefined") return;
  const clean = normalizeMenuFontFamily(fontFamily);
  if (!clean) return;
  const key = clean.toLowerCase();
  if (
    key === "system-ui" ||
    key === "sans-serif" ||
    key === "serif" ||
    key === "monospace" ||
    key === "instrument sans" ||
    key === "red hat text" ||
    key === "red hat mono" ||
    key === "cairo" ||
    loadedMenuThemeFonts.has(key)
  ) {
    return;
  }
  loadedMenuThemeFonts.add(key);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(clean).replace(/%20/g, "+")}:wght@400;500;600;700&display=swap`;
  document.head.appendChild(link);
}

function getSavedTheme(): ThemeMode | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.theme);
    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [activeMenuTheme, setActiveMenuTheme] = useState<MenuTheme | null>(null);
  const themeRef = useRef<ThemeMode>("light");

  const applyThemeToDom = useCallback(
    (nextTheme: ThemeMode, { persist = false, animateChange = false } = {}) => {
      themeRef.current = nextTheme;
      setThemeState(nextTheme);
      if (typeof document !== "undefined") {
        document.documentElement.dataset.theme = nextTheme;
        const themeMeta = document.querySelector('meta[name="theme-color"]');
        if (themeMeta) {
          themeMeta.setAttribute("content", nextTheme === "dark" ? "#0f1418" : "#f6faff");
        }
      }
      if (persist && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(STORAGE_KEYS.theme, nextTheme);
        } catch {
          // Ignore storage errors
        }
      }
      if (animateChange && typeof document !== "undefined") {
        runAnime(document.body, { opacity: [0.94, 1], duration: 200, ease: "out(2)" });
      }
    },
    []
  );

  useEffect(() => {
    const saved = getSavedTheme();
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial: ThemeMode = saved || (prefersDark ? "dark" : "light");
    applyThemeToDom(initial, { persist: false });

    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const onChange = (event: MediaQueryListEvent) => {
      if (!getSavedTheme()) {
        applyThemeToDom(event.matches ? "dark" : "light", { persist: false, animateChange: true });
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [applyThemeToDom]);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = themeRef.current === "dark" ? "light" : "dark";
    applyThemeToDom(next, { persist: true, animateChange: true });
  }, [applyThemeToDom]);

  const applyMenuTheme = useCallback((menuTheme: MenuTheme | null | undefined) => {
    if (!menuTheme || typeof menuTheme !== "object") {
      setActiveMenuTheme(null);
      return;
    }
    setActiveMenuTheme(menuTheme);
  }, []);

  const clearMenuTheme = useCallback(() => {
    setActiveMenuTheme(null);
  }, []);

  const menuThemeStyle = useMemo<React.CSSProperties>(() => {
    if (!activeMenuTheme) return {};
    const isDark = theme === "dark";
    const primary = parseFlutterHexColor(activeMenuTheme.primaryColor ?? activeMenuTheme.primary_color);
    const bg = parseFlutterHexColor(activeMenuTheme.backgroundColor ?? activeMenuTheme.background_color);
    const fontRaw = normalizeMenuFontFamily(activeMenuTheme.fontFamily ?? activeMenuTheme.font_family);
    const radiusRaw = activeMenuTheme.cardRadius ?? activeMenuTheme.card_radius;
    const radius = Number.isFinite(Number(radiusRaw)) && radiusRaw !== null && radiusRaw !== undefined
      ? Math.max(0, Math.min(32, Number(radiusRaw)))
      : null;
    const elevationRaw = activeMenuTheme.cardElevation ?? activeMenuTheme.card_elevation;
    const elevation = Number.isFinite(Number(elevationRaw)) && elevationRaw !== null && elevationRaw !== undefined
      ? Math.max(0, Math.min(24, Number(elevationRaw)))
      : null;

    const shadowValue =
      elevation === null
        ? null
        : elevation <= 0
          ? "none"
          : isDark
            ? `0 ${Math.round(elevation * 0.45)}px ${Math.round(elevation * 1.45)}px rgb(0 0 0 / 38%), 0 ${Math.max(1, Math.round(elevation * 0.15))}px ${Math.round(elevation * 0.5)}px rgb(0 0 0 / 26%)`
            : `0 ${Math.round(elevation * 0.4)}px ${Math.round(elevation * 1.35)}px rgb(15 20 24 / ${Math.min(0.18, 0.05 + elevation * 0.006).toFixed(3)}), 0 ${Math.max(1, Math.round(elevation * 0.15))}px ${Math.round(elevation * 0.45)}px rgb(15 20 24 / ${Math.min(0.1, 0.03 + elevation * 0.003).toFixed(3)})`;

    const vars: Record<string, string> = {};
    if (primary) {
      vars["--brand"] = primary;
      vars["--brand-strong"] = isDark ? primary : `color-mix(in srgb, ${primary} 82%, #000000)`;
      vars["--control-primary"] = primary;
      vars["--control-primary-hover"] = `color-mix(in srgb, ${primary} 88%, #000000)`;
      vars["--brand-tint"] = `color-mix(in srgb, ${primary} ${isDark ? "22%" : "14%"}, transparent)`;
    }
    if (bg && !isDark) {
      vars["--page"] = bg;
    }
    if (radius !== null) {
      vars["--menu-card-radius"] = `${radius}px`;
    }
    if (shadowValue !== null) {
      vars["--menu-card-shadow"] = shadowValue;
    }
    if (fontRaw) {
      vars["--menu-font-family"] = `"${fontRaw}", "Instrument Sans", "Cairo", sans-serif`;
    }
    return vars as React.CSSProperties;
  }, [activeMenuTheme, theme]);

  // Sync dynamic Google Font and light-mode body background for active menu theme
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!activeMenuTheme) {
      document.body.style.removeProperty("--page");
      return;
    }
    const fontRaw = normalizeMenuFontFamily(activeMenuTheme.fontFamily ?? activeMenuTheme.font_family);
    if (fontRaw) ensureMenuThemeGoogleFont(fontRaw);

    const bg = parseFlutterHexColor(activeMenuTheme.backgroundColor ?? activeMenuTheme.background_color);
    if (bg && theme !== "dark") {
      document.body.style.setProperty("--page", bg);
    } else {
      document.body.style.removeProperty("--page");
    }
    return () => {
      document.body.style.removeProperty("--page");
    };
  }, [activeMenuTheme, theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      activeMenuTheme,
      menuThemeStyle,
      isMenuThemed: Boolean(activeMenuTheme),
      setTheme: applyThemeToDom,
      toggleTheme,
      applyMenuTheme,
      clearMenuTheme
    }),
    [theme, activeMenuTheme, menuThemeStyle, applyThemeToDom, toggleTheme, applyMenuTheme, clearMenuTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
