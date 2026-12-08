const THEME_STORAGE_KEY = "restoqr_theme";
const themeRoot = document.documentElement;
const themeToggle = document.getElementById("theme-toggle");
const colorSchemeQuery = window.matchMedia
  ? window.matchMedia("(prefers-color-scheme: dark)")
  : null;

function getSavedTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
}

function getPreferredTheme() {
  return getSavedTheme() || (colorSchemeQuery && colorSchemeQuery.matches ? "dark" : "light");
}

function syncThemeToggleAttributes() {
  const isDark = themeRoot.dataset.theme === "dark";
  const ui = uiStrings();
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.setAttribute(
    "aria-label",
    isDark ? ui.switchToLight : ui.switchToDark
  );
}

let activeMenuTheme = null;
const loadedMenuThemeFonts = new Set();

function parseFlutterHexColor(raw) {
  if (typeof raw !== "string") {
    return null;
  }
  const value = raw.trim();
  if (!value) {
    return null;
  }
  // Flutter Color.value hex: #AARRGGBB (8 hex digits)
  const argbMatch = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value);
  if (argbMatch) {
    const alpha = Number.parseInt(argbMatch[1], 16) / 255;
    const r = Number.parseInt(argbMatch[2], 16);
    const g = Number.parseInt(argbMatch[3], 16);
    const b = Number.parseInt(argbMatch[4], 16);
    if (alpha >= 0.995) {
      return `#${argbMatch[2]}${argbMatch[3]}${argbMatch[4]}`.toLowerCase();
    }
    return `rgba(${r}, ${g}, ${b}, ${Math.round(alpha * 1000) / 1000})`;
  }
  // Standard #RRGGBB or #RGB
  if (/^#([0-9a-f]{6}|[0-9a-f]{3})$/i.test(value)) {
    return value.toLowerCase();
  }
  return null;
}

