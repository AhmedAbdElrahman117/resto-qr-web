"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  animateFooterOnView,
  animateHeader,
  animateRouteEntrance,
  bindHoverAnimations
} from "@/lib/animations";

export function AnimationBootstrap() {
  const pathname = usePathname();

  useEffect(() => {
    const cleanupHover = bindHoverAnimations();
    animateHeader();
    const cleanupFooter = animateFooterOnView();
    return () => {
      cleanupHover();
      cleanupFooter();
    };
  }, []);

  useEffect(() => {
    if (!pathname) return;
    animateRouteEntrance(pathname);
  }, [pathname]);

  return null;
}
