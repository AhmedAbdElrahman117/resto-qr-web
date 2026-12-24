import { STORAGE_KEYS } from "@/lib/constants/storage-keys";
import enBundle from "@/i18n/locales/en";
import type { LanguageMeta, Locale, LocaleBundle } from "@/i18n/types";

export const SUPPORTED_LANGUAGES: readonly Locale[] = ["en", "ar", "de", "es", "fr", "ja", "zh"] as const;

export const LANGUAGES: Record<Locale, LanguageMeta> = {
  en: { code: "en", shortLabel: "EN", nativeName: "English", flagSrc: "/assets/us.webp", dir: "ltr", locale: "en-US" },
  ar: { code: "ar", shortLabel: "AR", nativeName: "العربية", flagSrc: "/assets/egypt.webp", dir: "rtl", locale: "ar-EG-u-nu-latn" },
  de: { code: "de", shortLabel: "DE", nativeName: "Deutsch", flagSrc: "/assets/germany.webp", dir: "ltr", locale: "de-DE" },
  es: { code: "es", shortLabel: "ES", nativeName: "Español", flagSrc: "/assets/spain.webp", dir: "ltr", locale: "es-ES" },
  fr: { code: "fr", shortLabel: "FR", nativeName: "Français", flagSrc: "/assets/france.webp", dir: "ltr", locale: "fr-FR" },
  ja: { code: "ja", shortLabel: "JA", nativeName: "日本語", flagSrc: "/assets/japan.webp", dir: "ltr", locale: "ja-JP" },
  zh: { code: "zh", shortLabel: "ZH", nativeName: "中文", flagSrc: "/assets/china.webp", dir: "ltr", locale: "zh-CN" }
};

export const ABOUT_FEATURE_ICONS: ReadonlyArray<{ id: string; icon: string }> = [
  { id: "fast-menu-discovery", icon: "bolt" },
  { id: "structured-dish-details", icon: "restaurant_menu" },
  { id: "read-in-your-language", icon: "translate" },
  { id: "honest-diner-reviews", icon: "reviews" },
  { id: "simple-order-planning", icon: "shopping_bag" },
  { id: "comfortable-day-night", icon: "contrast" },
  { id: "full-analytics-system", icon: "analytics" },
  { id: "customizable-menus", icon: "palette" },
  { id: "live-hours-and-offers", icon: "local_offer" }
];

export const ABOUT_CONTACTS_META: ReadonlyArray<{
  id: string;
  icon: string;
  value: string;
  href: string;
  external?: boolean;
}> = [
  { id: "email", icon: "mail", value: "hello@restoqr.com", href: "mailto:hello@restoqr.com" },
  { id: "phone", icon: "call", value: "+1 (415) 890-4400", href: "tel:+14158904400" },
  { id: "whatsapp", icon: "chat", value: "+1 (415) 890-4401", href: "https://wa.me/14158904401", external: true },
  { id: "facebook", icon: "public", value: "facebook.com/restoqr", href: "https://facebook.com/restoqr", external: true }
];

export const CART_DEFAULTS = {
  currency: "USD",
  taxRate: 0.085
} as const;

const loadedBundles: Partial<Record<Locale, LocaleBundle>> = {
  en: enBundle
};

export function normalizeLanguage(code: unknown): Locale | null {
  if (typeof code !== "string") return null;
  const primary = code.trim().toLowerCase().split(/[-_]/)[0];
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(primary || "") ? (primary as Locale) : null;
}

export function detectInitialLanguage(): Locale {
  if (typeof window === "undefined") return "en";
  try {
    const saved = normalizeLanguage(window.localStorage.getItem(STORAGE_KEYS.language));
    if (saved) return saved;
  } catch {
    // Ignore
  }
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];
  for (const candidate of candidates) {
    const matched = normalizeLanguage(candidate);
    if (matched) return matched;
  }
  return "en";
}

export function saveLanguage(lang: Locale): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.language, lang);
  } catch {
    // Ignore
  }
}

export function getLanguageMeta(lang: Locale): LanguageMeta {
  return LANGUAGES[lang] || LANGUAGES.en;
}

export function getLoadedBundle(lang: Locale): LocaleBundle {
  return loadedBundles[lang] || enBundle;
}

export async function loadLocaleBundle(lang: Locale): Promise<LocaleBundle> {
  if (loadedBundles[lang]) {
    return loadedBundles[lang]!;
  }
  let mod: { default: LocaleBundle };
  switch (lang) {
    case "ar":
      mod = await import("@/i18n/locales/ar");
      break;
    case "de":
      mod = await import("@/i18n/locales/de");
      break;
    case "es":
      mod = await import("@/i18n/locales/es");
      break;
    case "fr":
      mod = await import("@/i18n/locales/fr");
      break;
    case "ja":
      mod = await import("@/i18n/locales/ja");
      break;
    case "zh":
      mod = await import("@/i18n/locales/zh");
      break;
    default:
      return enBundle;
  }
  loadedBundles[lang] = mod.default;
  return mod.default;
}
