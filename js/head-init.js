(() => {
  const supportedLangs = ["en", "ar", "de", "es", "fr", "ja", "zh"];
  const normalizeLang = (code) => {
    if (typeof code !== "string") return null;
    const primary = code.trim().toLowerCase().split(/[-_]/)[0];
    return supportedLangs.includes(primary) ? primary : null;
  };
  let savedTheme = null;
  let savedLang = null;
  try {
    const t = window.localStorage.getItem("restoqr_theme");
    if (t === "light" || t === "dark") savedTheme = t;
    savedLang = normalizeLang(window.localStorage.getItem("restoqr_language"));
  } catch {
    // Ignore storage restrictions
  }
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = savedTheme || (prefersDark ? "dark" : "light");
  document.documentElement.dataset.theme = theme;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute("content", theme === "dark" ? "#0f1418" : "#f6faff");
  }
  let lang = savedLang;
  if (!lang) {
    const candidates = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language];
    for (const candidate of candidates) {
      const matched = normalizeLang(candidate);
      if (matched) {
        lang = matched;
        break;
      }
    }
  }
  lang = lang || "en";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
})();

tailwind = {
  theme: {
    extend: {
      fontFamily: {
        display: ['"Red Hat Text"', '"Cairo"', 'sans-serif'],
        body: ['"Instrument Sans"', '"Cairo"', 'sans-serif'],
        mono: ['"Red Hat Mono"', 'monospace']
      }
    }
  }
};
