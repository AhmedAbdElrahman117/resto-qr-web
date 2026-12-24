"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CART_DEFAULTS } from "@/i18n";
import { useI18n } from "@/providers/I18nProvider";
import { useCart } from "@/providers/CartProvider";
import { formatCurrency, formatNumber, roundCurrency } from "@/lib/formatters";
import { animateCartFeedback, animateCountTick } from "@/lib/animations";

export default function CartPage() {
  const { ui, page, meta } = useI18n();
  const {
    items,
    totalCount,
    subtotal,
    tax,
    total,
    setItemQuantity,
    setClearDialogOpen,
    setPendingRemoveItem
  } = useCart();

  useEffect(() => {
    document.title = page.cart.pageTitle;
  }, [page.cart.pageTitle]);

  const hasItems = items.length > 0;
  const description = hasItems
    ? page.cart.filledDescription.replace("{restaurantName}", items[0]?.restaurantName || "")
    : page.cart.emptyDescription;

  const taxPercent = new Intl.NumberFormat(meta.locale, { maximumFractionDigits: 2 }).format(
    CART_DEFAULTS.taxRate * 100
  );

  return (
    <main className="cart-page" id="cart-page">
      <div className="cart-main">
        <header className="cart-header">
          <h1 className="cart-title" id="cart-title">{page.cart.title}</h1>
          <p className="cart-description" id="cart-description">{description}</p>
        </header>

        {hasItems ? (
          <div className="cart-layout" id="cart-layout">
            <section className="cart-item-list" id="cart-item-list" aria-label={ui.cartItemsAria || "Items in your cart"}>
              {items.map((item) => (
                <article key={item.id} className="cart-item-card" data-cart-item-id={item.id}>
                  <div className="cart-item-main">
                    <img
                      className="cart-item-image"
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      loading="lazy"
                      style={item.imagePosition ? { objectPosition: item.imagePosition } : undefined}
                    />
                    <div className="cart-item-copy">
                      <h2 className="cart-item-name" dir="auto">{item.name}</h2>
                      <p className="cart-item-category" dir="auto">
                        {item.restaurantName} · {item.category}
                      </p>
                    </div>
                  </div>

                  <div className="cart-item-actions">
                    <div
                      className="cart-quantity"
                      role="group"
                      aria-label={
                        typeof ui.quantityForAria === "function"
                          ? ui.quantityForAria(item.name)
                          : `Quantity for ${item.name}`
                      }
                    >
                      <button
                        type="button"
                        disabled={item.quantity <= 1}
                        aria-label={
                          typeof ui.decreaseQuantityAria === "function"
                            ? ui.decreaseQuantityAria(item.name)
                            : `Decrease ${item.name} quantity`
                        }
                        onClick={(e) => {
                          animateCartFeedback(e.currentTarget);
                          const countEl = e.currentTarget.parentElement?.querySelector(".cart-quantity-value") || null;
                          animateCountTick(countEl, "down");
                          setItemQuantity(item.id, item.quantity - 1);
                        }}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">remove</span>
                      </button>
                      <span className="cart-quantity-value" aria-live="polite">
                        {formatNumber(item.quantity, meta.locale)}
                      </span>
                      <button
                        type="button"
                        aria-label={
                          typeof ui.increaseQuantityAria === "function"
                            ? ui.increaseQuantityAria(item.name)
                            : `Increase ${item.name} quantity`
                        }
                        onClick={(e) => {
                          animateCartFeedback(e.currentTarget);
                          const countEl = e.currentTarget.parentElement?.querySelector(".cart-quantity-value") || null;
                          animateCountTick(countEl, "up");
                          setItemQuantity(item.id, item.quantity + 1);
                        }}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">add</span>
                      </button>
                    </div>

                    <div className="cart-item-price-remove">
                      <span className="cart-item-price">
                        {formatCurrency(roundCurrency(item.unitPrice * item.quantity))}
                      </span>
                      <button
                        className="cart-remove"
                        type="button"
                        aria-label={
                          typeof ui.removeFromCartAria === "function"
                            ? ui.removeFromCartAria(item.name)
                            : `Remove ${item.name} from cart`
                        }
                        onClick={() => setPendingRemoveItem(item)}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">delete</span>
                        <span>{ui.removeLabel || "Remove"}</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </section>

            <aside className="cart-summary" id="cart-summary" aria-labelledby="cart-summary-title">
              <h2 className="cart-summary-title" id="cart-summary-title">{page.cart.summaryTitle}</h2>
              <div className="cart-summary-lines">
                <div className="cart-summary-row">
                  <span>
                    {page.cart.subtotalLabel} ({formatNumber(totalCount, meta.locale)}{" "}
                    {typeof ui.itemWord === "function" ? ui.itemWord(totalCount) : "items"})
                  </span>
                  <span className="cart-summary-value" id="cart-subtotal-value">
                    {formatCurrency(subtotal)}
                  </span>
                </div>
                <div className="cart-summary-row">
                  <span>
                    {page.cart.taxLabel} ({taxPercent}%)
                  </span>
                  <span className="cart-summary-value" id="cart-tax-value">
                    {formatCurrency(tax)}
                  </span>
                </div>
              </div>
              <div className="cart-total">
                <span className="cart-total-label">{ui.totalLabel || "Total"}</span>
                <span className="cart-total-value" id="cart-total-value">
                  {formatCurrency(total)}
                </span>
              </div>
              <div className="cart-clear-wrap">
                <button
                  className="cart-clear"
                  id="cart-clear"
                  type="button"
                  onClick={() => setClearDialogOpen(true)}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">delete_sweep</span>
                  <span>{ui.clearCart || "Clear Cart"}</span>
                </button>
              </div>
            </aside>
          </div>
        ) : (
          <section className="cart-empty-state" id="cart-empty-state" aria-labelledby="cart-empty-title">
            <div className="cart-empty-icon" aria-hidden="true">
              <span className="material-symbols-outlined">shopping_cart</span>
            </div>
            <h2 className="cart-empty-title" id="cart-empty-title">{page.cart.emptyTitle}</h2>
            <p className="cart-empty-description" id="cart-empty-description">{page.cart.emptyMessage}</p>
            <Link className="primary-action cart-empty-action" href="/restaurants">
              {page.cart.emptyActionLabel}
            </Link>
          </section>
        )}
      </div>
    </main>
  );
}
