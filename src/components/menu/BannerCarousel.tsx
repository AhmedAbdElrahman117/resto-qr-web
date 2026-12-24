"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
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

interface BannerSlideEntry {
  slotKey: number;
  index: number;
  offset: number;
}

function buildBannerSlots(activeIndex: number, count: number, generation: number): BannerSlideEntry[] {
  const base = generation * 10;
  if (count >= 3) {
    return [-2, -1, 0, 1, 2].map((offset, i) => ({
      slotKey: base + i,
      index: (((activeIndex + offset) % count) + count) % count,
      offset
    }));
  }
  if (count === 2) {
    return [
      { slotKey: base + 0, index: activeIndex, offset: 0 },
      { slotKey: base + 1, index: 1 - activeIndex, offset: activeIndex === 0 ? 1 : -1 }
    ];
  }
  return count === 1 ? [{ slotKey: base + 0, index: 0, offset: 0 }] : [];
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
  const count = banners.length;
  const normalizedInitial = count > 0 ? ((initialIndex % count) + count) % count : 0;

  const [activeIndex, setActiveIndex] = useState(normalizedInitial);
  const [slides, setSlides] = useState<BannerSlideEntry[]>(() =>
    buildBannerSlots(normalizedInitial, count, 0)
  );
  const [isInstant, setIsInstant] = useState(true);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [isCompact, setIsCompact] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const pointerStartXRef = useRef<number | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const generationRef = useRef(0);
  const activeIndexRef = useRef(normalizedInitial);

  const clearTimers = useCallback(() => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const recenterInstant = useCallback(
    (targetIdx: number, targetCount: number) => {
      clearTimers();
      generationRef.current += 1;
      activeIndexRef.current = targetIdx;
      setIsInstant(true);
      setActiveIndex(targetIdx);
      setSlides(buildBannerSlots(targetIdx, targetCount, generationRef.current));
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = requestAnimationFrame(() => {
          setIsInstant(false);
        });
      });
    },
    [clearTimers]
  );

  const prevContextRef = useRef({ restaurantId, count });

  // Reset only when restaurant/banner count changes or an external initialIndex differs from activeIndex
  useEffect(() => {
    const safe = count > 0 ? ((initialIndex % count) + count) % count : 0;
    const contextChanged =
      prevContextRef.current.restaurantId !== restaurantId ||
      prevContextRef.current.count !== count;
    prevContextRef.current = { restaurantId, count };

    if (contextChanged || safe !== activeIndexRef.current) {
      recenterInstant(safe, count);
    }
  }, [count, initialIndex, recenterInstant, restaurantId]);

  useEffect(() => clearTimers, [clearTimers]);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      setIsInstant(true);
      setStageSize({ width: el.clientWidth, height: el.clientHeight });
      setIsCompact(window.matchMedia("(max-width: 1023px)").matches);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setIsInstant(false));
      });
    };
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
    (nextRaw: number) => {
      if (count < 2) return;
      const current = activeIndexRef.current;
      const nextIndex = ((nextRaw % count) + count) % count;
      if (nextIndex === current) return;

      let delta = nextIndex - current;
      if (Math.abs(delta) > count / 2) {
        delta += delta > 0 ? -count : count;
      }

      activeIndexRef.current = nextIndex;
      setActiveIndex(nextIndex);
      onIndexChange?.(nextIndex);

      if (Math.abs(delta) !== 1) {
        recenterInstant(nextIndex, count);
        return;
      }

      if (settleTimerRef.current !== null) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }

      setIsInstant(false);

      if (count === 2) {
        setSlides((prev) => {
          const targetOffsets = new Map<number, number>([
            [nextIndex, 0],
            [1 - nextIndex, nextIndex === 0 ? 1 : -1]
          ]);
          return prev.map((slide) => ({
            ...slide,
            offset: targetOffsets.get(slide.index) ?? slide.offset
          }));
        });
      } else {
        setSlides((prev) =>
          prev.map((slide) => ({
            ...slide,
            offset: slide.offset - delta
          }))
        );
      }

      settleTimerRef.current = setTimeout(() => {
        settleTimerRef.current = null;
        recenterInstant(activeIndexRef.current, count);
      }, 400);
    },
    [count, onIndexChange, recenterInstant]
  );

  if (count === 0) return null;

  const W = stageSize.width;
  const H = stageSize.height;
  const gap = 12;

  let activeW = W;
  let sideW = W;
  let sideH = H;
  let activeLeft = 0;

  if (!isCompact && count >= 3) {
    const unit = (W - gap * 2) / 3.86;
    activeW = unit * 1.86;
    sideW = unit;
    sideH = Math.round((H * 176) / 218);
    activeLeft = (W - activeW) / 2;
  } else if (!isCompact && count === 2) {
    const unit = (W - gap) / 2.86;
    activeW = unit * 1.86;
    sideW = unit;
    sideH = Math.round((H * 176) / 218);
    const hasLeftNeighbor = slides.some((s) => s.offset < 0);
    activeLeft = hasLeftNeighbor ? sideW + gap : 0;
  }

  const handleSlideClick = (banner: MenuBanner, step: number) => {
    RestoQRAnalytics.trackBannerInteraction(banner.id, {
      restaurantId,
      menuId,
      metadata: { step, redirectUrl: banner.redirectUrl }
    });
    if (step !== 0) {
      goTo(activeIndexRef.current + Math.sign(step));
      return;
    }
    const url = banner.redirectUrl?.trim();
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

  const galleryClass =
    "menu-banner-gallery" +
    (count === 1 ? " is-single-banner" : "") +
    (count === 2 ? " is-two-banners" : "");
  const stageClass =
    "menu-banner-stage" +
    (count === 1 ? " is-single-banner" : "") +
    (count === 2 ? " is-two-banners" : "") +
    (isInstant ? " is-instant" : "");

  return (
    <section
      className={galleryClass}
      id="menu-banner-gallery"
      aria-label="Restaurant highlights"
      aria-roledescription="carousel"
    >
      <div
        ref={stageRef}
        className={stageClass}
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
            goTo(activeIndexRef.current + (diff < 0 ? 1 : -1));
          }
        }}
      >
        <div className="menu-banner-track" id="menu-banner-track">
          {W > 0 &&
            H > 0 &&
            slides.map((slide) => {
              const banner = banners[slide.index];
              if (!banner) return null;
              const isActive = slide.offset === 0;
              const width = isActive ? activeW : sideW;
              const height = isActive ? H : sideH;
              const left =
                slide.offset > 0
                  ? activeLeft + activeW + gap + (slide.offset - 1) * (sideW + gap)
                  : slide.offset < 0
                    ? activeLeft - gap - sideW + (slide.offset + 1) * (sideW + gap)
                    : activeLeft;
              const top = (H - height) / 2;
              const hasRedirect = Boolean(banner.redirectUrl && banner.redirectUrl.trim());
              const isVisible = Math.abs(slide.offset) <= 1 && (isCompact ? isActive : true);

              return (
                <button
                  key={slide.slotKey}
                  type="button"
                  className={`menu-banner-slide${isActive ? " is-active" : ""}${isActive && hasRedirect ? " is-clickable" : ""}`}
                  style={{
                    left: `${left}px`,
                    top: `${top}px`,
                    width: `${width}px`,
                    height: `${height}px`
                  }}
                  tabIndex={isVisible && (!isActive || hasRedirect) ? 0 : -1}
                  aria-hidden={!isVisible}
                  aria-label={
                    typeof ui.menuPhotoAria === "function"
                      ? ui.menuPhotoAria(slide.index + 1, count, banner.imageAlt)
                      : `Photo ${slide.index + 1} of ${count}`
                  }
                  onClick={() => handleSlideClick(banner, slide.offset)}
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
              onClick={() => goTo(activeIndexRef.current - 1)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
            </button>
            <button
              className="menu-banner-arrow menu-banner-arrow-next"
              type="button"
              aria-label="Show next restaurant photo"
              onClick={() => goTo(activeIndexRef.current + 1)}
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
              className="menu-banner-indicator"
              aria-current={idx === activeIndex ? "true" : undefined}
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
