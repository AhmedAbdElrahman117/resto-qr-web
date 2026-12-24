"use client";

import React from "react";

interface DiscountRibbonProps {
  percent: number | null;
  compact?: boolean;
  detail?: boolean;
}

export function DiscountRibbon({ percent, compact = false, detail = false }: DiscountRibbonProps) {
  if (!percent || percent < 1) return null;
  const label = compact ? `-${percent}%` : `-${percent}% OFF`;
  return (
    <span
      className={`discount-ribbon${compact ? " is-compact" : ""}${detail ? " is-detail" : ""}`}
      dir="ltr"
      aria-label={`${percent}% discount`}
    >
      {label}
    </span>
  );
}
