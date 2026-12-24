"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/providers/I18nProvider";
import { isAuthPath } from "@/providers/AuthProvider";

export function SiteFooter() {
  const pathname = usePathname();
  const { ui, page } = useI18n();

  const isCart = pathname === "/cart";
  const isFavorites = pathname === "/favorites";
  const isProfile = pathname === "/profile";
  const isAuth = isAuthPath(pathname);
  const isDirectoryOrMenu =
    pathname === "/restaurants" || pathname.startsWith("/menu/") || pathname.startsWith("/dish/");
  const isAbout = pathname === "/about";

  const activeLinkId =
    isCart || isFavorites || isProfile || isAuth
      ? null
      : isDirectoryOrMenu
        ? "restaurants"
        : isAbout
          ? "about"
          : "home";

  const links = [
    { id: "home", label: page.nav.home || "Home", href: "/" },
    { id: "restaurants", label: page.nav.restaurants || "Restaurants", href: "/restaurants" },
    { id: "about", label: page.nav.about || "About", href: "/about" }
  ];

  return (
    <footer className="site-footer" id="site-footer">
      <div className="footer-inner">
        <Link className="footer-brand" href="/" aria-label={ui.homeAriaLabel || "RestoQR home"}>
          <span className="brand-mark" aria-hidden="true">
            <img className="qr-desktop qr-light" src="/assets/figma/icon-3.svg" width={20} height={20} alt="" />
            <img className="qr-desktop qr-dark" src="/assets/figma/icon-qr-dark.svg" width={20} height={20} alt="" />
            <img className="qr-mobile qr-light" src="/assets/figma/icon-6.svg" width={16} height={16} alt="" />
            <img className="qr-mobile qr-dark" src="/assets/figma/icon-qr-mobile-dark.svg" width={16} height={16} alt="" />
          </span>
          <span className="brand-copy">
            <span className="brand-name">{page.brand.name || "RestoQR"}</span>
            <span className="brand-tagline">{page.brand.footerTagline}</span>
          </span>
        </Link>
        <nav className="footer-nav" id="footer-navigation" aria-label={ui.footerNavAriaLabel || "Footer navigation"}>
          {links.map((link) => (
            <Link
              key={link.id}
              href={link.href}
              aria-current={activeLinkId === link.id ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <span className="copyright" id="copyright">{page.footerCopyright}</span>
      </div>
    </footer>
  );
}
