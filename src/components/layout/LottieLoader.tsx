"use client";

import React, { useEffect, useRef } from "react";
import type { AnimationItem } from "lottie-web";
import loadingAnimationData from "../../../public/assets/restoqr_loading.json";

interface LottieLoaderProps {
  visible: boolean;
}

export function LottieLoader({ visible }: LottieLoaderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<AnimationItem | null>(null);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    void import("lottie-web/build/player/lottie_light").then((mod) => {
      if (cancelled || !containerRef.current) return;
      const lottie = mod.default || mod;
      const clonedData =
        typeof structuredClone === "function"
          ? structuredClone(loadingAnimationData)
          : JSON.parse(JSON.stringify(loadingAnimationData));
      const anim = lottie.loadAnimation({
        container: containerRef.current,
        renderer: "svg",
        loop: !prefersReducedMotion,
        autoplay: !prefersReducedMotion && visibleRef.current,
        animationData: clonedData
      });
      animRef.current = anim;
      if (visibleRef.current && !prefersReducedMotion) {
        anim.resize();
        anim.goToAndPlay(0, true);
      }
    });

    return () => {
      cancelled = true;
      if (animRef.current) {
        animRef.current.destroy();
        animRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const anim = animRef.current;
    if (!anim) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (visible) {
      anim.resize();
      if (!prefersReducedMotion) {
        anim.goToAndPlay(0, true);
      }
    } else {
      anim.pause();
    }
  }, [visible]);

  return (
    <>
      <div ref={containerRef} className="loading-animation" id="loading-animation" aria-hidden="true" />
      <div className="loading-fallback" aria-hidden="true" />
    </>
  );
}
