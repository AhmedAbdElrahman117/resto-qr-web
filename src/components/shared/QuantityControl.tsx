"use client";

import React from "react";
import { useI18n } from "@/providers/I18nProvider";
import { formatNumber } from "@/lib/formatters";

interface QuantityControlProps {
  itemName: string;
  quantity: number;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
  variant?: "menu" | "detail";
}

export function QuantityControl({
  itemName,
  quantity,
  onAdd,
  onIncrement,
  onDecrement,
  variant = "menu"
}: QuantityControlProps) {
  const { ui, meta } = useI18n();
  const isDetail = variant === "detail";

  if (quantity <= 0) {
    return (
      <button
        type="button"
        className={isDetail ? "food-detail-add" : "menu-card-add"}
        onClick={onAdd}
      >
        <span className="material-symbols-outlined" aria-hidden="true">add_shopping_cart</span>
        <span>{ui.addToCart || "Add to Cart"}</span>
      </button>
    );
  }

  return (
    <div
      className={isDetail ? "food-detail-quantity-inline" : "menu-card-quantity"}
      role="group"
      aria-label={typeof ui.cartControlsAria === "function" ? ui.cartControlsAria(itemName) : `Cart controls for ${itemName}`}
    >
      <button
        type="button"
        className={`${isDetail ? "food-detail-qty-btn" : "menu-card-qty-btn"}${quantity === 1 ? " is-remove" : ""}`}
        aria-label={
          quantity === 1
            ? typeof ui.removeFromCartAria === "function"
              ? ui.removeFromCartAria(itemName)
              : `Remove ${itemName} from cart`
            : typeof ui.decreaseQuantityAria === "function"
              ? ui.decreaseQuantityAria(itemName)
              : `Decrease ${itemName} quantity`
        }
        onClick={onDecrement}
      >
        <span className="material-symbols-outlined" aria-hidden="true">
          {quantity === 1 ? "delete" : "remove"}
        </span>
      </button>
      <span
        className={isDetail ? "food-detail-qty-value" : "menu-card-qty-value"}
        aria-live="polite"
      >
        {formatNumber(quantity, meta.locale)}
      </span>
      <button
        type="button"
        className={isDetail ? "food-detail-qty-btn" : "menu-card-qty-btn"}
        aria-label={
          typeof ui.increaseQuantityAria === "function"
            ? ui.increaseQuantityAria(itemName)
            : `Increase ${itemName} quantity`
        }
        onClick={onIncrement}
      >
        <span className="material-symbols-outlined" aria-hidden="true">add</span>
      </button>
    </div>
  );
}
