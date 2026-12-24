"use client";

import { useEffect, useRef } from "react";
import { useI18n } from "@/providers/I18nProvider";
import { formatNumber } from "@/lib/formatters";
import {
  animateCartFeedback,
  animateCountTick,
  animateExit,
  animateSwapIn
} from "@/lib/animations";

interface QuantityControlProps {
  itemName: string;
  quantity: number;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
  onRemove?: () => void;
  variant?: "menu" | "detail" | "favorites";
}

export function QuantityControl({
  itemName,
  quantity,
  onAdd,
  onIncrement,
  onDecrement,
  onRemove,
  variant = "menu"
}: QuantityControlProps) {
  const { ui, meta } = useI18n();
  const isDetail = variant === "detail";
  const isFavorites = variant === "favorites";

  const addBtnRef = useRef<HTMLButtonElement | null>(null);
  const controlsRef = useRef<HTMLDivElement | null>(null);
  const countRef = useRef<HTMLSpanElement | null>(null);
  const prevQtyRef = useRef(quantity);
  const exitingRef = useRef(false);

  useEffect(() => {
    const prev = prevQtyRef.current;
    prevQtyRef.current = quantity;

    if (prev === 0 && quantity > 0) {
      animateSwapIn(controlsRef.current);
      animateCountTick(countRef.current, "enter");
      animateCartFeedback(document.getElementById("cart-count"));
    } else if (prev > 0 && quantity > 0 && prev !== quantity) {
      animateCountTick(countRef.current, quantity > prev ? "up" : "down");
    } else if (prev > 0 && quantity === 0) {
      exitingRef.current = false;
      animateSwapIn(addBtnRef.current);
      animateCartFeedback(document.getElementById("cart-count"));
    }
  }, [quantity]);

  if (quantity <= 0) {
    if (isDetail) {
      return (
        <button
          ref={addBtnRef}
          type="button"
          className="food-detail-add"
          id="food-detail-add"
          onClick={onAdd}
        >
          <span className="material-symbols-outlined" aria-hidden="true">add_shopping_cart</span>
          <span id="food-detail-add-label">{ui.addToCart || "Add to Cart"}</span>
        </button>
      );
    }

    return (
      <button
        ref={addBtnRef}
        type="button"
        className={isFavorites ? "favorites-dish-add" : "menu-card-action menu-card-action-primary"}
        onClick={onAdd}
      >
        <span className="material-symbols-outlined" aria-hidden="true">add_shopping_cart</span>
        <span>{ui.addToCart || "Add to Cart"}</span>
      </button>
    );
  }

  const controlsClass = isDetail
    ? "food-detail-cart-controls"
    : isFavorites
      ? "menu-card-cart-controls favorites-dish-cart-controls"
      : "menu-card-cart-controls";
  const stepperClass = isDetail ? "food-detail-stepper" : "menu-card-stepper";
  const stepperBtnClass = isDetail ? "food-detail-stepper-btn" : "menu-card-stepper-btn";
  const countClass = isDetail ? "food-detail-stepper-count" : "menu-card-stepper-count";
  const deleteClass = isDetail ? "food-detail-delete" : "menu-card-delete";

  const handleRemove = () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    const commit = onRemove || onDecrement;
    animateExit(controlsRef.current, () => {
      commit();
    });
  };

  return (
    <div
      ref={controlsRef}
      className={controlsClass}
      role="group"
      aria-label={
        typeof ui.cartControlsAria === "function"
          ? ui.cartControlsAria(itemName)
          : `Cart controls for ${itemName}`
      }
    >
      <div className={stepperClass}>
        <button
          type="button"
          className={stepperBtnClass}
          disabled={quantity <= 1}
          aria-label={
            typeof ui.decreaseQuantityAria === "function"
              ? ui.decreaseQuantityAria(itemName)
              : `Decrease ${itemName} quantity`
          }
          onClick={(e) => {
            animateCartFeedback(e.currentTarget);
            onDecrement();
          }}
        >
          <span className="material-symbols-outlined" aria-hidden="true">remove</span>
        </button>
        <span ref={countRef} className={countClass} aria-live="polite">
          {formatNumber(quantity, meta.locale)}
        </span>
        <button
          type="button"
          className={stepperBtnClass}
          aria-label={
            typeof ui.increaseQuantityAria === "function"
              ? ui.increaseQuantityAria(itemName)
              : `Increase ${itemName} quantity`
          }
          onClick={(e) => {
            animateCartFeedback(e.currentTarget);
            onIncrement();
          }}
        >
          <span className="material-symbols-outlined" aria-hidden="true">add</span>
        </button>
      </div>

      <button
        type="button"
        className={deleteClass}
        title={ui.removeButtonTitle || "Remove from cart"}
        aria-label={
          typeof ui.removeFromCartAria === "function"
            ? ui.removeFromCartAria(itemName)
            : `Remove ${itemName} from cart`
        }
        onClick={handleRemove}
      >
        <span className="material-symbols-outlined" aria-hidden="true">delete</span>
      </button>
    </div>
  );
}
