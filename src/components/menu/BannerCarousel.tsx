"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/providers/I18nProvider";
import { RestoQRAnalytics } from "@/lib/analytics";
import type { MenuBanner } from "@/types/domain";

interface BannerCarouselProps {
  banners: MenuBanner[];
  restaurantId: string;
  menuId: string | null;
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
}

export function BannerCarousel({
  banners,
  restaurantId,
  menuId,
  initialIndex = 0,
  onIndexChange
}: BannerCarouselProps) {
  const router = useRouter();
  const { ui } = useI18n();
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [stageWidth, setStageWidth] = useState(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pointerStartXRef = useRef<number | null>(null);

  const count = banners.length;
  const safeIndex = count > 0 ? ((activeIndex % count) + count) % count : 0;

  useEffect(() => {
    setActiveIndex(initialIndex);
  }, [initialIndex, restaurantId]);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStageWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [count]);

  const goTo = useCallback(
    (next: number) => {
      if (count <= 1) return;
      const wrapped = ((next % count) + count) % count;
      setActiveIndex(wrapped);
      onIndexChange?.(wrapped);
    },
    [count, onIndexChange]
  );

  if (count === 0) return null;

  const isMobile = stageWidth > 0 && stageWidth < 768;
  const isTablet = stageWidth >= 768 && stageWidth < 1024;
  const centerWidth = isMobile ? stageWidth : Math.round(stageWidth * (isTablet ? 0.56 : 0.48));
  const sideWidth = isMobile ? Math.round(stageWidth * 0.85) : Math.round(stageWidth * (isTablet ? 0.28 : 0.25));
  const gap = isMobile ? 12 : 16;

  const offsets = count === 1 ? [0] : isMobile ? [0] : [-1, 0, 1];

  const handleSlideClick = (banner: MenuBanner, step: number) => {
    RestoQRAnalytics.trackBannerInteraction(banner.id, {
      restaurantId,
      menuId,
      metadata: { step, redirectUrl: banner.redirectUrl }
    });
    if (step !== 0) {
      goTo(safeIndex + step);
      return;
    }
    const url = banner.redirectUrl;
    if (!url) return;
    if (url.startsWith("#")) {
      if (url.startsWith("#menu/")) router.push(`/menu/${url.slice("#menu/".length)}`);
      else if (url.startsWith("#dish/")) router.push(`/dish/${url.slice("#dish/".length)}`);
      else router.push(`/${url.slice(1)}`);
      return;
    }
    if (url.startsWith("/")) {
      router.push(url);
      return;
    }
    try {
      const parsed = new URL(url, window.location.href);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        window.open(parsed.href, "_blank", "noopener,noreferrer");
      }
    } catch {
      // Ignore malformed redirect URL
    }
  };

  return (
    <section
      className="menu-banner-gallery"
      id="menu-banner-gallery"
      aria-label="Restaurant highlights"
      aria-roledescription="carousel"
    >
      <div
        ref={stageRef}
        className="menu-banner-stage"
        id="menu-banner-stage"
        dir="ltr"
        onPointerDown={(e) => {
          if (e.pointerType === "touch") {
            pointerStartXRef.current = e.clientX;
          }
        }}
        onPointerUp={(e) => {
          if (pointerStartXRef.current === null) return;
          const diff = e.clientX - pointerStartXRef.current;
          pointerStartXRef.current = null;
          if (Math.abs(diff) > 36) {
            goTo(safeIndex + (diff < 0 ? 1 : -1));
          }
        }}
      >
        <div className="menu-banner-track" id="menu-banner-track">
          {stageWidth > 0 &&
            offsets.map((offset) => {
              const slideIdx = ((safeIndex + offset) % count + count) % count;
              const banner = banners[slideIdx];
              if (!banner) return null;
              const isCenter = offset === 0;
              const width = isCenter ? centerWidth : sideWidth;
              const centerLeft = (stageWidth - centerWidth) / 2;
              const left = isCenter
                ? centerLeft
                : offset < 0
                  ? centerLeft - gap - sideWidth
                  : centerLeft + centerWidth + gap;

              return (
                <button
                  key={`${offset}-${banner.id}`}
                  type="button"
                  className={`menu-banner-slide${isCenter ? " is-center" : " is-side"}`}
                  style={{
                    position: "absolute",
                    left: `${left}px`,
                    width: `${width}px`,
                    top: "50%",
                    transform: `translateY(-50%) scale(${isCenter ? 1 : 0.92})`,
                    opacity: isCenter ? 1 : 0.62,
                    transition: "all 320ms cubic-bezier(0.16, 1, 0.3, 1)"
                  }}
                  aria-label={
                    typeof ui.menuPhotoAria === "function"
                      ? ui.menuPhotoAria(slideIdx + 1, count, banner.imageAlt)
                      : `Photo ${slideIdx + 1} of ${count}`
                  }
                  onClick={() => handleSlideClick(banner, offset)}
                >
                  <img src={banner.imageUrl} alt={banner.imageAlt} />
                </button>
              );
            })}
        </div>

        {count > 1 && (
          <>
            <button
              className="menu-banner-arrow menu-banner-arrow-previous"
              type="button"
              aria-label="Show previous restaurant photo"
              onClick={() => goTo(safeIndex - 1)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
            </button>
            <button
              className="menu-banner-arrow menu-banner-arrow-next"
              type="button"
              aria-label="Show next restaurant photo"
              onClick={() => goTo(safeIndex + 1)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div
          className="menu-banner-indicators"
          id="menu-banner-indicators"
          role="group"
          aria-label={ui.choosePhotoAria || "Choose a restaurant photo"}
        >
          {banners.map((banner, idx) => (
            <button
              key={banner.id}
              type="button"
              className="menu-banner-dot"
              aria-pressed={idx === safeIndex}
              aria-label={
                typeof ui.showPhotoAria === "function"
                  ? ui.showPhotoAria(idx + 1, banner.imageAlt)
                  : `Show photo ${idx + 1}`
              }
              onClick={() => goTo(idx)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
