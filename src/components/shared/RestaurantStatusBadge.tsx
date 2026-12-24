"use client";

import React, { useEffect, useState } from "react";
import {
  computeIsRestaurantOpenNow,
  getNextRestaurantHoursTransitionMs,
  getServerNowMs
} from "@/lib/supabase/clock";
import { useI18n } from "@/providers/I18nProvider";

interface RestaurantStatusBadgeProps {
  opensAt?: string | null;
  closesAt?: string | null;
  initialOpen?: boolean | null;
  overlay?: boolean;
  className?: string;
}

export function RestaurantStatusBadge({
  opensAt,
  closesAt,
  initialOpen = null,
  overlay = false,
  className = ""
}: RestaurantStatusBadgeProps) {
  const { ui } = useI18n();
  const [isOpen, setIsOpen] = useState<boolean | null>(() => {
    const computed = computeIsRestaurantOpenNow(opensAt, closesAt);
    return computed !== null ? computed : initialOpen;
  });

  useEffect(() => {
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const refresh = () => {
      const nowMs = getServerNowMs();
      const computed = computeIsRestaurantOpenNow(opensAt, closesAt, nowMs);
      setIsOpen(computed !== null ? computed : initialOpen);

      const nextTs = getNextRestaurantHoursTransitionMs(opensAt, closesAt, nowMs);
      if (Number.isFinite(nextTs) && nextTs > nowMs) {
        const delayMs = Math.max(100, Math.min(nextTs - nowMs + 150, 60 * 60 * 1000));
        timerId = setTimeout(refresh, delayMs);
      }
    };

    refresh();

    const onVis = () => {
      if (document.visibilityState === "visible") {
        if (timerId !== null) clearTimeout(timerId);
        refresh();
      }
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      if (timerId !== null) clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [opensAt, closesAt, initialOpen]);

  if (typeof isOpen !== "boolean") return null;

  return (
    <span
      className={`restaurant-status-badge ${isOpen ? "is-open" : "is-closed"}${overlay ? " restaurant-status-badge-overlay" : ""}${className ? ` ${className}` : ""}`}
    >
      <span className="restaurant-status-dot" aria-hidden="true" />
      <span className="restaurant-status-label">
        {isOpen ? ui.statusOpen || "Open" : ui.statusClosed || "Closed"}
      </span>
    </span>
  );
}
