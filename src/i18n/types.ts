export type Locale = "en" | "ar" | "de" | "es" | "fr" | "ja" | "zh";

export interface LanguageMeta {
  code: Locale;
  shortLabel: string;
  nativeName: string;
  flagSrc: string;
  dir: "ltr" | "rtl";
  locale: string;
}

export interface PageTranslations {
  pageTitle: string;
  pageDescription: string;
  brand: {
    name?: string;
    headerTagline: string;
    footerTagline: string;
  };
  nav: Record<string, string>;
  hero: {
    titleLines: string[];
    description: string;
    actionLabel: string;
  };
  statistics: Record<string, string>;
  statisticsValues?: Record<string, string>;
  restaurantsSection: {
    title: string;
    description: string;
    viewAllLabel: string;
  };
  directory: {
    title: string;
    description: string;
    searchPlaceholder: string;
    emptyTitle: string;
    emptyDescription: string;
    clearSearchLabel: string;
    sortOptions: Record<string, string>;
  };
  cart: {
    label: string;
    pageTitle: string;
    pageDescription: string;
    title: string;
    filledDescription: string;
    emptyDescription: string;
    emptyTitle: string;
    emptyMessage: string;
    emptyActionLabel: string;
    summaryTitle: string;
    subtotalLabel: string;
    taxLabel: string;
  };
  about: {
    pageTitle: string;
    pageDescription: string;
    eyebrow?: string;
    title: string;
    description: string;
    actionLabel: string;
    featureSectionTitle: string;
    featureSectionDescription: string;
    features: Record<string, { title: string; description: string }>;
    languagesSection?: {
      title: string;
      description: string;
      devices: string[];
    };
    contactSectionTitle: string;
    contactSectionDescription: string;
    contacts: Record<string, { title: string; actionLabel: string }>;
  };
  footerCopyright: string;
  menuPageTitle: (name: string | number) => string;
  menuPageDescription: (name: string | number) => string;
}

export interface LocaleBundle {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ui: Record<string, any>;
  page: PageTranslations;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  auth: Record<string, any>;
}
