import { SUPPORTED_LANGUAGES } from "@/i18n";
import { STORAGE_KEYS } from "@/lib/constants/storage-keys";

export const dynamic = "force-static";

interface HeadInitConfig {
  supported: readonly string[];
  themeKey: string;
  langKey: string;
  darkThemeColor: string;
  lightThemeColor: string;
}

function headInitBootstrap(config: HeadInitConfig): void {
  const normalize = (code: string | null | undefined): string | null => {
    if (typeof code !== "string") return null;
    const primary = code.trim().toLowerCase().split(/[-_]/)[0] || "";
    return config.supported.indexOf(primary) !== -1 ? primary : null;
  };

  let savedTheme: "light" | "dark" | null = null;
  let savedLang: string | null = null;

  try {
    const t = window.localStorage.getItem(config.themeKey);
    if (t === "light" || t === "dark") savedTheme = t;
    savedLang = normalize(window.localStorage.getItem(config.langKey));
  } catch {
    // Ignore storage restrictions
  }

  const prefersDark =
    Boolean(window.matchMedia) && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme: "light" | "dark" = savedTheme || (prefersDark ? "dark" : "light");
  document.documentElement.dataset.theme = theme;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "dark" ? config.darkThemeColor : config.lightThemeColor);
  }

  let lang = savedLang;
  if (!lang) {
    const candidates =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];
    for (let i = 0; i < candidates.length; i += 1) {
      const m = normalize(candidates[i]);
      if (m) {
        lang = m;
        break;
      }
    }
  }

  const resolvedLang = lang || "en";
  document.documentElement.lang = resolvedLang;
  document.documentElement.dir = resolvedLang === "ar" ? "rtl" : "ltr";
}

const HEAD_INIT_CONFIG: HeadInitConfig = {
  supported: SUPPORTED_LANGUAGES,
  themeKey: STORAGE_KEYS.theme,
  langKey: STORAGE_KEYS.language,
  darkThemeColor: "#0f1418",
  lightThemeColor: "#f6faff"
};

const HEAD_INIT_SCRIPT = `(${headInitBootstrap.toString()})(${JSON.stringify(HEAD_INIT_CONFIG)});\n`;

export function GET(): Response {
  return new Response(HEAD_INIT_SCRIPT, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400"
    }
  });
}