function normalizeMenuFontFamily(raw) {
  if (typeof raw !== "string") {
    return "";
  }
  const clean = raw.trim().replace(/['"]/g, "");
  if (!clean) {
    return "";
  }
  const compact = clean.toLowerCase().replace(/[\s_-]+/g, "");
  if (compact === "roboto") {
    return "Roboto";
  }
  if (compact === "opensans") {
    return "Open Sans";
  }
  if (compact === "lato") {
    return "Lato";
  }
  return /^[a-z0-9\s-]+$/i.test(clean) ? clean : "";
}

function ensureMenuThemeGoogleFont(fontFamily) {
  const clean = normalizeMenuFontFamily(fontFamily);
  if (!clean) {
    return;
  }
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

function getMenuThemeTargets() {
  return [
    document.getElementById("menu-page"),
    document.getElementById("food-detail-page")
  ].filter(Boolean);
}

function clearMenuTheme() {
  activeMenuTheme = null;
  document.body.style.removeProperty("--page");
  const props = [
    "--brand",
    "--brand-strong",
    "--brand-tint",
    "--control-primary",
    "--control-primary-hover",
    "--page",
    "--menu-card-radius",
    "--menu-card-shadow",
    "--menu-font-family"
  ];
  getMenuThemeTargets().forEach((el) => {
    delete el.dataset.menuThemed;
    props.forEach((prop) => el.style.removeProperty(prop));
  });
}

function applyMenuTheme(menuTheme) {
  if (!menuTheme || typeof menuTheme !== "object") {
    clearMenuTheme();
    return;
  }
  activeMenuTheme = menuTheme;
  const isDark = themeRoot.dataset.theme === "dark";
  const primary = parseFlutterHexColor(menuTheme.primaryColor || menuTheme.primary_color);
  const bg = parseFlutterHexColor(menuTheme.backgroundColor || menuTheme.background_color);
  const fontRaw = normalizeMenuFontFamily(menuTheme.fontFamily || menuTheme.font_family);
  const radiusRaw = menuTheme.cardRadius ?? menuTheme.card_radius;
  const radius = Number.isFinite(Number(radiusRaw)) ? Math.max(0, Math.min(32, Number(radiusRaw))) : null;
  const elevationRaw = menuTheme.cardElevation ?? menuTheme.card_elevation;
  const elevation = Number.isFinite(Number(elevationRaw)) ? Math.max(0, Math.min(24, Number(elevationRaw))) : null;

  if (fontRaw) {
    ensureMenuThemeGoogleFont(fontRaw);
  }

  const shadowValue = elevation === null
    ? null
    : elevation <= 0
      ? "none"
      : isDark
        ? `0 ${Math.round(elevation * 0.45)}px ${Math.round(elevation * 1.45)}px rgb(0 0 0 / 38%), 0 ${Math.max(1, Math.round(elevation * 0.15))}px ${Math.round(elevation * 0.5)}px rgb(0 0 0 / 26%)`
        : `0 ${Math.round(elevation * 0.4)}px ${Math.round(elevation * 1.35)}px rgb(15 20 24 / ${Math.min(0.18, 0.05 + elevation * 0.006).toFixed(3)}), 0 ${Math.max(1, Math.round(elevation * 0.15))}px ${Math.round(elevation * 0.45)}px rgb(15 20 24 / ${Math.min(0.1, 0.03 + elevation * 0.003).toFixed(3)})`;

  if (bg && !isDark) {
    document.body.style.setProperty("--page", bg);
  } else {
    document.body.style.removeProperty("--page");
  }

  getMenuThemeTargets().forEach((el) => {
    el.dataset.menuThemed = "true";
    if (primary) {
      el.style.setProperty("--brand", primary);
      el.style.setProperty("--brand-strong", isDark ? primary : `color-mix(in srgb, ${primary} 82%, #000000)`);
      el.style.setProperty("--control-primary", primary);
      el.style.setProperty("--control-primary-hover", `color-mix(in srgb, ${primary} 88%, #000000)`);
      el.style.setProperty("--brand-tint", `color-mix(in srgb, ${primary} ${isDark ? "22%" : "14%"}, transparent)`);
    } else {
      ["--brand", "--brand-strong", "--brand-tint", "--control-primary", "--control-primary-hover"].forEach((p) => el.style.removeProperty(p));
    }

    if (bg && !isDark) {
      el.style.setProperty("--page", bg);
    } else {
      el.style.removeProperty("--page");
    }

    if (radius !== null) {
      el.style.setProperty("--menu-card-radius", `${radius}px`);
    } else {
      el.style.removeProperty("--menu-card-radius");
    }

    if (shadowValue !== null) {
      el.style.setProperty("--menu-card-shadow", shadowValue);
    } else {
      el.style.removeProperty("--menu-card-shadow");
    }

    if (fontRaw) {
      el.style.setProperty("--menu-font-family", `"${fontRaw}", "Instrument Sans", "Cairo", sans-serif`);
    } else {
      el.style.removeProperty("--menu-font-family");
    }
  });
}

function applyTheme(nextTheme, options = {}) {
  const { persist = false, animateChange = false } = options;
  themeRoot.dataset.theme = nextTheme;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute("content", nextTheme === "dark" ? "#0f1418" : "#f6faff");
  }
  if (persist) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage write errors in restricted contexts
    }
  }
  syncThemeToggleAttributes();
  if (activeMenuTheme) {
    applyMenuTheme(activeMenuTheme);
  }

  if (animateChange) {
    animate(document.body, {
      opacity: [0.94, 1],
      duration: 200,
      ease: "out(2)"
    });
    const activeIcon = themeToggle.querySelector(
      nextTheme === "dark" ? ".theme-icon-sun" : ".theme-icon-moon"
    );
    animate(activeIcon, {
      rotate: [-20, 0],
      scale: [0.9, 1],
      duration: 260,
      ease: "out(3)"
    });
  }
}

applyTheme(getPreferredTheme());

if (colorSchemeQuery) {
  const handleSystemThemeChange = (event) => {
    if (!getSavedTheme()) {
      applyTheme(event.matches ? "dark" : "light", { persist: false, animateChange: true });
    }
  };
  if (typeof colorSchemeQuery.addEventListener === "function") {
    colorSchemeQuery.addEventListener("change", handleSystemThemeChange);
  } else if (typeof colorSchemeQuery.addListener === "function") {
    colorSchemeQuery.addListener(handleSystemThemeChange);
  }
}

themeToggle.addEventListener("click", () => {
  const nextTheme = themeRoot.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme, { persist: true, animateChange: true });
});
