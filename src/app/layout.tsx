import type { Metadata, Viewport } from "next";
import { Cairo, Instrument_Sans, Red_Hat_Mono, Red_Hat_Text } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/providers/AppProviders";
import { AnimationBootstrap } from "@/components/layout/AnimationBootstrap";
import { GlobalStateScreens } from "@/components/layout/GlobalStateScreens";
import { HashRedirectBridge } from "@/components/layout/HashRedirectBridge";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { AppDialogs } from "@/components/dialogs/AppDialogs";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument-sans",
  display: "swap"
});

const redHatText = Red_Hat_Text({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-red-hat-text",
  display: "swap"
});

const redHatMono = Red_Hat_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-red-hat-mono",
  display: "swap"
});

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-cairo",
  display: "swap"
});

export const metadata: Metadata = {
  title: {
    default: "RestoQR — Every Restaurant Menu, One Fast Hub",
    template: "%s | RestoQR"
  },
  description: "Browse local restaurant menus, discover great food, and plan your order with RestoQR.",
  icons: {
    icon: [{ url: "/assets/figma/icon-3.svg", type: "image/svg+xml" }]
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f6faff"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${instrumentSans.variable} ${redHatText.variable} ${redHatMono.variable} ${cairo.variable}`}
    >
      <head>
        <meta name="referrer" content="strict-origin-when-cross-origin" />
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/head-init.js" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@700,1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning>
        <AppProviders>
          <AnimationBootstrap />
          <HashRedirectBridge />
          <GlobalStateScreens />
          <SiteHeader />
          {children}
          <AppDialogs />
          <SiteFooter />
        </AppProviders>
      </body>
    </html>
  );
}
